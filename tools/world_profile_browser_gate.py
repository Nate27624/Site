"""Real Chromium smoke for the opt-in Direct World profiler (not physical FPS).

Usage: python tools/world_profile_browser_gate.py STAGE OUTPUT.json
Run headed in CI (Linux xvfb-run), with REALM_CHROME_PATH if necessary.
The stage is only read. Native browser tab activation is checked explicitly;
the test fails rather than spoofing visibility or accepting emulated focus.
"""
import argparse
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import tempfile
from threading import Thread
import time
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def stage_fingerprints(stage):
    index, bundle = stage / "test/index.html", stage / "test/world.js"
    excluded = {index, bundle, stage / "stage.sha256"}
    asset_inventory = "".join(
        f"{digest(p)}  {p.relative_to(stage).as_posix()}\n"
        for p in sorted(stage.rglob("*")) if p.is_file() and p not in excluded
    )
    expected = {"build": digest(bundle), "assetSet": sha256(asset_inventory.encode()).hexdigest()}
    html = index.read_text(encoding="utf-8")
    for key, name in (("build", "realm-build"), ("assetSet", "realm-asset-set")):
        assert re.findall(rf'<meta name="{name}" content="([a-f0-9]{{64}})">', html) == [expected[key]], name
    return expected


class Quiet(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *_):
        pass


def chrome_path():
    configured = os.environ.get("REALM_CHROME_PATH")
    if configured:
        return configured
    if platform.system() == "Darwin":
        return "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    if platform.system() == "Windows":
        return str(Path(os.environ["PROGRAMFILES"]) / "Google/Chrome/Application/chrome.exe")
    return shutil.which("google-chrome") or shutil.which("chromium") or "/usr/bin/chromium"


def wait_file(path, process=None, timeout=30):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if process and process.poll() is not None:
            raise RuntimeError(f"Chrome exited with {process.returncode}")
        if path.is_file() and path.stat().st_size:
            return path
        time.sleep(.1)
    raise TimeoutError(f"Missing file: {path.name}")


def capture_copy(page):
    page.get_by_role("button", name="Copy JSON", exact=True).click()
    page.locator("#realm-performance").get_by_role("status").filter(has_text="Report copied.").wait_for(timeout=10000)
    return json.loads(page.evaluate("navigator.clipboard.readText()"))


def validate_report(data, expected):
    assert data["schema"] == "personal-realm-world-profile/v1"
    assert "not compositor presentation or physical display FPS" in data["caveat"]
    for key in expected:
        assert data["context"][key] == expected[key], (key, data["context"][key], expected[key])
    assert data["context"]["viewportCSS"][0] > 0
    assert data["context"]["backing"][0] > 1
    assert data["startup"]["firstRafRenderCompleteMs"] is not None
    assert data["callbackCount"] > 5
    assert data["callbackGap"]["count"] == len(data["raw"]["callbackGapMs"]) > 0
    assert data["frameWork"]["count"] == len(data["raw"]["frameWorkMs"]) > 0
    for group in ("callbackGap", "frameWork"):
        timing = data[group]
        assert 0 <= timing["p50Ms"] <= timing["p95Ms"] <= timing["p99Ms"] <= timing["worstMs"]
        assert timing["count"] <= data["sampleCapacity"]
    return data


def no_network_telemetry(requests, stage, origin):
    for row in requests:
        url = urlsplit(row["url"])
        assert row["method"] in ("GET", "HEAD"), row
        assert f"{url.scheme}://{url.netloc}" == origin, row
        assert url.query in ("", "measure=1"), row
        target = stage / unquote(url.path).lstrip("/")
        # Browser-created favicon requests or exact staged resources only.
        assert url.path == "/favicon.ico" or target.is_file() or target == stage / "test", row


def run(stage, output):
    expected = stage_fingerprints(stage)
    report = {"passes": False, "physicalDeviceVerified": False, "browserMode": "native Chrome CDP no_defaults", **expected}
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(stage)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    requests, errors = [], []
    try:
        with tempfile.TemporaryDirectory(prefix="realm-profiler-browser-") as directory:
            tmp = Path(directory)
            profile, downloads = tmp / "profile", tmp / "downloads"
            profile.mkdir(); downloads.mkdir()
            flags = ["--no-first-run", "--no-default-browser-check", "--disable-search-engine-choice-screen",
                     "--remote-debugging-port=0", f"--user-data-dir={profile}", "--window-size=1370,850", "about:blank"]
            if os.environ.get("LAB_HEADLESS") == "1":
                flags.insert(0, "--headless=new")
            if os.environ.get("LAB_NO_SANDBOX") == "1":
                flags.insert(0, "--no-sandbox")
            report["headless"] = "--headless=new" in flags
            with (tmp / "chrome.log").open("wb") as log:
                process = subprocess.Popen([chrome_path(), *flags], stdout=log, stderr=log)
                try:
                    port = wait_file(profile / "DevToolsActivePort", process).read_text().splitlines()[0]
                    with sync_playwright() as p:
                        browser = p.chromium.connect_over_cdp(f"http://127.0.0.1:{port}", no_defaults=True)
                        cdp = browser.new_browser_cdp_session()
                        cdp.send("Browser.setDownloadBehavior", {"behavior": "allow", "downloadPath": str(downloads), "eventsEnabled": True})
                        context = browser.contexts[0]
                        context.grant_permissions(["clipboard-read", "clipboard-write"], origin=origin)
                        def observe(page):
                            page.on("request", lambda r: requests.append({"method":r.method, "url":r.url}))
                            page.on("pageerror", lambda e: errors.append(str(e)))
                        a = context.pages[0]
                        observe(a)
                        a.bring_to_front(); a.goto(origin + "/test/")
                        a.wait_for_function("!document.hidden && window.world?.frames > 5", timeout=120000)
                        assert a.locator("#realm-performance").count() == 0
                        b = context.new_page()
                        observe(b)
                        b.bring_to_front(); b.goto(origin + "/test/?measure=1")
                        b.wait_for_function("!document.hidden && window.world?.frames > 10", timeout=120000)
                        a.wait_for_function("document.hidden && window.world?.parked === true", timeout=10000, polling=100)
                        panel = b.locator("#realm-performance")
                        assert panel.is_visible()
                        panel.locator("summary").click()
                        initial = validate_report(capture_copy(b), expected)
                        panel.locator("summary").click()  # record the native tab return with collapsed panel.
                        a.bring_to_front()
                        a.wait_for_function("!document.hidden && window.world?.parked === false", timeout=10000, polling=100)
                        b.wait_for_function("document.hidden && window.world?.parked === true", timeout=10000, polling=100)
                        before = b.evaluate("world.frames")
                        time.sleep(.6)
                        assert b.evaluate("world.frames") == before, "hidden renderer advanced"
                        b.bring_to_front()
                        b.wait_for_function("!document.hidden && window.world?.frames > " + str(before + 5), timeout=10000, polling=100)
                        a.wait_for_function("document.hidden && window.world?.parked === true", timeout=10000, polling=100)
                        panel.locator("summary").click()
                        b.get_by_role("button", name="Pause", exact=True).click()
                        paused = validate_report(capture_copy(b), expected)
                        assert paused["recording"] is False
                        assert paused["visibilityChanges"] >= 2 and paused["returnToFirstRafRender"]["count"] >= 1
                        assert paused["callbackCount"] > initial["callbackCount"]
                        time.sleep(.5)
                        b.get_by_role("button", name="Download JSON", exact=True).click()
                        downloaded = json.loads(wait_file(downloads / "realm-performance.json").read_text())
                        validate_report(downloaded, expected)
                        assert downloaded["callbackCount"] == paused["callbackCount"]
                        assert downloaded["raw"] == paused["raw"], "pause failed to freeze raw samples"
                        no_network_telemetry(requests, stage, origin)
                        assert not errors, errors
                        report.update(passes=True, defaultPanelAbsent=True, actualVisibilityVerified=True,
                                      hiddenRendererFrozen=True, copyDownloadAgree=True,
                                      requestCount=len(requests), callbacks=paused["callbackCount"],
                                      returnTiming=paused["returnToFirstRafRender"])
                        browser.close()
                finally:
                    if process.poll() is None:
                        process.terminate()
                        try: process.wait(timeout=10)
                        except subprocess.TimeoutExpired: process.kill(); process.wait()
                    if not report["passes"]:
                        report["chromeLog"] = (tmp / "chrome.log").read_text(errors="replace")[-2000:]
    except Exception as ex:
        report["error"] = str(ex)
        raise
    finally:
        server.shutdown(); server.server_close()
        report["pageErrors"] = errors
        output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stage", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    run(args.stage.resolve(), args.output)

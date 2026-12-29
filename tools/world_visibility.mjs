// One local Chromium process, two tabs, no automation focus override.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const url = new URL(process.argv[2]);
assert.equal(url.hostname, "127.0.0.1");
const profile = mkdtempSync(join(tmpdir(), "realm-"));
const browser = spawn(
  "/usr/bin/chromium",
  [
    ...(process.env.LAB_NO_SANDBOX ? ["--no-sandbox"] : []),
    "--headless=new",
    "--disable-breakpad",
    "--ozone-platform=headless",
    "--no-first-run",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "about:blank",
  ],
  {
    env: { ...process.env, HOME: tmpdir() },
    stdio: ["ignore", "ignore", "inherit"],
  },
);
let next = 0;
const waiting = new Map();
let port, path;
for (let i = 0; i < 100; i++) {
  try {
    [port, path] = readFileSync(
      join(profile, "DevToolsActivePort"),
      "utf8",
    ).split("\n");
    break;
  } catch {
    await sleep(100);
  }
}
const ws = new WebSocket("ws://127.0.0.1:" + port + path);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
ws.onmessage = ({ data }) => {
  const msg = JSON.parse(data);
  if (waiting.has(msg.id)) {
    waiting.get(msg.id)(msg);
    waiting.delete(msg.id);
  }
};
function send(method, params = {}, sessionId) {
  const id = ++next;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(method)), 12000);
    waiting.set(id, (m) => {
      clearTimeout(timer);
      if (m.error) reject(Error(JSON.stringify(m.error)));
      else resolve(m.result);
    });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}
try {
  const { targetId } = await send("Target.createTarget", { url: url.href });
  const { sessionId } = await send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  async function state() {
    return (
      await send(
        "Runtime.evaluate",
        {
          expression:
            "window.world&&[document.visibilityState,world.frames,world.suspends,world.time]",
          returnByValue: true,
        },
        sessionId,
      )
    ).result.value;
  }
  for (let i = 0; i < 60; i++) {
    if ((await state())?.[1] > 5) break;
    await sleep(200);
  }
  const initial = await state();
  const other = await send("Target.createTarget", { url: "about:blank" });
  await send("Target.activateTarget", other);
  await sleep(300);
  const hidden = await state();
  await sleep(1200);
  const later = await state();
  await send("Target.activateTarget", { targetId });
  await sleep(600);
  const resumed = await state();
  const result = { initial, hidden, later, resumed };
  console.log(result);
  assert.equal(hidden[0], "hidden");
  assert.deepEqual(hidden, later);
  assert.ok(hidden[2] > 0 && resumed[1] > later[1] && resumed[0] === "visible");
  writeFileSync(
    "labs/world/visibility.json",
    JSON.stringify(result, null, 2) + "\n",
  );
} finally {
  ws.close();
  browser.kill();
}

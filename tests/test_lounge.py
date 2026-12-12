"""Browser-level pixel and navigation acceptance for independent lounge lab."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1200, "height": 800}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((ROOT / "lounge-lab/index.html").as_uri())
    page.wait_for_function("window.roomLab && roomLab.vertexCount > 1000")
    result = page.evaluate("""() => {
      const lab = roomLab, gl = lab.gl;
      function pixel(x,y,z) {
        const [sx,sy]=lab.projected(x,y,z);
        const buf=new Uint8Array(4);
        gl.readPixels(Math.floor((sx+1)*gl.drawingBufferWidth/2),
          Math.floor((sy+1)*gl.drawingBufferHeight/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);
        return [...buf];
      }
      const rear=[4.9,2.7], front=[4,5.15];
      lab.position(1,2);
      const rearWithout=pixel(rear[0],.30,rear[1]);
      const frontWithout=pixel(front[0],.30,front[1]);
      lab.position(...rear);
      const rearWith=pixel(rear[0],.30,rear[1]);
      lab.position(...front);
      const frontWith=pixel(front[0],.30,front[1]);
      const route=lab.world.path(rear,front);
      return {rearWithout,rearWith,frontWithout,frontWith,route,
        depthBits:gl.getParameter(gl.DEPTH_BITS), glError:gl.getError()};
    }""")
    print(result)
    assert result["depthBits"] >= 16, result
    assert result["glError"] == 0, result
    assert result["rearWithout"] == result["rearWith"], "Robot must be hidden by sofa at rear sample"
    assert result["frontWithout"] != result["frontWith"], "Robot must be visible in front"
    assert len(result["route"]) > 1, "Navigation must route around furniture"
    page.get_by_role("button", name="Behind sofa").click()
    assert page.evaluate("[roomLab.robot.x, roomLab.robot.z]") == [4.9, 2.7]
    page.screenshot(path=str(ROOT / "lounge-rear.png"))
    page.get_by_role("button", name="In front of sofa").click()
    assert page.evaluate("[roomLab.robot.x, roomLab.robot.z]") == [4, 5.15]
    page.screenshot(path=str(ROOT / "lounge-front.png"))
    page.get_by_role("button", name="Footprints").click()
    assert page.get_by_role("button", name="Footprints").get_attribute("aria-pressed") == "true"
    page.get_by_role("button", name="Lamp").click()
    assert "Lamp off" in page.locator("#status").inner_text()
    page.get_by_role("button", name="Play").click()
    page.get_by_role("button", name="Patrol").click()
    page.wait_for_timeout(450)
    assert page.evaluate("roomLab.world.clear(roomLab.robot.x,roomLab.robot.z)")
    page.get_by_role("button", name="Pause").click()
    page.set_viewport_size({"width": 390, "height": 844})
    page.screenshot(path=str(ROOT / "lounge-mobile.png"))
    assert not errors, errors
    browser.close()
print("Lounge WebGL browser acceptance passed.")

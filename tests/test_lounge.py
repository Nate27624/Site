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
      const rear=[4.9,2.7], front=[4,5.15];
      // Sample the full projected robot footprint instead of only its
      // center, which falls behind the original globe at the front location.
      function area([x,z]){
        const points=[];
        for(const dx of [-.28,.28])for(const y of [.04,.44])for(const dz of [-.28,.28]){
          const [sx,sy]=lab.projected(x+dx,y,z+dz);
          points.push([(sx+1)*gl.drawingBufferWidth/2,(sy+1)*gl.drawingBufferHeight/2]);
        }
        const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
        return [Math.floor(Math.min(...xs)),Math.floor(Math.min(...ys)),Math.ceil(Math.max(...xs)),Math.ceil(Math.max(...ys))];
      }
      function capture([x1,y1,x2,y2]){
        const w=x2-x1+1,h=y2-y1+1,bytes=new Uint8Array(w*h*4);
        gl.readPixels(x1,y1,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        return bytes;
      }
      function compare(pos){
        const box=area(pos);lab.position(1,2);const old=capture(box);
        lab.position(...pos);const next=capture(box);
        let altered=0;for(let i=0;i<old.length;i+=4)
          if(old[i]!==next[i]||old[i+1]!==next[i+1]||old[i+2]!==next[i+2]||old[i+3]!==next[i+3])altered++;
        return {pixels:old.length/4,altered};
      }
      const rearResult=compare(rear),frontResult=compare(front);
      const route=lab.world.path(rear,front);
      return {rear:rearResult,front:frontResult,route,
        depthBits:gl.getParameter(gl.DEPTH_BITS), glError:gl.getError()};
    }""")
    print(result)
    assert result["depthBits"] >= 16, result
    assert result["glError"] == 0, result
    assert result["rear"]["altered"] == 0, "Robot must be hidden throughout its rear footprint"
    assert result["front"]["altered"] >= 30, "Robot must have a visible area in front"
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

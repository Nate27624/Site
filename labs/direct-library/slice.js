import { registerLibrary } from "../../src/rooms/library/library.js";
import { paintRadialHalo } from "../../src/engine/render/radial-light.js";
const canvas = document.querySelector("canvas"),
  query = new URLSearchParams(location.search);
const meta = await (
  await fetch("/assets/layered/static-body-atlas/library.json")
).json();
const blob = await (await fetch("/assets/" + meta.url)).blob();
const image = await createImageBitmap(blob, {
  premultiplyAlpha: "premultiply",
});
const owners = meta.sourceGeometry
  .filter((o) =>
    ["library-arch", "library-recess", "reading-lamp"].includes(o.id),
  )
  .sort((a, b) => a.z - b.z);
for (const o of owners) {
  o.rect = meta.bodies.find((b) => b.id === o.id).rect;
  o.box = [o.box[0] - 503, o.box[1] - 80, o.width, o.height];
}
// Extract immutable hit masks once, independent of the presentation surface.
async function masks() {
  const decoder = new ImageDecoder({
    data: await blob.arrayBuffer(),
    type: blob.type,
  });
  const { image: frame } = await decoder.decode();
  for (const o of owners) {
    const [x, y, width, height] = o.rect,
      data = new Uint8Array(width * height * 4);
    await frame.copyTo(data, { rect: { x, y, width, height }, format: "RGBA" });
    o.alpha = Uint8Array.from(
      { length: width * height },
      (_, i) => data[i * 4 + 3],
    );
  }
  frame.close();
  decoder.close();
}
await masks();
function pick(x, y) {
  for (const o of [...owners].reverse()) {
    const [l, t, w, h] = o.box,
      u = Math.floor(x - l),
      v = Math.floor(y - t);
    if (u < 0 || v < 0 || u >= w || v >= h) continue;
    for (let j = Math.max(0, v - 3); j <= Math.min(h - 1, v + 3); j++)
      for (let i = Math.max(0, u - 3); i <= Math.min(w - 1, u + 3); i++)
        if (o.alpha[j * w + i] > 20) return o.id;
  }
  return null;
}
const noop = () => {};
let emit;
registerLibrary({
  stage: canvas,
  registerSprite: noop,
  registerArt: noop,
  getContext: noop,
  getAccents: noop,
  bakedGroundLight: noop,
  halo: (...args) => emit(...args),
  registerNook(id, label, box, source, path, draw) {
    const owner = owners.find((o) => o.id === id);
    if (owner)
      Object.assign(owner, { source, effect: draw.authoredSplit.effect });
  },
});
function commands(time, age, body, light) {
  for (const o of owners) {
    body(o);
    emit = (...args) => light(o, ...args);
    o.effect?.(time, age);
  }
}
function native() {
  const c = canvas.getContext("2d");
  return (time, age) => {
    c.clearRect(0, 0, 150, 244);
    commands(
      time,
      age,
      (o) => c.drawImage(image, ...o.rect, ...o.box),
      (o, ...args) => {
        const [x, y, w, h] = o.box,
          [sx, sy, sw, sh] = o.source;
        c.save();
        c.beginPath();
        c.rect(x, y, w, h);
        c.clip();
        c.translate(x, y);
        c.scale(w / sw, h / sh);
        c.translate(-sx, -sy);
        paintRadialHalo(c, ...args);
        c.restore();
      },
    );
  };
}
function gpu() {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) throw Error("WebGL2 unavailable");
  const program = gl.createProgram();
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, "#version 300 es\n" + source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  shader(
    gl.VERTEX_SHADER,
    `in vec4 box,source,light,color;
 out vec2 pos;flat out vec4 lamp,tint;
 void main(){
 vec2 uv=vec2(gl_VertexID&1,gl_VertexID>>1);
 gl_Position=vec4((box.xy+box.zw*uv)/vec2(75.,-122.)+vec2(-1,1),0,1);
 pos=source.xy+source.zw*uv;lamp=light;tint=color;}`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `precision highp float;
 uniform sampler2D atlas;
 in vec2 pos;flat in vec4 lamp,tint;out vec4 pixel;
 void main(){
 if(lamp.z==0.)pixel=texelFetch(atlas,ivec2(pos),0);
 else {float a=tint.a*max(0.,1.-distance(pos,lamp.xy)/lamp.z);pixel=vec4(tint.rgb*a,a);}
 }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, image.width, image.height);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const data = new Float32Array(6 * 16);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  ["box", "source", "light", "color"].forEach((key, i) => {
    const a = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 64, i * 16);
    gl.vertexAttribDivisor(a, 1);
  });
  return (time, age) => {
    let n = 0;
    commands(
      time,
      age,
      (o) => data.set([...o.box, ...o.rect, 0, 0, 0, 0, 0, 0, 0, 0], 16 * n++),
      (o, x, y, r, color, a) => {
        const rgb = parseInt(color.slice(1), 16);
        data.set(
          [
            ...o.box,
            ...o.source,
            x,
            y,
            r,
            0,
            (rgb >> 16) / 255,
            ((rgb >> 8) & 255) / 255,
            (rgb & 255) / 255,
            a,
          ],
          16 * n++,
        );
      },
    );
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };
}
let draw = query.has("native") ? native() : gpu(),
  last = -100,
  frame;
const stats = (window.slice = {
  hits: 0,
  frames: 0,
  pick,
  pose: (t, a) => draw(t, a),
});
function activate() {
  last = performance.now() / 1000;
  stats.hits++;
}
canvas.onclick = (e) => {
  const r = canvas.getBoundingClientRect();
  if (
    pick(
      ((e.clientX - r.left) * 150) / r.width,
      ((e.clientY - r.top) * 244) / r.height,
    ) === "reading-lamp"
  )
    activate();
};
canvas.onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    activate();
  }
};
function tick(ms) {
  const t = ms / 1000;
  draw(t, Math.max(0, t - last));
  stats.frames++;
  frame = requestAnimationFrame(tick);
}
function start() {
  if (!query.has("pose")) frame = requestAnimationFrame(tick);
}
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  cancelAnimationFrame(frame);
});
canvas.addEventListener("webglcontextrestored", () => {
  draw = gpu();
  start();
});
start();

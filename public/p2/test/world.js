// src/engine/core/scene-space.js
function segmentDistance(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = dx * dx + dy * dy, t = d ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / d)) : 0;
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}
function inside(x, y, p) {
  let yes = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i], [c, d] = p[j];
    if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) yes = !yes;
  }
  return yes;
}
function contactY(front, u) {
  if (typeof front === "number") return front;
  for (let i = 1; i < front.length; i++) {
    const [x0, y0] = front[i - 1], [x1, y1] = front[i];
    if (u <= x1) return y0 + (y1 - y0) * Math.max(0, (u - x0) / (x1 - x0));
  }
  return front[front.length - 1][1];
}
function frontGap(box, front, x, y) {
  const [l, t, w, h] = box;
  return t + h * contactY(front, 100 * (x - l) / w) / 100 - y;
}
function createBoxProjection(source, target, angle2 = 0) {
  const [x0, y0, w0, h0] = source, [x1, y1, w1, h1] = target;
  const sx = w1 / w0, sy = h1 / h0, cx = x1 + w1 / 2, cy = y1 + h1 / 2;
  const a = angle2 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { sx, sy, project: ([x, y]) => {
    const u = x1 + (x - x0) * sx - cx, v = y1 + (y - y0) * sy - cy;
    return [cx + c * u - s * v, cy + s * u + c * v];
  } };
}

// src/player/motion/facing.js
function filterTravel(x, y, dx, dy) {
  const distance = Math.hypot(dx, dy);
  if (!distance) return null;
  const decay = Math.exp(-distance / 3.5);
  x = x * decay + dx / distance * (1 - decay);
  y = y * decay + dy / distance * (1 - decay);
  return { x, y, target: Math.hypot(x, y) < 0.14 ? null : Math.atan2(y, x) };
}
function stepFacing(heading2, target, elapsed, animated) {
  const dt = Math.max(0, Math.min(50, elapsed));
  const delta = Math.atan2(Math.sin(target - heading2), Math.cos(target - heading2));
  const step = animated ? delta * (1 - Math.exp(-dt / 45)) : delta;
  return Math.abs(delta - step) < 3e-3 ? { heading: target, done: true } : { heading: heading2 + step, done: false };
}

// labs/world/player-atlas.js
var FLIGHT_ATLAS = Object.freeze({ columns: 16, headings: 64, cellW: 84, cellH: 90, width: 56, height: 60, anchorX: 28, anchorY: 40 });
function headingFrame(heading2, blink = false) {
  const n = FLIGHT_ATLAS.headings, tau3 = 2 * Math.PI;
  const phase = ((heading2 + Math.PI) % tau3 + tau3) % tau3;
  return Math.round(phase / tau3 * n) % n + (blink ? n : 0);
}
function atlasRect(heading2, blink = false) {
  const a = FLIGHT_ATLAS, i = headingFrame(heading2, blink);
  return [i % a.columns * a.cellW, Math.floor(i / a.columns) * a.cellH, a.cellW, a.cellH];
}
function playerBounds(point) {
  return [point[0] - 30, point[1] - 43, 60, 66];
}
function createPlayerHeading(initial = -Math.PI * 0.75) {
  let heading2 = initial, target = initial, x = 0, y = 0;
  return {
    steer(dx, dy) {
      const m = filterTravel(x, y, dx, dy);
      if (!m) return;
      x = m.x;
      y = m.y;
      if (m.target !== null) target = m.target;
    },
    step(seconds, animate = true) {
      heading2 = stepFacing(heading2, target, seconds * 1e3, animate).heading;
      return heading2;
    },
    set(value) {
      heading2 = target = value;
      x = y = 0;
    },
    rest() {
      x = y = 0;
    },
    get turning() {
      return Math.abs(Math.atan2(Math.sin(target - heading2), Math.cos(target - heading2))) >= 3e-3;
    },
    get angle() {
      return heading2;
    },
    get travel() {
      return [x * 26, y * 24];
    }
  };
}
function playerBlink(time, animate = true) {
  const phase = (time % 4.8 + 4.8) % 4.8 / 4.8;
  return animate && (Math.abs(phase - 0.43) < 0.018 || Math.abs(phase - 0.89) < 0.018);
}
function drawHeading(ctx2, image, point, heading2, time, animate = true) {
  drawHeadingFrame(ctx2, image, point, heading2, playerBlink(time, animate));
}
function drawHeadingFrame(ctx2, image, point, heading2, blink = false) {
  const a = FLIGHT_ATLAS;
  if (image.compactEntries) {
    const e = image.compactEntries[headingFrame(heading2, blink)], c = e.cell, [x, y] = e.offset;
    ctx2.drawImage(image.atlas, ...c, point[0] - a.anchorX + x * a.width / a.cellW, point[1] - a.anchorY + y * a.height / a.cellH, c[2] * a.width / a.cellW, c[3] * a.height / a.cellH);
  } else ctx2.drawImage(image, ...atlasRect(heading2, blink), point[0] - a.anchorX, point[1] - a.anchorY, a.width, a.height);
}

// labs/world/depth-occlusion.js
var finiteBox = (b) => Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[2] > 0 && b[3] > 0;
var overlap = (a, b) => a[0] < b[0] + b[2] && a[1] < b[1] + b[3] && a[0] + a[2] > b[0] && a[1] + a[3] > b[1];
var clamp = (x, l, h) => Math.max(l, Math.min(h, x));
function objectLevel(alpha) {
  return alpha < 78 ? 0 : alpha < 139 ? 1 : alpha < 206 ? 2 : 3;
}
var attenuation = [0, 0.2, 0.43, 0.62];
function railInFront(rail, point, unit2, rear) {
  const [x, y] = point, [l, t, w, h] = rear;
  if (x >= l - 24 && x <= l + w + 24 && y >= t - 30 && y <= t + h + 70) return false;
  return rail.segments.some(([a, b]) => {
    const dx = b[0] - a[0], f = Math.abs(dx) < 1e-3 ? 0.5 : clamp((x - a[0]) / dx, 0, 1), gap = a[1] + (b[1] - a[1]) * f - y;
    return Math.abs(x - a[0] - f * dx) < rail.width + 11 / unit2 && gap > 0 && gap < rail.height + 14 / unit2;
  });
}
function prepareDepthOcclusion(meta, bytes) {
  if (meta.version !== 1 || !finiteBox(meta.rear) || !(bytes instanceof Uint8Array) || bytes.length !== meta.bytes || bytes.length > 2e6)
    throw Error("Invalid authored depth data");
  const ids = /* @__PURE__ */ new Set();
  let offset = 0;
  const groups = meta.groups.map((group) => {
    if (typeof group.id !== "string" || ids.has(group.id) || !finiteBox(group.base) || !group.planes.length)
      throw Error("Invalid depth group");
    ids.add(group.id);
    if (group.kind === "object") {
      const f = group.front;
      if (!(Number.isFinite(f) || Array.isArray(f) && f.length >= 2 && f.every((p, i) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && (!i || p[0] > f[i - 1][0])))) throw Error("Invalid contact line");
    } else if (group.kind === "rail") {
      if (group.id === "observatory-rail" || !Number.isFinite(group.width) || !Number.isFinite(group.height) || group.width <= 0 || group.height <= 0 || !group.segments?.length || !group.segments.every((s) => s.length === 2 && s.every((p) => p.length === 2 && p.every(Number.isFinite))))
        throw Error("Invalid foreground rail");
    } else throw Error("Invalid depth kind");
    return { ...group, planes: group.planes.map((p) => {
      const [w, h] = p.size;
      if (!finiteBox(p.box) || !Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0 || p.offset !== offset || offset + w * h > bytes.length)
        throw Error("Invalid depth plane");
      offset += w * h;
      return { ...p, w, h, alpha: bytes.subarray(p.offset, offset) };
    }) };
  });
  if (offset !== bytes.length) throw Error("Unused depth bytes");
  return { groups, rear: meta.rear, bytes: bytes.length };
}
function activeDepth(data, point, unit2, skipDesk = false, skipBag = false) {
  const bounds3 = playerBounds(point), active = [];
  for (const g of data.groups) {
    if (skipDesk && g.id === "desk-chair" || skipBag && g.id === "lounge-beanbag") continue;
    const gap = g.kind === "object" ? frontGap(g.base, g.front, ...point) : 0;
    const opacity = g.kind === "object" ? Math.min(1, gap * unit2 / 8) : railInFront(g, point, unit2, data.rear) ? 1 : 0;
    if (opacity <= 0) continue;
    for (const plane of g.planes) if (overlap(bounds3, plane.box)) active.push({ plane, id: g.id, rail: g.kind === "rail", opacity });
  }
  return active;
}
var depthBuffers = (w, h) => ({
  object: new Float64Array(w * h),
  rail: new Float64Array(w * h),
  i0: new Int32Array(w),
  i1: new Int32Array(w),
  weight: new Float64Array(w)
});
function fillDepthImage(image, active, point, projection2, buffers = depthBuffers(image.width, image.height)) {
  const { scaleX, scaleY, originX, originY, offsetX, offsetY, unit: unit2 } = projection2;
  const { object, rail, i0, i1, weight } = buffers, w = image.width, h = image.height;
  object.fill(0);
  rail.fill(0);
  for (const a of active) {
    const p = a.plane, [l, t, bw, bh] = p.box, ax = scaleX * l + offsetX - originX - 0.5, ay = scaleY * t + offsetY - originY - 0.5, left2 = clamp(Math.ceil(ax), 0, w), right = clamp(Math.ceil(ax + scaleX * bw), 0, w), top2 = clamp(Math.ceil(ay), 0, h), bottom = clamp(Math.ceil(ay + scaleY * bh), 0, h);
    if (left2 >= right || top2 >= bottom) continue;
    for (let px = left2; px < right; px++) {
      const x = clamp((px - ax) * p.w / (scaleX * bw) - 0.5, 0, p.w - 1);
      i0[px] = Math.floor(x);
      i1[px] = Math.min(i0[px] + 1, p.w - 1);
      weight[px] = x - i0[px];
    }
    const dest = a.rail ? rail : object;
    for (let py = top2; py < bottom; py++) {
      const y = clamp((py - ay) * p.h / (scaleY * bh) - 0.5, 0, p.h - 1), b0 = Math.floor(y), d = y - b0, r0 = b0 * p.w, r1 = Math.min(b0 + 1, p.h - 1) * p.w;
      for (let px = left2; px < right; px++) {
        const f = weight[px], i = py * w + px;
        const alpha = ((p.alpha[r0 + i0[px]] * (1 - f) + p.alpha[r0 + i1[px]] * f) * (1 - d) + (p.alpha[r1 + i0[px]] * (1 - f) + p.alpha[r1 + i1[px]] * f) * d) * a.opacity;
        dest[i] += alpha * (1 - dest[i] / 255);
      }
    }
  }
  let masked = 0, covered = 0;
  const cx = point[0] + 1 / unit2, cy = point[1] - 18 / unit2, r2 = (11.5 / unit2) ** 2;
  for (let py = 0; py < h; py++) {
    const y = (originY + py + 0.5 - offsetY) / scaleY;
    for (let px = 0; px < w; px++) {
      const x = (originX + px + 0.5 - offsetX) / scaleX, i = py * w + px;
      const level = objectLevel(object[i]);
      if (level && (x - cx) ** 2 + (y - cy) ** 2 < r2) covered += level;
      const alpha = Math.round(255 * (1 - attenuation[level]) * (1 - rail[i] / 255));
      if (alpha < 255) masked++;
      image.data[4 * i + 3] = alpha;
    }
  }
  return { maskedPixels: masked, overlap: covered * 4 * unit2 * unit2 / (scaleX * scaleY) > 600 };
}
function depthScratchRect(point, { scaleX, scaleY, offsetX, offsetY }) {
  const bounds3 = playerBounds(point), [x, y, w, h] = bounds3;
  bounds3[0] = Math.floor(x * scaleX + offsetX);
  bounds3[1] = Math.floor(y * scaleY + offsetY);
  bounds3[2] = Math.ceil(w * scaleX) + 2;
  bounds3[3] = Math.ceil(h * scaleY) + 2;
  return bounds3;
}
function createDepthPainter(data, makeScratch = () => {
  return typeof OffscreenCanvas === "function" ? new OffscreenCanvas(1, 1) : document.createElement("canvas");
}) {
  let scratch = null, g = null, mask = null, buffers = null, previousKey = null, avatarScratch = null, avatarCtx = null;
  let previousPaintKey, previousMulti = false, paintValid = false, composites = 0, compositeReuses = 0, epoch = 0;
  const empty = () => ({ groups: [], railIds: [], maskedPixels: 0, scratchPixels: scratch ? scratch.width * scratch.height : 0, alphaBytes: data.bytes });
  let last = empty();
  function release() {
    epoch++;
    if (scratch) scratch.width = scratch.height = 1;
    if (avatarScratch) avatarScratch.width = avatarScratch.height = 1;
    scratch = g = mask = buffers = avatarScratch = avatarCtx = null;
    previousKey = null;
    paintValid = false;
    previousPaintKey = void 0;
    last = empty();
  }
  function draw(ctx2, point, projection2, paint, multi = false, paintKey = void 0) {
    const { scaleX, scaleY, offsetX, offsetY } = projection2;
    const key = [...point, scaleX, scaleY, offsetX, offsetY, projection2.unit, !!projection2.skipDesk, !!projection2.skipBag].join(":");
    const unchanged = key === previousKey;
    const active = unchanged ? null : activeDepth(data, point, projection2.unit, projection2.skipDesk, projection2.skipBag);
    if (!unchanged && !active.length) {
      previousKey = key;
      paintValid = false;
      last = empty();
      return false;
    }
    if (unchanged && !last.maskedPixels) return false;
    const [originX, originY, width, height] = depthScratchRect(point, projection2);
    if (width <= 0 || height <= 0 || width * height * (multi ? 2 : 1) > 65536) throw Error("Depth scratch exceeds bounded avatar extent");
    if (!scratch) {
      scratch = makeScratch();
      g = scratch.getContext("2d", { alpha: true });
      if (!g) throw Error("Depth scratch context unavailable");
    }
    if (!mask || width !== scratch.width || height !== scratch.height) {
      scratch.width = width;
      scratch.height = height;
      mask = g.createImageData(width, height);
      buffers = depthBuffers(width, height);
    }
    if (!unchanged) {
      const report = fillDepthImage(mask, active, point, { ...projection2, originX, originY }, buffers);
      last = {
        groups: [...new Set(active.filter((a) => !a.rail).map((a) => a.id))],
        railIds: [...new Set(active.filter((a) => a.rail).map((a) => a.id))],
        ...report,
        scratchPixels: width * height,
        alphaBytes: data.bytes
      };
      previousKey = key;
      paintValid = false;
    }
    if (!last.maskedPixels) return false;
    const reuse = unchanged && paintValid && paintKey !== void 0 && previousPaintKey === paintKey && previousMulti === multi;
    if (!reuse) {
      g.resetTransform();
      g.putImageData(mask, 0, 0);
      g.save();
      try {
        g.globalCompositeOperation = "source-in";
        g.globalAlpha = 1;
        if (multi) {
          if (!avatarScratch) {
            avatarScratch = makeScratch();
            avatarCtx = avatarScratch.getContext("2d", { alpha: true });
            if (!avatarCtx) throw Error("Avatar scratch unavailable");
          }
          if (avatarScratch.width !== width || avatarScratch.height !== height) {
            avatarScratch.width = width;
            avatarScratch.height = height;
          }
          avatarCtx.resetTransform();
          avatarCtx.clearRect(0, 0, width, height);
          avatarCtx.save();
          try {
            avatarCtx.setTransform(scaleX, 0, 0, scaleY, offsetX - originX, offsetY - originY);
            paint(avatarCtx);
          } finally {
            avatarCtx.restore();
          }
          g.drawImage(avatarScratch, 0, 0);
        } else {
          g.setTransform(scaleX, 0, 0, scaleY, offsetX - originX, offsetY - originY);
          paint(g);
        }
      } finally {
        g.restore();
      }
      paintValid = true;
      previousPaintKey = paintKey;
      previousMulti = multi;
      composites++;
    } else compositeReuses++;
    ctx2.save();
    try {
      ctx2.resetTransform();
      ctx2.globalAlpha *= last.overlap ? 0.84 : 1;
      ctx2.drawImage(scratch, originX, originY);
    } finally {
      ctx2.restore();
    }
    return true;
  }
  return { draw, release, get epoch() {
    return epoch;
  }, reset() {
    epoch++;
    previousKey = null;
    paintValid = false;
    previousPaintKey = void 0;
    last = empty();
  }, snapshot: () => ({ ...last, composites, compositeReuses, avatarScratchPixels: avatarScratch ? avatarScratch.width * avatarScratch.height : 0 }) };
}

// labs/world/retained-avatar.js
var AVATAR_DAMAGE_GUARD_PX = 3;
function damageDeviceRect([x, y, w, h], { left: left2, top: top2, unit: unit2, sx, sy }) {
  return [
    Math.floor((left2 + x * unit2) * sx),
    Math.floor((top2 + y * unit2) * sy),
    Math.ceil(w * unit2 * sx) + 2,
    Math.ceil(h * unit2 * sy) + 2
  ];
}
var values = (a, b, keys2) => keys2.every((k) => a[k] === b[k]);
var sameShadow = (a, b) => a === b || !!(a && b && values(a, b, ["x", "y", "dist", "edge", "id"]));
function sameAvatarVisual(a, b) {
  return !!(a && b && typeof a.paintKey === "string" && a.paintKey === b.paintKey && a.point[0] === b.point[0] && a.point[1] === b.point[1] && a.band === b.band && a.depthEpoch === b.depthEpoch && a.depthEnabled === b.depthEnabled && a.skipDesk === b.skipDesk && a.skipBag === b.skipBag && sameShadow(a.shadow, b.shadow) && values(a.view, b.view, ["left", "top", "unit", "sx", "sy"]));
}
function near(a, b, pad = AVATAR_DAMAGE_GUARD_PX) {
  return a[0] - pad <= b[0] + b[2] && a[0] + a[2] + pad >= b[0] && a[1] - pad <= b[1] + b[3] && a[1] + a[3] + pad >= b[1];
}
function createAvatarRetention() {
  let last = null, result = null;
  return {
    matches(next) {
      return sameAvatarVisual(last, next);
    },
    canKeep(next, backgroundDamage, avatarDamage, depthScratch = null) {
      if (!sameAvatarVisual(last, next) || !avatarDamage.length) return false;
      const supports = avatarDamage.map((r) => damageDeviceRect(r, next.view));
      if (depthScratch) supports.push(depthScratch);
      for (const dirty of backgroundDamage) {
        const r = damageDeviceRect(dirty, next.view);
        if (supports.some((s) => near(s, r))) return false;
      }
      return true;
    },
    previousResult() {
      return result;
    },
    remember(next, painted) {
      if (!next || !painted) {
        last = result = null;
        return;
      }
      last = { ...next, point: next.point.slice(), view: { ...next.view }, shadow: next.shadow ? { ...next.shadow } : null };
      result = { masked: !!painted.masked, locator: painted.locator ?? null };
    },
    reset() {
      last = result = null;
    }
  };
}

// src/rooms/kitchen/bistro-art-data.js
var panSpecs = [
  [328.7, 291.8, 13.8, 14.1, 258, 328.4],
  [359.4, 293.2, 15.8, 15.2, 254, 357.9],
  [386.2, 272.1, 10.1, 10.3, 254, 386.8],
  [416.2, 276.7, 11, 11.1, 256, 416.4]
];

// labs/world/kitchen-actors.js
var clamp2 = (x) => Math.max(0, Math.min(1, x));
var smooth = (x) => {
  const u = clamp2(x);
  return u * u * (3 - 2 * u);
};
function fridgeProgress(action, t, still = false) {
  const age = t - action.at;
  if (still) return action.to;
  if (action.to === 1 && age > 3.3) return 1 - smooth((age - 3.3) / 0.72);
  return action.from + (action.to - action.from) * smooth(age / (action.to ? 0.65 : 0.55));
}
function panAngle(age, i, still = false) {
  return !still && age > 0 && age < 3 ? (i % 2 ? -1 : 1) * 14.2 * Math.sin(age * 9.2) * Math.exp(-1.57 * age) : 0;
}
var kitchenPanIds = panSpecs.map((_, i) => "kitchen-pan-" + i);
var kitchenActorIds = [...kitchenPanIds, "kitchen-fridge"];
function panMotionBounds(box, pivot, before, after) {
  const [x, y, w, h] = box, px = x + pivot[0] * w, py = y + pivot[1] * h;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const degrees of [before, after]) {
    const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    for (const [u, v] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
      const xx = px + (u - px) * c - (v - py) * s, yy = py + (u - px) * s + (v - py) * c;
      l = Math.min(l, xx);
      t = Math.min(t, yy);
      r = Math.max(r, xx);
      b = Math.max(b, yy);
    }
  }
  return [l - 2, t - 2, r - l + 4, b - t + 4];
}
function createKitchenActors(meta) {
  let door = { at: -50, from: 0, to: 0 }, pans = panSpecs.map(() => -50), serial = 0;
  const inside3 = (x, y, [l, t, r, b]) => x >= l && x <= r && y >= t && y <= b;
  function toggle(t, still) {
    const from = fridgeProgress(door, t, still), closing = door.to === 1 && (still || t - door.at < 3.3);
    door = { at: t, from, to: closing ? 0 : 1 };
    serial++;
  }
  function swing(i, t) {
    pans[i] = t;
    serial++;
  }
  return {
    toggle,
    swing,
    action(x, y, t, still) {
      const [l, v, w, h] = meta.projection, ax = 42 + (x - l) * 488 / w, ay = 118 + (y - v) * 388 / h;
      for (const [i, [cx, cy, rx, ry, top2]] of panSpecs.entries()) if (inside3(ax, ay, [cx - rx - 2, top2, cx + rx + 2, cy + ry + 3])) {
        swing(i, t);
        return true;
      }
      if (inside3(ax, ay, [431, 274, 505, 391]) || inside3(ax, ay, [477, 391, 505, 423]) || inside3(ax, ay, [505, 284, 521, 379]) && fridgeProgress(door, t, still) > 0.7) {
        toggle(t, still);
        return true;
      }
      return false;
    },
    update(t, still) {
      const progress = fridgeProgress(door, t, still);
      return { progress, cell: Math.round(progress * 32), angles: pans.map((at, i) => panAngle(t - at, i, still)), serial };
    }
  };
}
function paintKitchenActor(ctx2, sprites2, meta, id, state, box) {
  if (id === "kitchen-fridge") {
    if (state.cell === 0) return 0;
    ctx2.drawImage(sprites2.kitchenFridge, ...meta.fridge.entries[state.cell].cell, ...box);
    return 1;
  }
  const i = Number(id.slice(12)), entry = meta.pans[i].entries[0], [x, y, w, h] = box;
  const px = x + entry.pivot[0] * w, py = y + entry.pivot[1] * h, angle2 = state.angles[i];
  ctx2.save();
  ctx2.translate(px, py);
  ctx2.rotate(angle2 * Math.PI / 180);
  ctx2.translate(-px, -py);
  ctx2.drawImage(sprites2[id], ...entry.cell, ...box);
  ctx2.restore();
  return 1;
}

// labs/world/trimmed-atlas.js
function trimmedDestination(entry, [x, y, w, h]) {
  const [fw, fh] = entry.full, [l, t] = entry.offset, [, , cw, ch] = entry.cell;
  return [x + l * w / fw, y + t * h / fh, cw * w / fw, ch * h / fh];
}
function drawTrimmed(ctx2, image, entry, source, dest) {
  if (!entry) {
    ctx2.drawImage(image, ...source, ...dest);
    return;
  }
  ctx2.drawImage(image, ...entry.cell, ...trimmedDestination(entry, dest));
}

// labs/world/plate-subrect.js
function dirtyIntersects(rect2, dirty, guard = 2) {
  if (!dirty) return true;
  const [x, y, w, h] = rect2;
  return dirty.some(([l, t, dw, dh]) => x - guard < l + dw && x + w + guard > l && y - guard < t + dh && y + h + guard > t);
}
function plateSubrects(rect2, width, height, dirty, { guard = 4, maxRegions = 3, drawPenalty = 4e4 } = {}) {
  const full2 = { source: [0, 0, width, height], dest: rect2, full: true };
  if (!dirty) return [full2];
  const [x, y, w, h] = rect2, areas = [];
  const area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  const union2 = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  const touches = (a, b) => a[0] <= b[2] + 1 && b[0] <= a[2] + 1 && a[1] <= b[3] + 1 && b[1] <= a[3] + 1;
  function insert(box) {
    for (let i = 0; i < areas.length; i++) {
      if (!touches(box, areas[i])) continue;
      box = union2(box, areas[i]);
      areas.splice(i, 1);
      i = -1;
    }
    areas.push(box);
  }
  for (const [dx, dy, dw, dh] of dirty) {
    const l = Math.max(x, dx), t = Math.max(y, dy), r = Math.min(x + w, dx + dw), b = Math.min(y + h, dy + dh);
    if (l >= r || t >= b) continue;
    insert([
      Math.max(0, Math.floor((l - x) * width / w) - guard),
      Math.max(0, Math.floor((t - y) * height / h) - guard),
      Math.min(width, Math.ceil((r - x) * width / w) + guard),
      Math.min(height, Math.ceil((b - y) * height / h) + guard)
    ]);
  }
  if (!areas.length) return [];
  while (areas.length > 1) {
    let ai = 0, bi = 1, best = Infinity;
    for (let i = 0; i < areas.length; i++) for (let j = i + 1; j < areas.length; j++) {
      const extra = area(union2(areas[i], areas[j])) - area(areas[i]) - area(areas[j]);
      if (extra < best) {
        ai = i;
        bi = j;
        best = extra;
      }
    }
    if (areas.length <= maxRegions && best > drawPenalty) break;
    const box = union2(areas[ai], areas[bi]);
    areas.splice(bi, 1);
    areas.splice(ai, 1);
    insert(box);
  }
  const cost = areas.reduce((n, b) => n + area(b), 0) + drawPenalty * (areas.length - 1);
  if (cost >= width * height * 0.9) return [full2];
  return areas.map(([a, c, e, f]) => ({ source: [a, c, e - a, f - c], dest: [x + a * w / width, y + c * h / height, (e - a) * w / width, (f - c) * h / height], full: false }));
}

// src/app/runtime-options.js
var runtimeOptionKeys = Object.freeze([
  "batch",
  "canvas2d",
  "debug",
  "depth",
  "depthmask",
  "effects",
  "fallbody",
  "furniture",
  "gpu",
  "input",
  "kitchen",
  "kitchenComposite",
  "kitchenFilter",
  "kitchenMasonry",
  "kitchenPresent",
  "kitchenRetired",
  "measure",
  "paint",
  "perf",
  "pond",
  "preload",
  "prime",
  "render",
  "shadow",
  "surface"
]);
function parseRuntimeOptions(search = "") {
  const params2 = new URLSearchParams(search);
  return Object.freeze(Object.fromEntries(runtimeOptionKeys.map((key) => [key, params2.get(key)])));
}
var compactDefaults = Object.freeze({
  depth: "watch-idle",
  depthmask: "rect",
  paint: "retain",
  pond: "split",
  fallbody: "crop",
  kitchen: "prepared",
  furniture: "baked",
  kitchenPresent: "idle"
});
function runtimePreset(requested2, profile) {
  return profile === "light" && requested2.perf !== "native" ? "compact-prepared" : "native";
}
function resolveRuntimeOptions(requested2, profile) {
  if (runtimePreset(requested2, profile) === "native") return requested2;
  const effective = { ...requested2 };
  for (const [key, value] of Object.entries(compactDefaults)) if (effective[key] === null) effective[key] = value;
  return Object.freeze(effective);
}
var requestedRuntimeOptions = parseRuntimeOptions(globalThis.location?.search);
var runtimeOptions = resolveRuntimeOptions(requestedRuntimeOptions, globalThis.document?.documentElement?.dataset.sceneRender);

// src/engine/render/adaptive-context.js
var ADAPTIVE_KEY = "realm.canvas2d.adaptive.v1";
var DAY = 864e5;
var VERSION = 1;
var finite = (n) => Number.isFinite(n) && n > 0;
function profileKey({ render: render2, revision, width, height, dpr }) {
  const bucket = (n) => Math.round(n / 256);
  return [render2 || "unknown", revision || "development", bucket(width || 0), bucket(height || 0), Math.round((dpr || 1) * 4)].join(":");
}
function freshState(key, now = Date.now()) {
  return { version: VERSION, key, phase: "native", updated: now, bad: [], trial: [], baseline: null };
}
function readAdaptiveState(storage, key, now = Date.now()) {
  try {
    const r = JSON.parse(storage?.getItem(ADAPTIVE_KEY) || "null");
    if (r?.version === VERSION && r.key === key && ["native", "trial", "accepted", "cooldown"].includes(r.phase) && Number.isFinite(r.updated) && now >= r.updated && now - r.updated < 14 * DAY && Array.isArray(r.bad) && r.bad.length <= 2 && r.bad.every(valid) && Array.isArray(r.trial) && r.trial.length <= 2 && r.trial.every(valid) && (!["trial", "accepted"].includes(r.phase) || valid(r.baseline))) {
      if (r.phase === "cooldown" && now - r.updated >= 7 * DAY) return freshState(key, now);
      return r;
    }
  } catch {
  }
  return freshState(key, now);
}
var adaptiveMode = (state) => state.phase === "trial" || state.phase === "accepted" ? "cpu" : "native";
function valid(s) {
  return !!s && finite(s.fps) && finite(s.p95);
}
function currentKey() {
  return profileKey({
    render: document.documentElement.dataset.sceneRender,
    revision: document.documentElement.dataset.realmBuild,
    width: innerWidth,
    height: innerHeight,
    dpr: devicePixelRatio
  });
}
function selectAdaptiveContext() {
  let storage;
  try {
    storage = localStorage;
  } catch {
  }
  const key = currentKey(), state = readAdaptiveState(storage, key);
  return { key, state, storage, mode: adaptiveMode(state) };
}

// src/engine/render/canvas-context.js
function canvasRole(canvas2) {
  const named = canvas2.id?.startsWith("layered-") || canvas2.classList?.contains("realm-sprite");
  if (named) return "scene";
  return Object.hasOwn(canvas2.dataset || {}, "kitchenPart") || canvas2.atlasBox ? "bistro" : "detached";
}
function createCanvasContextPolicy({ mode: mode2 = "native", collect = false } = {}) {
  const acquired = /* @__PURE__ */ new WeakMap(), groups = {};
  const record = { mode: mode2, total: 0, requested: 0, actual: 0, existing: 0, pixels: 0, hintedPixels: 0, groups };
  function get(canvas2, options) {
    if (mode2 === "native" && !collect) return canvas2.getContext("2d", options);
    const cached = acquired.get(canvas2);
    if (cached) return cached;
    const group = canvasRole(canvas2);
    const prefer = mode2 === "cpu" || mode2 === "scene" && group !== "detached";
    const context = canvas2.getContext("2d", prefer ? { ...options, willReadFrequently: true } : options);
    if (!context) return context;
    acquired.set(canvas2, context);
    const actual = context.getContextAttributes?.().willReadFrequently === true;
    const pixels = canvas2.width * canvas2.height, existing = options?.willReadFrequently === true;
    record.total++;
    record.requested += Number(prefer);
    record.actual += Number(actual);
    record.existing += Number(existing);
    record.pixels += pixels;
    if (actual) record.hintedPixels += pixels;
    const g = groups[group] ??= { contexts: 0, requested: 0, actual: 0, pixels: 0 };
    g.contexts++;
    g.requested += Number(prefer);
    g.actual += Number(actual);
    g.pixels += pixels;
    return context;
  }
  return { get, stats: () => ({ ...record, groups: Object.fromEntries(Object.entries(groups).map(([key, value]) => [key, { ...value }])) }) };
}
var requested = runtimeOptions.canvas2d;
var selection = requested === "adaptive" ? selectAdaptiveContext() : null;
var mode = selection?.mode ?? (requested === "cpu" || requested === "scene" ? requested : "native");
var policy = createCanvasContextPolicy({ mode, collect: requested !== null || runtimeOptions.debug === "1" });
var canvas2D = policy.get;
var canvasContextStats = policy.stats;

// src/rooms/pond/petal-motion.js
var { sin, cos, PI } = Math;
function petalPose(i, t, a) {
  const visible = !(i > 7 && a > 3), f = i > 7 ? Math.min(1, a / 2.6) : (t * 0.11 + i * 0.62) % 1;
  return { visible, alpha: sin(f * PI), x: 25 + i * 31 % 190 + 18 * sin(i + 5 * f), y: 54 + i % 3 * 13 + f * 149, angle: t + i };
}
function pondPetalPose(i, t) {
  const phase = (t / (10 + i * 0.7) + i * 0.39) % 1, p = Math.min(phase / 0.82, 1);
  const u = Math.max(0, (p - 0.78) / 0.22), fall = p < 0.78 ? p : 0.78 + 0.22 * (u + u * u - u * u * u);
  const x = 14 + i * 16 + 23 * fall + 6 * sin(8 * fall + i), y = 12 + i * 5 + (145 - i * 3) * fall;
  const wet = Math.max(0, (phase - 0.82) / 0.18), opacity = Math.min(1, phase * 12, (1 - phase) * 7);
  const settle = Math.min(1, wet * 3);
  return {
    x,
    y,
    wet,
    opacity,
    angle: sin(13 * fall + i) * (1 - settle) - 0.22 * settle,
    petalX: x + 0.7 * wet,
    petalY: y + 0.42 * sin(PI * wet),
    radius: 1 + 8 * wet
  };
}

// labs/world/petal-damage.js
function bounds(box, cx, cy, rx, ry, sw, sh) {
  const [x, y, w, h] = box;
  const l = Math.max(0, cx - rx), r = Math.min(sw, cx + rx), t = Math.max(0, cy - ry), b = Math.min(sh, cy + ry);
  if (l >= r || t >= b) return null;
  return [x + l * w / sw, y + t * h / sh, (r - l) * w / sw, (b - t) * h / sh];
}
function petalDamage(tree2, prior, next) {
  const pond2 = [152, 393, 123, 186];
  if (!prior) return [tree2, pond2];
  const regions = [];
  if (prior.step !== next.step) regions.push(tree2);
  else for (const f of [prior, next]) {
    for (let i = 0; i < 20; i++) {
      const p = petalPose(i, f.time, f.time - f.burst);
      if (!p.visible) break;
      const r = bounds(tree2, p.x, p.y, 8, 8, 260, 241);
      if (r) regions.push(r);
    }
  }
  for (const f of [prior, next]) {
    for (let i = 0; i < 5; i++) {
      const p = pondPetalPose(i, f.time);
      const r = bounds(pond2, p.x, p.y, Math.max(8, p.radius + 5), Math.max(8, p.radius * 0.37 + 5), 123, 186);
      if (r) regions.push(r);
    }
  }
  return regions;
}

// labs/world/viewport-plate-cache.js
function viewportPlateBounds(rect2, m, viewport) {
  const [x, y, w, h] = rect2, [sx, sy, tx, ty] = m, [vw, vh] = viewport;
  const l = Math.max(0, Math.floor(x * sx + tx) - 1), t = Math.max(0, Math.floor(y * sy + ty) - 1);
  const r = Math.min(vw, Math.ceil((x + w) * sx + tx) + 1), b = Math.min(vh, Math.ceil((y + h) * sy + ty) + 1);
  return [l, t, Math.max(0, r - l), Math.max(0, b - t)];
}
function createViewportPlateCache({ enabled = false, maxPixels = 6e6, profileBuild = null } = {}) {
  const entries = /* @__PURE__ */ new Map();
  let pixels = 0, count = 0;
  function reset() {
    for (const entry of entries.values()) if (entry) for (const part of entry.parts) part.bitmap.close();
    entries.clear();
    pixels = 0;
    count = 0;
  }
  function get(image, rect2, m, viewport, support) {
    if (!enabled || typeof OffscreenCanvas !== "function") return null;
    if (entries.has(image)) return entries.get(image);
    const bounds3 = viewportPlateBounds(rect2, m, viewport);
    const [l, t, w, h] = bounds3;
    if (!w || !h) {
      entries.set(image, null);
      return null;
    }
    const parts = [];
    try {
      const [x, y, rw, rh] = rect2, [sx, sy, tx, ty] = m;
      const projected = support?.map(([u, v, uw, vh]) => {
        const lx = Math.floor((x + u * rw) * sx + tx) - 3, ty0 = Math.floor((y + v * rh) * sy + ty) - 3;
        const rx = Math.ceil((x + (u + uw) * rw) * sx + tx) + 3, by = Math.ceil((y + (v + vh) * rh) * sy + ty) + 3;
        return [lx, ty0, rx - lx, by - ty0];
      });
      const cuts = projected && plateSubrects(bounds3, w, h, projected, { guard: 0, maxRegions: 4, drawPenalty: 0 });
      const area = cuts?.reduce((sum, { source: [, , a, b] }) => sum + a * b, 0);
      const pack = area > 0 && area * 2 <= w * h;
      const size = pack ? area : w * h;
      if (pixels + size > maxPixels) {
        entries.set(image, null);
        return null;
      }
      const scratch = new OffscreenCanvas(w, h), context = scratch.getContext("2d", { alpha: true });
      if (!context) return null;
      context.setTransform(sx, 0, 0, sy, tx - l, ty - t);
      context.drawImage(image, ...rect2);
      if (pack) {
        for (const { source: [a, b, p, q], dest } of cuts) {
          const tile = new OffscreenCanvas(p, q);
          const brush = tile.getContext("2d", { alpha: true });
          if (!brush) throw new Error("Plate tile unavailable");
          brush.drawImage(scratch, a, b, p, q, 0, 0, p, q);
          parts.push({ bounds: dest, bitmap: tile.transferToImageBitmap() });
        }
        scratch.width = scratch.height = 1;
      } else parts.push({ bounds: bounds3, bitmap: scratch.transferToImageBitmap() });
      const entry = { parts, bounds: bounds3, support: projected };
      entries.set(image, entry);
      pixels += size;
      count++;
      return entry;
    } catch {
      for (const part of parts) part.bitmap.close();
      entries.set(image, null);
      return null;
    }
  }
  function draw(ctx2, image, rect2, m, viewport, dirty, support) {
    const start2 = profileBuild && enabled && typeof OffscreenCanvas === "function" && !entries.has(image) ? performance.now() : null;
    const entry = get(image, rect2, m, viewport, support);
    if (start2 !== null) profileBuild(performance.now() - start2);
    if (!entry) return null;
    const [sx, sy, tx, ty] = m;
    let damage = dirty?.map(([x, y, bw, bh]) => [Math.floor(x * sx + tx), Math.floor(y * sy + ty), Math.ceil(bw * sx) + 2, Math.ceil(bh * sy) + 2]) ?? null;
    if (entry.support) {
      if (damage) {
        const intersections = [];
        for (const [a, b, aw, ah] of damage) for (const [c, d, cw, ch] of entry.support) {
          const x = Math.max(a, c), y = Math.max(b, d), r = Math.min(a + aw, c + cw), v = Math.min(b + ah, d + ch);
          if (r > x && v > y) intersections.push([x, y, r - x, v - y]);
        }
        damage = intersections;
      } else damage = entry.support;
    }
    let sourcePixels = 0, draws = 0;
    ctx2.setTransform(1, 0, 0, 1, 0, 0);
    try {
      for (const { bitmap, bounds: bounds3 } of entry.parts) {
        const [l, t, w, h] = bounds3;
        const crops = plateSubrects(bounds3, w, h, damage, entry.support ? { maxRegions: 6 } : void 0);
        draws += crops.length;
        for (const crop of crops) {
          if (crop.full) ctx2.drawImage(bitmap, l, t);
          else ctx2.drawImage(bitmap, ...crop.source, ...crop.dest);
          sourcePixels += crop.source[2] * crop.source[3];
        }
      }
    } finally {
      ctx2.setTransform(sx, 0, 0, sy, tx, ty);
    }
    return { sourcePixels, draws, sparse: !!entry.support };
  }
  return { draw, reset, snapshot: () => ({ pixels, count, maxPixels }) };
}

// labs/world/desk-atlas.js
var DESK_ATLAS = Object.freeze({
  count: 96,
  columns: 12,
  rows: 8,
  width: 161,
  height: 163,
  sourceWidth: 159,
  sourceHeight: 161,
  padX: 13,
  padTop: 15,
  designWidth: 80,
  designHeight: 92
});
function deskFrame(angle2) {
  const tau3 = 2 * Math.PI;
  return (Math.round(angle2 / tau3 * DESK_ATLAS.count) % DESK_ATLAS.count + DESK_ATLAS.count) % DESK_ATLAS.count;
}
function deskCell(angle2) {
  const a = DESK_ATLAS, i = deskFrame(angle2);
  return [i % a.columns * a.width + 1, Math.floor(i / a.columns) * a.height + 1, a.sourceWidth, a.sourceHeight];
}
function deskCompactDraw(entry, box) {
  const [x, y, w, h] = box, [l, t] = entry.offset, c = entry.cell;
  return { source: c, dest: [x + l * w / 159, y + t * h / 161, c[2] * w / 159, c[3] * h / 161] };
}

// src/player/motion/math.js
var deskClamp = (n) => Math.max(0, Math.min(1, n));
var deskEase = (t) => t * t * (3 - 2 * t);
var deskMix = (a, b, t) => a + (b - a) * t;
var deskTurnDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// labs/world/desk-motion.js
var TAU = 2 * Math.PI;
var seat = [987, 429];
var dir = -2;
var ingress = (p, a, b, v) => {
  const d = b - a, m = Math.sign(d) === Math.sign(v) ? Math.sign(d) * Math.min(Math.abs(d) * 1.25, Math.abs(v)) : 0;
  return a + d * deskEase(p) + m * p * (1 - p) * (1 - p);
};
function createDeskMotion() {
  let action = null, pose = null, angle2 = 0, omega = 0, coast = null;
  const settle = (t, from, speed) => {
    const end = from < 0.46 && speed < 3e-3 ? 0 : TAU, distance = end - from, duration = Math.min(900, Math.max(340, Math.abs(distance) / Math.max(3e-3, speed) * 1.1));
    return { start: t, from, end, duration, impulse: distance > 0 ? Math.min(distance * 2.8, speed * duration) : 0 };
  };
  function update(t) {
    if (coast) {
      const s = deskClamp((t - coast.start) * 1e3 / coast.duration);
      angle2 = s < 1 ? deskMix(coast.from, coast.end, deskEase(s)) + coast.impulse * s * (1 - s) ** 2 : 0;
      omega = 0;
      if (s === 1) coast = null;
    }
    if (!action) return pose;
    const a = action, ms = Math.max(0, (t - a.start) * 1e3);
    if (a.kind === "landing") {
      if (a.still) {
        pose = { kind: "settled", point: seat.slice(), heading: dir, scale: [1, 1], seated: true, occlude: true };
        angle2 = omega = 0;
        action.kind = "settled";
        return pose;
      }
      const p = deskClamp(ms / a.land), v = Math.max(0, ms - a.land), q = deskClamp(v / 1420), phase = q * q * (3 - 2 * q) + 0.23 * q * (1 - q) * (1 - q);
      const spin = TAU * phase, hop = 4 * a.lift * p * (1 - p), compression = 4 * a.lift / a.land * v * (1 - deskClamp(v / 132)) ** 2;
      const x = ingress(p, a.from[0], seat[0], a.travel[0]) + 2.6 * Math.sin(spin) + 3.6 * (1 - Math.cos(spin));
      const y = ingress(p, a.from[1], seat[1], a.travel[1]) - hop + compression + 0.9 * (1 - Math.cos(spin));
      const heading2 = a.heading + deskTurnDelta(a.heading, dir) * deskEase(p) + spin;
      if (p < 1 && a.early) {
        angle2 = deskMix(a.early, a.earlyEnd, deskEase(p)) + a.earlyImpulse * p * (1 - p) ** 2;
        omega = 0;
      } else if (p > 0.87) {
        angle2 = q < 1 ? spin : 0;
        omega = q < 1 ? TAU * (6 * q * (1 - q) + 0.23 * (1 - q) * (1 - 3 * q)) / 1420 : 0;
      }
      const prev = pose, dt = Math.max(1, (t - (prev?.time ?? t)) * 1e3);
      pose = {
        kind: p < 0.83 ? "approach" : p < 1 || v < 132 ? "contact" : q < 1 ? "swivel" : "settled",
        point: [x, y],
        heading: heading2,
        scale: [1 + 0.028 * compression - 0.024 * hop / a.lift, 1 - 0.034 * compression + 0.041 * hop / a.lift],
        seated: p >= 0.83,
        occlude: p > 0.87,
        time: t,
        vx: prev ? (x - prev.point[0]) / dt : 0,
        vy: prev ? (y - prev.point[1]) / dt : 0
      };
      if (q === 1) {
        action.kind = "settled";
        pose = { ...pose, point: seat.slice(), heading: dir, scale: [1, 1], kind: "settled" };
      }
    } else if (a.kind === "depart") {
      const p = a.still ? 1 : deskClamp(ms / 650), q = deskEase(p), hold = 1 - p, push = 4 * p * hold;
      const targetHeading = Math.atan2(a.target[1] - a.from[1], a.target[0] - a.from[0]);
      const heading2 = a.heading + deskTurnDelta(a.heading, targetHeading) * deskEase(deskClamp((p - 0.1) / 0.7));
      const x = deskMix(a.from[0], a.target[0], q) + a.drift[0] * p * hold ** 2 + a.sign * 8 * push * hold;
      const y = deskMix(a.from[1], a.target[1], q) + a.drift[1] * p * hold ** 2 + (17 * hold - 3) * push - Math.sin(Math.PI * p) * 10;
      pose = { kind: p < 0.22 ? "push" : "depart", point: [x, y], heading: heading2, scale: [deskMix(a.scale[0], 1, q) + 0.052 * push * hold, deskMix(a.scale[1], 1, q) - 0.065 * push * hold], seated: p < 0.22, occlude: p < 0.24 };
      if (p === 1) {
        action = null;
        pose = null;
      }
    }
    return pose;
  }
  return {
    start(point, heading2, t, travel = [0, 0], still = false, anchor = point) {
      const old = update(t);
      if (action?.kind === "settled" || action?.kind === "landing") return false;
      const from = old?.point ?? point, span = Math.hypot(seat[0] - from[0], seat[1] - from[1]), land = 430 + Math.min(140, span * 0.75), early = angle2;
      action = {
        kind: "landing",
        start: t,
        from: from.slice(),
        heading: old?.heading ?? heading2,
        travel,
        land,
        lift: 12 + Math.min(11, span * 0.105),
        anchor: anchor.slice(),
        still,
        early,
        earlyEnd: early > TAU / 2 ? TAU : 0,
        earlyImpulse: Math.min(1.65, omega * land)
      };
      coast = null;
      update(t);
      return true;
    },
    move(point, t, still = false) {
      if (!action) return;
      if (action.kind === "depart") {
        action.target = point.slice();
        return;
      }
      if (Math.hypot(point[0] - action.anchor[0], point[1] - action.anchor[1]) < 18) return;
      const p = update(t);
      if (!p) return;
      coast = settle(t, angle2, Math.max(0, omega));
      action = {
        kind: "depart",
        start: t,
        from: p.point.slice(),
        target: point.slice(),
        heading: p.heading,
        scale: p.scale.slice(),
        sign: Math.sign(point[0] - p.point[0]) || 1,
        drift: [Math.max(-5, Math.min(5, (p.vx || 0) * 78)), Math.max(-4, Math.min(4, (p.vy || 0) * 68))],
        still
      };
      update(t);
    },
    detach(t) {
      if (action) {
        update(t);
        coast = settle(t, angle2, Math.max(0, omega));
        action = null;
        pose = null;
      }
    },
    update,
    snapshot() {
      return { angle: angle2, omega, pose, coasting: !!coast };
    },
    get angle() {
      return angle2;
    },
    get active() {
      return !!action || !!coast;
    }
  };
}

// labs/world/shelf-atlas.js
var SHELF_IDS = Object.freeze(["observatory-library", "library-east"]);
var SHELF_SOURCE = Object.freeze([670, 229, 66, 131]);
var SHELF_CELL = Object.freeze({ width: 82, height: 204, columns: 4, rows: 1 });
function shelfCell(id, down) {
  const i = SHELF_IDS.indexOf(id);
  if (i < 0) throw Error("Unknown library shelf");
  return [(i * 2 + Number(down)) * SHELF_CELL.width + 1, 1, 80, 202];
}

// labs/world/journal-atlas.js
var JOURNAL_ATLAS = Object.freeze({ columns: 8, rows: 8, width: 170, height: 126 });
function journalCell(key) {
  if (!Number.isInteger(key) || key < 1 || key > 63) throw Error("Invalid journal pose");
  const a = JOURNAL_ATLAS, i = key - 1;
  return [i % a.columns * a.width + 1, Math.floor(i / a.columns) * a.height + 1, key <= 32 ? 112 : 168, key <= 32 ? 96 : 124];
}
function journalActive(t, age, still = false) {
  if (still) return false;
  const phase = (t % 10.1 + 10.1) % 10.1;
  return age < 1.65 || phase > 0.85 && phase < 4.6;
}

// src/engine/render/authored-split-paint.js
function defineAuthoredSplit(body, effect) {
  if (typeof body !== "function" || typeof effect !== "function") throw new TypeError("Invalid authored split");
  const draw = (...args) => {
    body(...args);
    return effect(...args);
  };
  draw.authoredSplit = { body, effect };
  return draw;
}
function wrapAuthoredSplit(draw, wrap2) {
  const wrapped = wrap2(draw);
  if (draw.authoredSplit) wrapped.authoredSplit = { body: wrap2(draw.authoredSplit.body), effect: wrap2(draw.authoredSplit.effect) };
  return wrapped;
}

// src/engine/render/retained-raster-art.js
function retainedRasterTile({ density, width, height }, [hostX, hostY, hostW, hostH], [x, y, w, h], pad) {
  const sx = width * density / hostW, sy = height * density / hostH, pw = Math.round(width * density), ph = Math.round(height * density);
  const lx = Math.max(0, Math.floor((x - hostX) * sx) - pad), ly = Math.max(0, Math.floor((y - hostY) * sy) - pad);
  const hx = Math.min(pw, Math.ceil((x + w - hostX) * sx) + pad), hy = Math.min(ph, Math.ceil((y + h - hostY) * sy) + pad);
  if (hx <= lx || hy <= ly) return null;
  const source = document.createElement("canvas");
  source.width = hx - lx;
  source.height = hy - ly;
  const g = canvas2D(source), l = lx / pw, t = ly / ph, rr = hx / pw, b = hy / ph;
  return { source, quad: () => [l, t, rr, t, l, b, rr, b], paint(callback) {
    g.resetTransform();
    g.clearRect(0, 0, source.width, source.height);
    g.setTransform(sx, 0, 0, sy, -hostX * sx - lx, -hostY * sy - ly);
    g.save();
    g.lineJoin = g.lineCap = "round";
    try {
      callback(g);
    } finally {
      g.restore();
    }
  } };
}
function retainedRasterPart(visual, host, box, paint, pad = 1) {
  const tile = retainedRasterTile(visual, host, box, pad);
  if (!tile) return null;
  tile.paint(paint);
  return { source: tile.source, quad: tile.quad };
}

// src/engine/render/radial-light.js
function paintRadialHalo(g, x, y, r, color, strength = 1) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color + "00");
  g.save();
  g.globalAlpha *= strength;
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}
function retainedHaloPart(visual, host, { id, x, y, r, color, alpha }) {
  const part = retainedRasterPart(visual, host, [x - r, y - r, 2 * r, 2 * r], (g) => paintRadialHalo(g, x, y, r, color, 1));
  return part ? { id, ...part, alpha: typeof alpha === "function" ? alpha : () => alpha ?? 1 } : null;
}

// src/engine/render/room-drawing.js
function bindDrawRegistration(register, index, getContext, enter, optional = false) {
  return (...args) => {
    const paint = args[index];
    if (optional && paint == null) return register(...args);
    if (typeof paint !== "function") throw new TypeError("Room visual must provide a draw callback");
    args[index] = wrapAuthoredSplit(paint, (callback) => (...paintArgs) => {
      enter(getContext());
      return callback(...paintArgs);
    });
    return register(...args);
  };
}

// src/rooms/library/library.js
function registerLibrary({
  registerSprite,
  registerArt,
  registerNook,
  getContext,
  setContext,
  getTime,
  stage,
  getAccents,
  motion,
  reduce,
  gold,
  cyan,
  contact,
  halo,
  oval: oval2,
  path: path2,
  ramp,
  cut,
  pivot,
  star: star3,
  bakedGroundLight,
  journalAtlas = null,
  captureJournalTile = null
}) {
  const { sin: sin6, cos: cos5, PI: PI6 } = Math;
  let g, accents;
  const enter = (context) => {
    g = context;
    accents = getAccents();
  };
  const sprite = bindDrawRegistration(registerSprite, 3, getContext, enter);
  const art = bindDrawRegistration(registerArt, 4, getContext, enter);
  const nookPart = bindDrawRegistration(registerNook, 5, getContext, enter, true);
  const shelves = /* @__PURE__ */ new Map();
  function rowOfBooks(id, edges, heights, y, slope, delay = 0, enclosed = false) {
    const row = { edges, heights, y, slope, delay, enclosed, angles: heights.map(() => 0), lifts: heights.map(() => 0) };
    if (!shelves.has(id)) shelves.set(id, { down: false, start: -10, rows: [] });
    shelves.get(id).rows.push(row);
    return row;
  }
  function toggleShelf(id, now) {
    const shelf = shelves.get(id);
    if (!shelf) return;
    shelf.down = !shelf.down;
    shelf.start = now;
    for (const row of shelf.rows) {
      row.from = row.angles.slice();
      row.liftFrom = row.lifts.slice();
    }
  }
  function books(id, t) {
    const shelf = shelves.get(id);
    if (!shelf.box && !shelf.down && t - shelf.start > 1.85) {
      for (const row of shelf.rows) {
        row.angles.fill(0);
        row.lifts.fill(0);
      }
      return;
    }
    for (const row of shelf.rows) {
      const { edges, heights, y, slope, delay, enclosed } = row, n = heights.length;
      const base = (x) => enclosed ? y - (x - left2) * slope : 386 - Math.max(0, x - 1159) * 0.323;
      const left2 = edges[0], right = edges[n];
      if (enclosed) {
        g.save();
        const bay = new Path2D("M" + left2 + " " + y + "L" + right + " " + base(right) + "v-24l-" + (right - left2) + " " + (y - base(right)) + "Z");
        g.clip(bay);
        g.fillStyle = ramp(0, y - 28, 0, y, "#211628", "#43252c", "#633831");
        g.fillRect(left2, y - 43, right - left2, 44);
      }
      for (let i = n - 1; i >= 0; i--) {
        const x = edges[i], r = edges[i + 1], b = base(r), h = heights[i];
        const elapsed = t - shelf.start - delay - (shelf.down ? i : n - 1 - i) * 0.118;
        const u = Math.min(1, Math.max(0, elapsed / (shelf.down ? 0.39 : 0.57)));
        const impact = Math.min(1, u / 0.74);
        const k = shelf.down ? impact * impact - 0.045 * Math.sin(PI6 * Math.max(0, u - 0.74) / 0.26) : 1 - (1 - u) ** 3 + 2.2 * u * u * (1 - u) ** 2;
        const target = shelf.down ? enclosed ? 0.82 : 0.92 + 0.29 * i / (n - 1) : 0;
        const angle2 = row.angles[i] = (row.from?.[i] ?? 0) * (1 - k) + target * k;
        const lift = row.lifts[i] = (row.liftFrom?.[i] ?? 0) * (1 - u) + (shelf.down ? 0 : Math.sin(PI6 * u) * (enclosed ? 2.6 : 4.5));
        g.save();
        if (enclosed) {
          const [bx, by, bw, bh] = shelf.box;
          const px = 673 + (bookPointer.x - bx) * 60 / bw, py = 232 + (bookPointer.y - by) * 125 / bh;
          const hovered = !shelf.down && t - shelf.start > 1.65 && px >= x && px < r && py <= b && py >= b - h;
          row.hover ??= heights.map(() => 0);
          const pop = row.hover[i] += (Number(hovered) - row.hover[i]) * 0.39;
          if (pop > 5e-3) {
            g.translate(-1.4 * pop, -3.6 * pop);
            halo(r - 3, b - h + 5, 7, "#ffca61", pop * 0.47);
          }
          const shift = 14 * Math.sin(angle2) * (x - left2) / (right - left2);
          g.translate(-shift, shift * slope);
        }
        const settle = enclosed ? 0 : Math.max(0, angle2 - 0.7) * 4;
        g.translate(r, b - lift + settle);
        g.rotate(angle2);
        g.translate(-r, -b);
        const top2 = b - h;
        const d = !enclosed && i === 0 ? "M1139 383L1139 354 1165 356 1165 385 1159 386Z" : "M" + x + " " + base(x) + "L" + x + " " + (top2 + 1) + "L" + r + " " + top2 + "L" + r + " " + b + "Z";
        g.fillStyle = "#2c1529";
        g.fill(new Path2D(d));
        cut(d);
        if (!shelf.down && u > 0 && u < 1) {
          g.globalAlpha *= Math.sin(PI6 * u);
          halo(r - 2, top2 + 4, 8, "#9bfaff", 0.66);
          star3(r - 2, top2 + 2, 2.3, gold);
          star3(x + 1, top2 + 12 - 12 * u, 1.25, cyan);
        }
        g.restore();
      }
      if (enclosed) g.restore();
    }
  }
  const libraryArchSource = [0, 0, 192, 300];
  let libraryArchPaint = null;
  function paintLibraryArchBase(paint) {
    paint();
    g.fillStyle = ramp(94, 0, 107, 0, "#44222a", "#b56433", "#663324", "#321623");
    g.fillRect(94, 12, 13, 30);
    path2("#38172a", 6, 94, 12, 106, 12);
    path2("#efa259", 3, 94, 10, 106, 10);
    path2("#632d20", 4, 94, 40, 106, 40);
  }
  function retainedLibraryArch(visual) {
    let parts;
    return { parts() {
      if (!libraryArchPaint) return null;
      if (!parts) {
        const base = retainedRasterPart(visual, libraryArchSource, libraryArchSource, (ctx2) => {
          const old = g, outer = getContext();
          g = ctx2;
          setContext(ctx2);
          try {
            paintLibraryArchBase(libraryArchPaint);
          } finally {
            g = old;
            setContext(outer);
          }
        });
        parts = [{ id: "arch-and-rail", ...base }, retainedHaloPart(visual, libraryArchSource, { id: "arch-warm-light", x: 64, y: 167, r: 54, color: "#ff9c32", alpha: (t) => 0.16 + 0.014 * sin6(t * 0.89) })];
      }
      return parts;
    }, frame: (t) => t };
  }
  nookPart(
    "library-arch",
    "Library \u2022 masonry arch",
    [503, 80, 150, 222],
    libraryArchSource,
    "M0 38L11 33 5 26 16 26 22 12 26 23 39 17 38 30 51 27 57 17 64 18 74 6 77 19 89 22 84 32 91 43 116 38 144 38 144 20 100 16 100 11 145 14 153 10 162 15 162 32 187 37V65L180 66 180 80 188 80V98L175 103V248L152 254V178L49 199 47 182 32 179 25 174 10 180 0 192Z",
    defineAuthoredSplit((t, a, paint, { capture = false } = {}) => {
      if (!capture) libraryArchPaint = paint;
      paintLibraryArchBase(paint);
    }, (t) => {
      halo(64, 167, 54, "#ff9c32", 0.16 + 0.014 * sin6(t * 0.89));
    }),
    480,
    78,
    { retainedMotion: retainedLibraryArch }
  );
  const libraryPitch = 0.226;
  const libraryFoot = (x) => 314.5 - (x - 546) * libraryPitch;
  const libraryBackingBox = [541, 200, 89, 124];
  sprite("library-recess", "Library \u2022 fitted walnut backing", libraryBackingBox, () => {
    g.translate(-541, -200);
    const foot = libraryFoot;
    const timber = (d, material) => {
      g.fillStyle = material;
      g.fill(new Path2D(d));
    };
    g.save();
    g.translate(585, foot(585) + 0.8);
    g.transform(1, -libraryPitch, 0, 1, 0, 0);
    contact(0, 0, 44, 3.55);
    g.restore();
    timber(
      `M544 220L625 201V${foot(625)}L546 ${foot(546)}L544 ${foot(544) - 1.2}Z`,
      ramp(544, 215, 624, 301, "#5c392c", "#3c282a", "#261c23")
    );
    g.save();
    g.translate(544, 220);
    g.transform(1, -0.234, 0, 1, 0, 0);
    g.fillStyle = ramp(0, 0, 0, 16, "#1e1521", "#392326", "#72452f", "#442a28");
    g.fillRect(0, 0, 81, 15);
    path2("#d2925577", 0.9, 1, 7.1, 79, 7.1);
    path2("#3a2525", 1.5, 1, 12.77, 80, 12.77);
    for (let i = 0; i < 20; i++) {
      const x = 1 + i * 19 % 64, y = 1.4 + i * 11 % 13;
      path2(i % 3 ? "#f5a46421" : "#2a192650", 0.45, x, y, x + 4 + i * 13 % 12, y + 0.22 * sin6(i));
    }
    g.restore();
    g.save();
    g.translate(546, foot(546));
    g.transform(1, -libraryPitch, 0, 1, 0, 0);
    g.fillStyle = ramp(0, -9, 0, 0, "#362125", "#75513e", "#62412f", "#342631");
    g.fillRect(0, -9, 79, 9);
    path2("#a77b56", 0.72, 0.5, -6.4, 78.5, -6.4);
    path2("#332332", 0.9, 0.1, -0.62, 78.9, -0.62);
    for (let i = 0; i < 14; i++) {
      const x = 2 + i * 23 % 67, y = -2.4 - i * 17 % 6;
      path2(i % 2 ? "#c693602e" : "#351e2c38", 0.46, x, y, x + 3 + i * 9 % 9, y + 0.15 * sin6(i));
    }
    g.restore();
  });
  nookPart(
    "library-ivy",
    "Library \u2022 climbing ivy",
    [616, 163, 47, 74],
    [145, 112, 67, 105],
    "M151 136L158 132 166 137 171 124 177 128 179 117 184 121 181 132 193 128 190 134 184 138 197 140 193 144 178 142 185 149 174 147 179 154 171 153 176 163 169 161 174 174 168 170 171 186 164 180 164 197 157 207 155 194 159 182 153 188 156 174 151 176 154 161 149 167 149 152 145 150 154 144Z",
    (t, a, paint) => pivot(169, 135, 0.025 * sin6(0.64 * t) + 0.09 * sin6(a * 5) * Math.exp(-2 * a), paint)
  );
  nookPart(
    "library-vine",
    "Library \u2022 hanging vine",
    [505, 124, 45, 110],
    [3, 59, 57, 149],
    "M6 61L20 66 28 73 38 67 45 77 58 75 53 86 42 90 53 96 48 103 39 101 51 108 46 115 36 111 44 125 38 132 44 142 34 138 43 155 37 153 41 170 37 168 36 186 30 201 28 181 23 174 26 165 20 155 26 149 18 136 22 129 14 120 20 112 8 109 17 98 4 93 15 84Z",
    (t, a, paint) => pivot(28, 65, 0.023 * sin6(0.48 * t + 2) + 0.07 * sin6(4 * a) * Math.exp(-a), paint)
  );
  nookPart(
    "reading-lamp",
    "Library \u2022 amber lantern",
    [528, 163, 66, 70],
    [32, 112, 85, 94],
    "M67 143L72 134 76 143 88 151 86 155 86 176 90 180 73 185 56 181 59 176 59 155 56 151Z",
    defineAuthoredSplit((t, a, paint) => paint(), (t, a) => {
      halo(72, 164, 39, "#ffab35", 0.29 + 0.016 * sin6(t * 0.93) + 0.3 * Math.exp(-a));
      halo(73, 174, 16, "#ffcf57", 0.17);
    })
  );
  const libraryIds = ["observatory-library", "library-east"];
  const bookPointer = { x: -1, y: -1 };
  stage.addEventListener("pointermove", (event) => {
    const rect2 = stage.playerBounds?.() || stage.getBoundingClientRect();
    bookPointer.x = (event.clientX - rect2.left) * 1344 / rect2.width;
    bookPointer.y = (event.clientY - rect2.top) * 756 / rect2.height;
  });
  stage.addEventListener("pointerleave", () => {
    bookPointer.x = bookPointer.y = -1;
  });
  function shelfAtRest(id) {
    const shelf = shelves.get(id);
    if (getTime() - shelf.start < 2.5) return false;
    const [x, y, w, h] = shelf.box;
    if (!shelf.down && bookPointer.x >= x && bookPointer.x <= x + w && bookPointer.y >= y && bookPointer.y <= y + h) return false;
    return !shelf.rows.some((row) => row.hover?.some((pop) => pop > 5e-3));
  }
  function bookPoseSnapshot(shelf) {
    return { down: shelf.down, start: shelf.start, pointer: { ...bookPointer }, rows: shelf.rows.map((row) => ({
      angles: row.angles.slice(),
      lifts: row.lifts.slice(),
      hover: row.hover?.slice(),
      from: row.from?.slice(),
      liftFrom: row.liftFrom?.slice()
    })) };
  }
  function restoreBookPose(shelf, snapshot) {
    shelf.down = snapshot.down;
    shelf.start = snapshot.start;
    Object.assign(bookPointer, snapshot.pointer);
    shelf.rows.forEach((row, i) => {
      const state = snapshot.rows[i];
      row.angles = state.angles.slice();
      row.lifts = state.lifts.slice();
      for (const key of ["hover", "from", "liftFrom"]) if (state[key]) row[key] = state[key].slice();
      else delete row[key];
    });
  }
  for (const [index, id] of libraryIds.entries()) {
    const x = 546 + 39.25 * index;
    const box = [x, libraryFoot(x) - 98.3, 40, 100.8];
    rowOfBooks(id, [682, 690, 696, 702, 708, 714, 719, 723, 727], [21, 21, 18, 22, 21, 21, 20, 19], 276, 0.21, 0, true);
    rowOfBooks(id, [682, 690, 696, 703, 709, 716, 721, 727], [18, 20, 18, 21, 19, 19, 18], 307, 0.235, 0.14, true);
    rowOfBooks(id, [682, 687, 692, 697, 703, 710, 716, 722, 727], [19, 19, 20, 19, 20, 20, 18, 18], 338, 0.24, 0.28, true);
    const shelf = shelves.get(id);
    shelf.box = box;
    let priorPose;
    art(id, index ? "Library \u2022 east bookcase" : "Library \u2022 west bookcase", box, [673, 232, 60, 125], defineAuthoredSplit(() => {
      const silhouette = index ? "M674.2 248L730.5 234V339.4L679 353.7L674.2 352.3Z" : "M673 246.3L731.5 233.7V339.1L679 353.8L673 352Z";
      cut(silhouette);
      cut("M673.1 244.3L683 244 697 241 715 237 730.8 233.8V238.4L711 244 687 250.3L676 252 673.1 249Z");
      g.save();
      g.translate(679, 349.9);
      g.transform(1, -0.27, 0, 1, 0, 0);
      path2("#251c25", 1.6, 0, 2.7, 49.5, 2.7);
      path2("#b0825f9a", 0.76, 0.5, -1.9, 49, -1.9);
      path2("#422729a0", 0.55, 2, 0.5, 46, 0.5);
      g.restore();
    }, (t, a, options) => {
      const capture = options?.capture === true;
      const after = capture ? bookPoseSnapshot(shelf) : null;
      if (capture) {
        if (!priorPose) throw Error("Library source pose unavailable");
        restoreBookPose(shelf, priorPose);
      } else if (options) priorPose = bookPoseSnapshot(shelf);
      try {
        books(id, t);
        for (const row of shelf.rows) {
          const y = row.y - 23;
          g.save();
          g.translate(682, y);
          g.transform(1, -row.slope, 0, 1, 0, 0);
          g.fillStyle = ramp(0, 0, 0, 18, "#ffbd5447", "#ff992000");
          g.fillRect(0, 0, 45, 18);
          path2("#ffcb7666", 0.9, 1, 0, 44, 0);
          g.restore();
        }
      } finally {
        if (after) restoreBookPose(shelf, after);
      }
    }));
  }
  const lecternLight = bakedGroundLight(120, 130, () => {
    contact(67, 105, 52, 10);
    contact(20, 111, 9, 3);
    contact(49, 119, 10, 3.4);
    contact(107, 107, 8, 3);
  });
  nookPart(
    "lectern",
    "Library \u2022 walnut lectern",
    [542, 240, 97, 106],
    [94, 217, 120, 130],
    "M109 271L171 254 206 280 206 289 199 291 205 323 201 325 198 317 145 330 145 337 140 338 137 313 119 307 116 329 111 330 113 300 110 287 104 281Z M119 288L135 300 136 311 119 307Z M147 327L195 316 195 313 146 324Z M145 302L194 291 194 300 175 298 146 308Z",
    (t, a, paint) => {
      lecternLight(94, 217);
      paint();
    }
  );
  const journalEdge = [[149, 255], [172.2, 249.8], [169.2, 282.4], [197, 274.3]];
  const journalCurlFrames = /* @__PURE__ */ new Map();
  let journalPaper;
  const journalFlat = (u, v) => [0, 1].map((i) => {
    const top2 = journalEdge[0][i] + (journalEdge[1][i] - journalEdge[0][i]) * u;
    const bottom = journalEdge[2][i] + (journalEdge[3][i] - journalEdge[2][i]) * u;
    return top2 + (bottom - top2) * v;
  });
  function journalProject(u, v, bend, turn) {
    const [x, y] = journalFlat(u, v);
    if (turn !== null) {
      const [bx, by] = journalFlat(0, v), angle2 = PI6 * turn;
      const yaw = cos5(angle2), lift = sin6(angle2) * u;
      return [bx + (x - bx) * yaw - 2.5 * lift * u, by + (y - by) * yaw - (17.5 + 3.8 * (1 - v)) * lift - 2.2 * lift * u];
    }
    const curl = bend * u * u * (0.62 + 0.38 * (1 - v));
    return [x - 3.4 * curl, y - 8.3 * curl];
  }
  function journalSheet(amount, turn = null) {
    const turning = turn !== null, step = Math.round((turning ? turn : amount) * 32);
    if (!step || turning && step >= 32) return;
    const key = step + (turning ? 32 : 0), pose = turning ? step / 32 : null;
    const [left2, top2, width, height] = turning ? [118, 226, 84, 62] : [147, 240, 56, 48];
    const baked = journalAtlas?.(key);
    if (journalAtlas && !baked) throw Error("Missing journal pose " + key);
    if (!baked && !journalPaper) {
      journalPaper = document.createElement("canvas");
      journalPaper.width = 56;
      journalPaper.height = 38;
      const c = canvas2D(journalPaper);
      c.filter = "saturate(79%) brightness(102%)";
      c.drawImage(accents, 627, 325, 56, 38, 0, 0, 56, 38);
    }
    let tile = journalCurlFrames.get(key);
    if (!baked && !tile) {
      tile = document.createElement("canvas");
      tile.width = width * 2;
      tile.height = height * 2;
      journalCurlFrames.set(key, tile);
      const c = canvas2D(tile), bend = turning ? 0 : step / 32;
      c.scale(2, 2);
      c.translate(-left2, -top2);
      const triangle = (S3, D) => {
        const [s, p, q] = S3, [d, r, t] = D;
        const u = p[0] - s[0], v = p[1] - s[1], w = q[0] - s[0], z = q[1] - s[1], det = u * z - v * w;
        const a = ((r[0] - d[0]) * z - (t[0] - d[0]) * v) / det;
        const b = ((r[1] - d[1]) * z - (t[1] - d[1]) * v) / det;
        const k = ((t[0] - d[0]) * u - (r[0] - d[0]) * w) / det;
        const l = ((t[1] - d[1]) * u - (r[1] - d[1]) * w) / det;
        c.save();
        c.beginPath();
        c.moveTo(...d);
        c.lineTo(...r);
        c.lineTo(...t);
        c.closePath();
        c.clip();
        c.transform(a, b, k, l, d[0] - a * s[0] - k * s[1], d[1] - b * s[0] - l * s[1]);
        c.drawImage(journalPaper, 147, 247);
        c.restore();
      };
      const outline = new Path2D();
      const segments = 7;
      outline.moveTo(...journalProject(0, 0, bend, pose));
      for (let i = 1; i <= segments; i++) outline.lineTo(...journalProject(i / segments, 0, bend, pose));
      outline.lineTo(...journalProject(1, 1, bend, pose));
      for (let i = segments - 1; i >= 0; i--) outline.lineTo(...journalProject(i / segments, 1, bend, pose));
      outline.closePath();
      c.fillStyle = "#e8ba82";
      c.fill(outline);
      for (let i = 0; i < segments; i++) {
        const u = i / segments, v = (i + 1) / segments, uv = [[u, 0], [v, 0], [u, 1], [v, 1]];
        const src = uv.map((p) => journalFlat(...p)), dst = uv.map((p) => journalProject(...p, bend, pose));
        for (const face of [[0, 1, 2], [2, 1, 3]]) triangle(face.map((j) => src[j]), face.map((j) => dst[j]));
      }
      if (turning && pose > 0.5) {
        c.fillStyle = "rgba(249,211,155," + Math.min(0.37, (pose - 0.5) * 2.7) + ")";
        c.fill(outline);
      }
      c.strokeStyle = "rgba(255,234,185," + (turning ? 0.38 * Math.sin(PI6 * pose) : 0.47 * bend) + ")";
      c.lineWidth = 0.65;
      c.beginPath();
      c.moveTo(...journalProject(0.39, 0, bend, pose));
      for (let i = 3; i <= 7; i++) c.lineTo(...journalProject(i / 7, 0, bend, pose));
      c.lineTo(...journalProject(1, 1, bend, pose));
      c.stroke();
      captureJournalTile?.(key, tile);
    }
    if (!turning) {
      g.save();
      const under = new Path2D("M169 250L175 250 198 274 194 276Z");
      g.clip(under);
      g.globalAlpha = 0.16 * step / 32;
      g.fillStyle = "#753a39";
      g.fill(under);
      g.restore();
    }
    if (baked) {
      const trim = baked.trim;
      if (trim) {
        const [fw, fh] = trim.full, [x, y] = trim.offset, [, , cw, ch] = trim.cell;
        g.drawImage(baked.image, ...trim.cell, left2 + x * width / fw, top2 + y * height / fh, cw * width / fw, ch * height / fh);
      } else g.drawImage(baked.image, ...baked.rect, left2, top2, width, height);
    } else g.drawImage(tile, left2, top2, width, height);
  }
  nookPart(
    "open-journal",
    "Library \u2022 enchanted journal",
    [542, 240, 97, 106],
    [94, 217, 120, 130],
    "M109 266L115 263 115 258 137 252Q142 251 147 257Q148 252 153 252L170 248 175 249 199 269 203 277 204 281 169 290 141 297 138 295Z",
    defineAuthoredSplit((t, a, paint) => paint(), (t, a) => {
      const turning = a < 1.65;
      const idlePhase = t % 10.1;
      const envelope = (from, to) => idlePhase > from && idlePhase < to ? sin6(PI6 * (idlePhase - from) / (to - from)) ** 2 : 0;
      const idle = envelope(0.85, 3.9) + 0.13 * envelope(3.9, 4.6);
      const f = turning ? Math.min(1, a / 1.65) : 0;
      if (!motion.checked || reduce.matches) return;
      if (turning) {
        for (let j = 0; j < 3; j++) {
          const progress = Math.max(0, Math.min(1, (f - j * 0.15) / 0.7));
          if (progress > 0 && progress < 1) journalSheet(0, progress);
        }
        for (let i = 0; i < 8; i++) {
          const p = (f - i * 0.052) / 0.62;
          if (p <= 0 || p >= 1) continue;
          star3(158 + 30 * sin6(i * 4 + p * 2), 273 - 47 * p, 2.5 * sin6(p * PI6), gold);
        }
      } else journalSheet(idle);
      if (turning) halo(156, 271, 42, "#ffaf3b", 0.09 + 0.22 * sin6(f * PI6));
    })
  );
  sprite("library-dust", "Library \u2022 lamplit motes", [532, 176, 103, 158], (t) => {
    for (let i = 0; i < 13; i++) {
      const f = (i * 0.618 + t * (0.032 + i % 3 * 7e-3)) % 1;
      g.globalAlpha = 0.56 * sin6(PI6 * f);
      oval2(12 + i * 17 % 80 + 5 * sin6(i + t * 0.53), 145 - 130 * f, 0.7 + i % 3 * 0.16, 0.9, "#ffdf8f");
    }
  });
  return {
    libraryIds,
    shelves,
    shelfAtRest,
    toggleShelf,
    setBookPointer(x, y) {
      bookPointer.x = x;
      bookPointer.y = y;
    },
    prepareJournalTile(key) {
      enter(getContext());
      journalSheet(key <= 32 ? key / 32 : 0, key <= 32 ? null : (key - 32) / 32);
    }
  };
}

// src/rooms/pond/blossom-composite.js
var branchBounds = Object.freeze([[0, 83, 69, 63], [39, 122, 41, 34], [16, 37, 78, 69], [53, 14, 69, 63], [81, 1, 73, 54], [118, 0, 94, 49], [168, 0, 62, 55], [200, 35, 59, 54], [210, 69, 50, 49], [161, 98, 65, 37], [136, 61, 54, 50], [62, 74, 50, 40]].map(Object.freeze));

// src/engine/scene/placement-data.js
function createSceneGeometry(includeKitchen) {
  const surfaces = [
    ["roof", [[977, 253], [1083, 223], [1298, 248], [1180, 292]]],
    ["upper", [[80, 374], [152, 333], [348, 303], [418, 306], [508, 289], [530, 278], [705, 247], [833, 255], [833, 434], [925, 401], [1007, 433], [1190, 480], [1298, 446], [1313, 448], [1058, 555], [789, 505], [696, 487], [650, 512], [484, 480], [328, 433], [330, 377], [225, 359], [158, 378], [80, 357]]],
    ["garden-walk", [[100, 358], [328, 357], [372, 456], [320, 527], [75, 525]]],
    ["lounge", [[47, 513], [162, 495], [229, 475], [324, 446], [475, 389], [673, 441], [760, 492], [645, 520], [604, 568], [426, 630], [298, 637], [197, 606], [24, 525]]],
    ["main-stairs", [[675, 505], [764, 518], [669, 659], [578, 641]]],
    ["landing", [[511, 657], [578, 637], [669, 660], [697, 682], [647, 706], [505, 673]]],
    ["basement", [[700, 677], [782, 624], [855, 603], [974, 640], [1059, 685], [989, 728], [904, 711], [841, 751], [765, 733], [648, 713]]]
  ];
  const baseFootprints = [
    ...includeKitchen ? [["kitchen", [[48, 316], [169, 292], [239, 292], [355, 295], [350, 346], [208, 367], [50, 348]], 367, 4]] : [],
    ["sofa", [[290, 436], [310, 416], [462, 393], [628, 417], [627, 450], [582, 465], [503, 439], [469, 437], [354, 485], [291, 463]], 485, 5],
    ["coffee-table", [[420, 477], [517, 477], [539, 498], [501, 513], [420, 497]], 511, 6],
    ["workstation", [[860, 441], [995, 393], [1138, 441], [1091, 461], [1061, 448], [1061, 428], [997, 407], [938, 428], [938, 448], [905, 461]], 461, 5],
    ["desk-chair", [[976, 445], [1007, 445], [1017, 460], [1003, 467], [979, 463], [971, 454]], 467, 7],
    ["potted-plant", [[1163, 415], [1170, 411], [1179, 411], [1186, 416], [1185, 421], [1174, 424], [1164, 421]], 424, 7],
    ["blossom-tree", [[99, 496], [139, 475], [185, 481], [197, 489], [172, 503], [133, 510], [105, 506]], 510, 7],
    ["media-console", [[201, 461], [305, 436], [320, 468], [231, 493], [204, 488]], 493, 6],
    ["koi-pond", [[21, 533], [165, 506], [337, 511], [441, 550], [423, 611], [294, 635], [209, 621], [42, 552]], 635, 8]
  ];
  const layoutBases = { ...includeKitchen ? { kitchen: [27, 0, 523, 424] } : {}, "sofa": [289, 342, 340, 146], "rug": [305, 434, 350, 114], "coffee-table": [412, 419, 130, 94], "workstation": [857, 341, 284, 121], "desk-monitors": [919, 332, 150, 56], "desk-chair": [969, 400, 49, 67], "potted-plant": [1145, 362, 55, 62], "blossom-tree": [42, 335, 190, 176], "koi-pond": [12, 484, 448, 256], "stair-rail-left": [497, 476, 190, 236], "stair-rail-right": [658, 472, 150, 211], "terrace-fence": [520, 195, 330, 137], "rocket": [900, 40, 250, 88] };
  const railPaths2 = [
    { id: "garden-vines", box: [961, 210, 316, 146], paths: [[[965, 255], [1179, 292], [1254, 262]]] },
    { id: "stair-rail-left", z: 9, paths: [[[585, 630], [508, 668], [635, 707]]] },
    { id: "stair-rail-right", z: 10, paths: [[[773, 514], [668, 648], [698, 678]]] },
    // Follow the curved rear sill through the lantern posts.
    { id: "observatory-rail", box: [543, 193, 312, 90], paths: [[[552, 271], [610, 260], [670, 253], [745, 250], [810, 253], [845, 256]]] }
  ];
  const depthGroups2 = [
    ["sofa napping-cat", [[0, 82], [18, 99], [27, 91], [57, 57], [87, 82], [100, 68]]],
    ["coffee-table", [[0, 66], [47, 99], [100, 71]]],
    ["lounge-books", 95],
    ["lounge-beanbag", [[0, 71], [22, 81], [50, 91], [76, 88], [100, 72]]],
    ["media-console mountain-screen", [[0, 80], [25, 98], [100, 78]]],
    ["blossom-tree", 96],
    ["tree-roots", 94],
    ["pond-turtle", 78],
    ["pond-lamp", 96],
    ["pond-frog", 91],
    [
      "workstation desk-monitors desk-keys desk-keyboard-left desk-mug desk-succulent",
      [[0, 88], [15, 99], [45, 70], [85, 99], [100, 86]]
    ],
    ["desk-chair", 96],
    ["portrait", 98],
    ["crystal-cabinet cabinet-globe cabinet-drawer-0 cabinet-drawer-1", 96],
    ["lectern open-journal", 94],
    ["brass-scope", 96],
    ["garden-table tea-light", 95],
    ["reading-chair", 95],
    ["lab-bench lab-drawers lab-puppy lab-tools", [[0, 74], [58, 99], [100, 78]]],
    ["server-rack", 98],
    ["lab-vials", 96],
    ["lab-core", 97],
    ["lab-bin", 98],
    ["mailbox mail-post mail-door mail-letter mail-flag mail-garden", 94],
    ...["study-palm", "potted-plant", "balcony-palm", "lab-planter"].map((id) => [id, 96])
  ].map(([names, front]) => ({ ids: names.split(" "), front }));
  return { surfaces, baseFootprints, layoutBases, railPaths: railPaths2, depthGroups: depthGroups2 };
}

// src/engine/scene/scene-layout-model.js
var BASE_BOXES = Object.freeze({
  kitchen: [27, 0, 523, 424],
  sofa: [315, 326, 361, 139],
  rug: [312, 426, 356, 121],
  "coffee-table": [425, 405, 158, 114],
  workstation: [861, 333, 273, 111],
  "desk-monitors": [907, 301, 177, 66],
  "desk-chair": [957, 377, 73, 92],
  "potted-plant": [1273, 379, 52, 60],
  "blossom-tree": [20, 320, 211, 196],
  "koi-pond": [12, 484, 448, 256],
  "stair-rail-left": [497, 476, 190, 236],
  "stair-rail-right": [658, 472, 150, 211],
  "terrace-fence": [520, 195, 330, 137],
  rocket: [900, 40, 250, 88]
});
for (const b of Object.values(BASE_BOXES)) Object.freeze(b);
var BEFORE_ANCHOR = Object.freeze({
  "garden-vines": ["garden-carpet", "reading-chair", "garden-table", "tea-light", "garden-blooms"],
  "library-dust": ["sofa", "napping-cat", "cat-dreams", "coffee-table"],
  "study-balustrade": ["balcony-palm"],
  house: ["dome-lights", "deck-underside"],
  dome: ["west-isle", "east-isle", "sky-city", "sakura-isle", "dome-crown"],
  "blossom-tree": ["sun-banner", "pond-bank-weathering", "cherry-soil"],
  "koi-pond": ["cherry-soil-apron"],
  workstation: ["study-rug", "monitor-glow", "gallery-print", "hanging-pot"],
  "potted-plant": ["wall-vault", "portrait"],
  orrery: ["dome-harness"],
  "desk-chair": ["desk-keyboard-left"]
});
for (const children of Object.values(BEFORE_ANCHOR)) Object.freeze(children);

// src/engine/scene/contact-query.js
function bounds2(points) {
  let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
  for (const [x, y] of points) {
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  return [l, t, r, b];
}
function inBounds(x, y, [l, t, r, b], pad = 0) {
  return x >= l - pad && x <= r + pad && y >= t - pad && y <= b + pad;
}
function intersects([l, t, r, b], [ql, qt, qr, qb], pad = 0) {
  return l - pad <= qr && r + pad >= ql && t - pad <= qb && b + pad >= qt;
}
function createContactModel({ surfaces, footprints, rails }) {
  const floor = surfaces.map(([id, polygon]) => ({ id, polygon, box: bounds2(polygon) }));
  const allSolids = footprints.map(([id, polygon]) => ({ id, polygon, box: bounds2(polygon) }));
  const allFences = rails.map((r) => ({ ...r, box: bounds2(r.segments.flat()) }));
  function snapshot(isPhysical, region = null) {
    const solids = allSolids.filter(({ id, box }) => (!region || intersects(box, region)) && isPhysical(id));
    const fences = allFences.filter(({ id, box, width }) => (!region || intersects(box, region, width)) && isPhysical(id));
    let outside = null;
    function surface(x, y) {
      for (const { id, polygon, box } of floor) if (inBounds(x, y, box) && inside(x, y, polygon)) return id;
      return null;
    }
    function blocked(x, y) {
      if (region && !inBounds(x, y, region)) return (outside ??= snapshot(isPhysical)).blocked(x, y);
      for (const { polygon, box } of solids) if (inBounds(x, y, box) && inside(x, y, polygon)) return true;
      for (const { box, width, segments } of fences) {
        if (!inBounds(x, y, box, width)) continue;
        for (const [a, b] of segments) if (segmentDistance(x, y, a, b) <= width) return true;
      }
      return false;
    }
    function receiver(x, y) {
      const id = surface(x, y);
      return id && !blocked(x, y) ? id : null;
    }
    function projection2(x, y) {
      for (let dy = 0; dy <= 112; dy += 3) {
        const id = receiver(x, y + dy);
        if (id) return { x, y: y + dy, id, dist: dy };
      }
      return null;
    }
    return { surface, blocked, receiver, projection: projection2 };
  }
  return { snapshot };
}

// src/player/effects/trails.js
function wheelTravelAngle(angle2, dx, dy, radius = 4.5) {
  const sign = Math.abs(dx) >= Math.abs(dy) * 0.2 ? Math.sign(dx) : Math.sign(dy);
  return (angle2 + sign * Math.hypot(dx, dy) * 180 / (Math.PI * radius)) % 360;
}
function cartoonWheelPose(angle2) {
  const frame = Math.floor((angle2 % 360 + 360) % 360 / 45);
  const poses = [
    [0, 1, 1, 0, 0],
    [45, 0.86, 1.17, 1, -2],
    [90, 1.24, 0.8, 2, 1.5],
    [135, 1.08, 0.94, 3, 0.75],
    [180, 1, 1, 4, 0],
    [225, 0.86, 1.17, 5, -2],
    [270, 1.24, 0.8, 6, 1.5],
    [315, 1.08, 0.94, 7, 0.75]
  ];
  const [rotation, wide, tall, tread, bounce] = poses[frame];
  return { frame, rotation, wide, tall, tread, bounce };
}

// labs/world/player-drive.js
var clamp3 = (v, a, b) => Math.max(a, Math.min(b, v));
var smooth2 = (p) => p * p * (3 - 2 * p);
var lerp = (a, b, t) => a + (b - a) * t;
function worldDriveGeometry(map2) {
  const { surfaces, baseFootprints, layoutBases, railPaths: railPaths2 } = createSceneGeometry(!!map2.kitchenActors);
  const placed = { ...BASE_BOXES, ...map2.boxes };
  if (map2.boxes["blossom-sway"]) placed["blossom-tree"] = map2.boxes["blossom-sway"];
  const footprints = baseFootprints.map(([id, p, front, z]) => {
    const b = layoutBases[id], q = placed[id];
    if (!b || !q) return [id, p, front, z];
    const { project, sy } = createBoxProjection(b, q);
    const points = p.map(project), delta = (front - Math.max(...p.map((v) => v[1]))) * sy;
    return [id, points, Math.max(...points.map((v) => v[1])) + delta, z];
  });
  const rails = railPaths2.map(({ id, box, paths: paths3 }) => {
    const b = box || layoutBases[id], q = placed[id] || b, { sx, sy, project } = createBoxProjection(b, q);
    return { id, width: Math.max(3, 6 * Math.min(sx, sy)), segments: paths3.flatMap((path2) => {
      const p = path2.map(project);
      return p.slice(1).map((v, i) => [p[i], v]);
    }) };
  });
  return { surfaces, footprints, rails };
}
function createWorldDrive(map2) {
  const geometry = worldDriveGeometry(map2), snapshot = createContactModel(geometry).snapshot(() => true);
  const treeFoot = geometry.footprints.find((p) => p[0] === "blossom-tree")?.[1];
  let last = null, contact = null, from = 0, target = 0, at = 0, extension = 0, angle2 = 0, lastMove = -Infinity, energy = 0;
  const wheelFrames = Array.from({ length: 8 }, (_, i) => cartoonWheelPose(i * 45));
  function reset() {
    last = contact = null;
    from = target = extension = angle2 = energy = 0;
    lastMove = -Infinity;
  }
  return {
    surfaces: geometry.surfaces,
    reset,
    onTreeFoot(point) {
      return !!treeFoot && inside(...point, treeFoot);
    },
    update(point, t, unit2, animate) {
      if (!point) {
        reset();
        return null;
      }
      const [x, y] = point;
      const initial = !last, moved = initial || last.x !== x || last.y !== y;
      if (moved) {
        const blocked = snapshot.blocked(x, y), id = blocked ? null : snapshot.surface(x, y);
        let shadow = blocked ? null : id ? { x, y, id, dist: 0 } : snapshot.projection(x, y);
        if (shadow && shadow.y > 257 && shadow.y < 431 && shadow.x < 834) {
          shadow.edge = Math.min(1, (834 - shadow.x) / 20);
          shadow.x = Math.min(816, shadow.x);
        }
        contact = { id, blocked, shadow };
        if (last && last.id && id && animate) {
          const dx = (x - last.x) * unit2, dy = (y - last.y) * unit2;
          const speed = Math.hypot(dx, dy) / Math.max(8, (t - lastMove) * 1e3);
          angle2 = wheelTravelAngle(angle2, dx, dy);
          energy = Math.min(1, 0.35 + speed * 0.8);
        } else energy = 0;
        last = { x, y, id };
        lastMove = t;
      }
      const desired = contact.id ? 1 : 0;
      if (target !== desired) {
        from = extension;
        target = desired;
        at = t;
        if (!animate || initial) extension = from = target;
      }
      extension = animate ? lerp(from, target, smooth2(clamp3((t - at) / (target ? 0.3 : 0.21), 0, 1))) : target;
      if (t - lastMove >= 0.14 || !animate || !target) energy = 0;
      return {
        contact: contact.id,
        blocked: contact.blocked,
        shadow: contact.shadow,
        extension,
        wheel: wheelFrames[Math.floor((angle2 % 360 + 360) % 360 / 45)],
        energy
      };
    }
  };
}
var locatorSamples = [[-7, -24], [0, -24], [7, -24], [-7, -18], [0, -18], [7, -18], [-7, -12], [0, -12], [7, -12]];
function avatarMaskOverlap(mask, meta, point) {
  if (!mask || !meta) return false;
  const [mw, mh] = meta.size, [x, y, w, h] = meta.box;
  let covered = 0;
  for (const [dx, dy] of locatorSamples) {
    const px = Math.floor((point[0] + dx - x) * mw / w), py = Math.floor((point[1] + dy - y) * mh / h);
    if (px >= 0 && px < mw && py >= 0 && py < mh && mask[py * mw + px] && ++covered >= 2) return true;
  }
  return false;
}
function driveDamage(shadow) {
  if (!shadow) return null;
  const radius = Math.ceil(17 * (1 + shadow.dist / 180)) + 2;
  return [shadow.x - radius, shadow.y - radius * 0.4 - 2, 2 * radius, radius * 0.8 + 4];
}
function createFloorClip(surfaces) {
  const path2 = new Path2D();
  for (const [, points] of surfaces) {
    path2.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) path2.lineTo(...points[i]);
    path2.closePath();
  }
  return path2;
}
function paintDriveShadow(g, s, clip) {
  if (!s) return;
  const radius = 17 * (1 + s.dist / 180);
  g.save();
  g.clip(clip);
  g.translate(s.x, s.y);
  g.scale(1, 0.4);
  const gradient = g.createRadialGradient(0, 0, 0, 0, 0, radius);
  gradient.addColorStop(0, `rgba(30,25,35,${Math.max(0.25, 0.7 - s.dist / 190) * (s.edge ?? 1)})`);
  gradient.addColorStop(0.65, "rgba(35,29,39,.22)");
  gradient.addColorStop(1, "rgba(35,29,39,0)");
  g.fillStyle = gradient;
  g.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  g.restore();
}
function rect(g, x, y, w, h, r, fill, stroke = null, line2 = 1) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = line2;
    g.stroke();
  }
}
function wheel(g, x, y, heading2, pose, side, extension) {
  const dx = Math.cos(heading2), dy = Math.sin(heading2), perspective = 0.52 + 0.48 * Math.abs(dx), near2 = side < 0 ? 1 - 0.16 * Math.max(0, dx) : 1 + 0.16 * Math.min(0, dx);
  const { wheel: wheel2, energy } = pose;
  g.save();
  g.translate(x, y + lerp(-9, 3, extension));
  g.globalAlpha *= Math.min(1, extension * 2.8);
  g.scale(lerp(0.55, 1, extension), lerp(0.15, 1, extension));
  rect(g, -2.2, -13, 4.4, 8, 1.4, "#91aca8", "#253945");
  g.transform(1, Math.tan(16 * Math.PI / 180 * dx * dy), 0, 1, 0, 0);
  g.scale(perspective * near2 * (1 + (wheel2.wide - 1) * energy), near2 * (1 + (wheel2.tall - 1) * energy));
  rect(g, -5.5, -9, 11, 11, 4.2, "#526571", "#253443", 1.7);
  rect(g, -3.7, -2, 7.4, 2.5, 1, "#293846");
  rect(g, -3.6, -7.7, 6.6, 1.1, 0.5, "#93a8aa");
  const baseAlpha = g.globalAlpha;
  g.globalAlpha = baseAlpha * Math.abs(dx);
  g.save();
  g.translate(0, -3.7);
  g.rotate(wheel2.rotation * Math.PI / 180);
  g.beginPath();
  g.arc(0, 0, 3, 0, 2 * Math.PI);
  g.fillStyle = "#d4e5da";
  g.fill();
  g.strokeStyle = "#273b47";
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = "#4a626d";
  g.fillRect(-0.45, -2, 0.9, 4);
  g.fillRect(-2, -0.45, 4, 0.9);
  g.restore();
  g.globalAlpha = baseAlpha * (1 - Math.abs(dx));
  g.fillStyle = "#a5b7b4";
  for (let i = 0; i < 3; i++) g.fillRect(-3.2, -6 + i * 2.2 + wheel2.tread % 2 * 0.5, 6.4, 0.8);
  g.restore();
}
function paintPartialJet(g, point, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  const x = point[0] - 15, y = point[1] - 32;
  rect(g, x + 6, y + 27, 21, 6, 3, "#98ffef", "#257b77");
  g.beginPath();
  g.ellipse(x + 16.5, y + 34.1, 17.5, 1.6, 0, 0, 2 * Math.PI);
  g.strokeStyle = "#489d9d";
  g.lineWidth = 0.85;
  g.stroke();
  g.restore();
}
function paintDriveAvatar(g, sprites2, point, heading2, t, animate, pose) {
  const extension = pose?.extension ?? 0;
  if (extension <= 1e-3) {
    drawHeading(g, sprites2.headings, point, heading2, t, animate);
    return;
  }
  wheel(g, point[0] - 7.5, point[1] - 2, heading2, pose, -1, extension);
  wheel(g, point[0] + 7.5, point[1] - 2, heading2, pose, 1, extension);
  paintPartialJet(g, point, 1 - extension);
  drawHeading(g, sprites2.seated, point, heading2, t, animate);
}
function drivePaintKey(heading2, t, animate, pose) {
  const frame = headingFrame(heading2, playerBlink(t, animate)), ext = pose?.extension ?? 0;
  if (ext <= 1e-3) return "flight:" + frame;
  return [frame, heading2, ext, pose.wheel.frame, pose.energy].join(":");
}

// src/rooms/exterior/citadel-motion.js
var cityArtBox = [1422, 20, 296, 154];
var cityBodyBox = [1470, 20, 200, 154];
var cityHaloBox = [1585, 60, 36, 36];
var islandDrift = (t, a, phase) => 1.5 * Math.sin(t * 0.49 + phase) - 4 * Math.exp(-2 * a) * Math.sin(a * 5);
function cityWave(t, i, front) {
  const f = (t / 9.5 + i / 3 + 0.08) % 1, k = 0.77 + 0.73 * f;
  return { box: [1596 - 85 * k, 89.5 - 17.5 * k, 170 * k, 35 * k], alpha: (front ? 1 : 0.66) * Math.min(1, f / 0.17) * Math.pow(1 - f, 1.18) };
}

// src/rooms/exterior/windmill-motion.js
var windmillArtBox = Object.freeze([126, -4, 110, 144]);
var windmillWorldBox = Object.freeze([56, 1, 91, 119]);
var windmillAngle = (t) => t * 0.56 + 0.18 * Math.sin(t * 0.58);

// labs/world/exterior-atlas.js
var TAU2 = Math.PI * 2;
function streak(g, color, width, ...p) {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
function star(g, x, y, r, color) {
  g.save();
  g.translate(x, y);
  g.fillStyle = color;
  g.beginPath();
  for (let j = 0; j < 8; j++) {
    const d = j % 2 ? r * 0.23 : r;
    g.lineTo(d * Math.cos(j * Math.PI / 4), d * Math.sin(j * Math.PI / 4) * 1.38);
  }
  g.fill();
  g.restore();
}
function paintCitadelAtlas(g, atlas, tiles, t, age = 100) {
  const [x, y] = cityArtBox;
  g.save();
  g.translate(-x, -y + islandDrift(t, age, 2));
  const waves = (front) => {
    for (let i = 2; i >= 0; i--) {
      const { box, alpha } = cityWave(t, i, front);
      g.globalAlpha = alpha;
      g.drawImage(atlas, ...tiles[front ? "rim-front" : "rim-back"], ...box);
    }
    g.globalAlpha = 1;
  };
  waves(false);
  g.drawImage(atlas, ...tiles.cityBody, ...cityBodyBox);
  const wx = 1539, wy = 98, w = 9, h = 30;
  g.drawImage(atlas, ...tiles.cityWater, wx, wy, w, h);
  for (let i = 0; i < 10; i++) {
    const f = (i * 0.618 + t * (0.39 + i % 3 * 0.07)) % 1, u = wx + w * (0.21 + 0.54 * (i * 7 % 11) / 10), v = wy + h * f, len = Math.min(4 + i % 6, h * 0.24) * (1 - f * 0.48);
    g.globalAlpha = Math.min(1, f * 15) * Math.pow(1 - f, 1.55) * 0.64;
    streak(g, i % 3 ? "#99e0ff" : "#cdfbff", i % 2 ? 0.68 : 1.1, u, v, u + 0.35 * f, v + len);
  }
  g.globalAlpha = 1;
  star(g, 1603, 35, 2 + Math.sin(t * 1.9), "#a5fbff");
  g.drawImage(atlas, ...tiles.cityHalo, ...cityHaloBox);
  waves(true);
  g.restore();
}
function paintWindmillAtlas(g, atlas, tiles, t) {
  const [x, y] = windmillArtBox;
  g.save();
  g.translate(-x, -y);
  g.drawImage(atlas, ...tiles.windMast, 173, 49, 15, 75);
  g.save();
  g.translate(181, 51);
  g.rotate(windmillAngle(t));
  g.translate(-181, -51);
  g.drawImage(atlas, ...tiles.windBlades, 141, 4, 86, 81);
  g.restore();
  g.drawImage(atlas, ...tiles.windHub, 175, 45, 12, 12);
  g.restore();
}
function windmillMotionBounds(a, b, box) {
  let l = Infinity, t = Infinity, r = -Infinity, bot = -Infinity;
  for (const time of [a, b]) {
    const angle2 = windmillAngle(time), c = Math.cos(angle2), s = Math.sin(angle2);
    for (const [x2, y2] of [[141, 4], [227, 4], [141, 85], [227, 85]]) {
      const px = 181 + (x2 - 181) * c - (y2 - 51) * s, py = 51 + (x2 - 181) * s + (y2 - 51) * c;
      l = Math.min(l, px);
      t = Math.min(t, py);
      r = Math.max(r, px);
      bot = Math.max(bot, py);
    }
  }
  const [x, y, w, h] = windmillArtBox;
  l = Math.max(x, l - 3);
  t = Math.max(y, t - 3);
  r = Math.min(x + w, r + 3);
  bot = Math.min(y + h, bot + 3);
  return [box[0] + (l - x) * box[2] / w, box[1] + (t - y) * box[3] / h, (r - l) * box[2] / w, (bot - t) * box[3] / h];
}

// labs/world/telescope-atlas.js
var scopeArt = [772, 216, 148, 178];
var scopeTube = [797, 245, 101, 63];
var scopeFocus = (age) => Math.sin(Math.PI * Math.max(0, Math.min(1, age / 3.3)));
var scopeAngle = (t, age) => -0.34 * scopeFocus(age) ** 2 + 4e-3 * Math.sin(t * 0.53);
function star2(g, x, y, r, c) {
  g.save();
  g.translate(x, y);
  g.fillStyle = c;
  g.beginPath();
  for (let j = 0; j < 8; j++) {
    const d = j % 2 ? r * 0.23 : r;
    g.lineTo(d * Math.cos(j * Math.PI / 4), d * Math.sin(j * Math.PI / 4) * 1.38);
  }
  g.fill();
  g.restore();
}
function paintScopeAtlas(g, image, tiles, t, age = 100) {
  g.save();
  g.translate(-scopeArt[0], -scopeArt[1]);
  g.drawImage(image, ...tiles.body, ...scopeArt);
  const f = scopeFocus(age);
  g.save();
  g.translate(845, 293);
  g.rotate(scopeAngle(t, age));
  g.translate(-845, -293);
  g.drawImage(image, ...tiles.tube, ...scopeTube);
  paintRadialHalo(g, 884, 259, 12, "#b2ddff", 0.15 + 0.13 * f);
  star2(g, 885, 257, 0.7 + 2.9 * f, "#e7f7ff");
  g.restore();
  g.restore();
}
function scopeMotionBounds(a, b, box) {
  let l = Infinity, t = Infinity, r = -Infinity, bot = -Infinity;
  for (const [time, age] of [a, b]) {
    const angle2 = scopeAngle(time, age), c = Math.cos(angle2), s = Math.sin(angle2);
    for (const [x, y] of [[797, 245], [898, 245], [797, 308], [898, 308]]) {
      const px = 845 + (x - 845) * c - (y - 293) * s, py = 293 + (x - 845) * s + (y - 293) * c;
      l = Math.min(l, px);
      t = Math.min(t, py);
      r = Math.max(r, px);
      bot = Math.max(bot, py);
    }
  }
  l = Math.max(scopeArt[0], l - 4);
  t = Math.max(scopeArt[1], t - 4);
  r = Math.min(scopeArt[0] + 148, r + 4);
  bot = Math.min(scopeArt[1] + 178, bot + 4);
  return [box[0] + (l - scopeArt[0]) * box[2] / 148, box[1] + (t - scopeArt[1]) * box[3] / 178, (r - l) * box[2] / 148, (bot - t) * box[3] / 178];
}

// src/rooms/observatory/orrery-motion.js
var { sin: sin2, cos: cos2, PI: PI2 } = Math;
var tau = 2 * PI2;
var S = 0.805;
var orbitSpecs = [{ tilt: -0.235, r: 111, b: 35, radius: 16.6, phase: 5.52, speed: 1, color: "#bd79ff", sourceX: 992, sourceY: 152 }, { tilt: 0.105, r: 117, b: 42, radius: 14.6, phase: 0.86, speed: 1.45, color: "#ff901f", sourceX: 993, sourceY: 214 }];
function orreryPose(t, sweep) {
  return {
    t,
    sweep,
    planets: orbitSpecs.map((spec) => {
      const angle2 = spec.phase + t * 0.085 * spec.speed + sweep, x = spec.r * cos2(angle2), y = spec.b * sin2(angle2);
      return { angle: angle2, front: sin2(angle2) >= 0, x: 113 + S * (cos2(spec.tilt) * x - sin2(spec.tilt) * y), y: S * (174 + sin2(spec.tilt) * x + cos2(spec.tilt) * y) };
    }),
    gleamAlpha: 0.28 + 0.025 * sin2(t),
    stars: Array.from({ length: 11 }, (_, i) => ({ x: 113 + S * 108 * cos2(i * 5.9 + t * 0.08), y: S * (174 + 48 * sin2(i * 2.2 + t * 0.09)), radius: 1.15 + 0.65 * sin2(t + i) }))
  };
}

// labs/world/orrery-atlas.js
var W = 226;
var H = 229;
var TAU3 = Math.PI * 2;
var S2 = 0.805;
function createOrreryController() {
  let turns = [], frame = null, last = -1, serial = 0;
  return {
    activate(t, still = false) {
      if (still) return false;
      turns.push(t);
      serial++;
      return true;
    },
    update(t, still = false) {
      turns = still ? [] : turns.filter((at) => t - at < 3.15);
      const time = still ? 0 : turns.length ? t : Math.floor(t * 30) / 30;
      const sweep = still ? 0 : turns.reduce((sum, at) => {
        const p = Math.max(0, Math.min(1, (t - at) / 3.15));
        return sum + TAU3 * p * p * (3 - 2 * p);
      }, 0);
      const changed = !frame || time !== last || frame.sweep !== sweep;
      if (changed) {
        frame = orreryPose(time, sweep);
        last = time;
      }
      return { frame, changed, active: turns.length > 0, serial };
    }
  };
}
function orreryDrawPlan(parts, frame) {
  const draws = [];
  for (const p of parts) {
    let rect2;
    if (p.id.startsWith("planet-")) {
      const [, i, side] = p.id.split("-"), planet = frame.planets[+i];
      if (planet.front !== (side === "front")) continue;
      const size = 64 * S2;
      rect2 = [planet.x - size / 2, planet.y - size / 2, size, size];
    } else if (p.id.startsWith("spark-")) {
      const q = frame.stars[Number(p.id.slice(6))], size = 12 * S2 * q.radius / 2;
      rect2 = [q.x - size / 2, q.y - size / 2, size, size];
    } else {
      const q = p.quad;
      rect2 = [q[0] * W, q[1] * H, (q[2] - q[0]) * W, (q[5] - q[1]) * H];
    }
    draws.push({ cell: p.cell, rect: rect2, alpha: p.alpha ? frame.gleamAlpha : 1 });
  }
  return draws;
}
var plans = /* @__PURE__ */ new WeakMap();
function paintOrreryAtlas(ctx2, image, parts, frame) {
  let plan = plans.get(frame);
  if (!plan) {
    plan = orreryDrawPlan(parts, frame);
    plans.set(frame, plan);
  }
  for (const d of plan) {
    ctx2.globalAlpha = d.alpha;
    ctx2.drawImage(image, ...d.cell, ...d.rect);
  }
  ctx2.globalAlpha = 1;
  return plan.length;
}
function orreryPlanetHit(frame, x, y) {
  return frame.planets.some((p, i) => Math.hypot(p.x - x, p.y - y) < (i === 0 ? 16.6 : 14.6) * S2 + 2);
}
function orreryMotionBounds(before, after, box) {
  if (!after) return null;
  let l = 76, t = 112, r = 150, b = 188;
  for (const f of [before, after].filter(Boolean)) {
    for (const p of f.planets) {
      l = Math.min(l, p.x - 32 * S2);
      t = Math.min(t, p.y - 32 * S2);
      r = Math.max(r, p.x + 32 * S2);
      b = Math.max(b, p.y + 32 * S2);
    }
    for (const p of f.stars) {
      const a = 6 * S2 * p.radius / 2;
      l = Math.min(l, p.x - a);
      t = Math.min(t, p.y - a);
      r = Math.max(r, p.x + a);
      b = Math.max(b, p.y + a);
    }
  }
  return [
    box[0] + Math.max(0, l - 3) * box[2] / 226,
    box[1] + Math.max(0, t - 3) * box[3] / 229,
    (Math.min(226, r + 3) - Math.max(0, l - 3)) * box[2] / 226,
    (Math.min(229, b + 3) - Math.max(0, t - 3)) * box[3] / 229
  ];
}

// labs/world/wall-clock.js
var tau2 = 2 * Math.PI;
function line(g, color, width, x, y, a, b) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(a, b);
  g.stroke();
}
function dot(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, tau2);
  g.fill();
}
function projection(g) {
  g.translate(17, 23);
  g.transform(0.68, -0.17, 0, 1, 0, 0);
}
function clockHands(now) {
  const sec = now.getSeconds() + now.getMilliseconds() / 1e3, min = now.getMinutes() + sec / 60, hr = now.getHours() + min / 60;
  return [hr / 12, min / 60, sec / 60];
}
function paintClockHands(g, now) {
  g.save();
  projection(g);
  g.lineCap = "round";
  const hands = [[9, 3.1, "#39192c"], [14, 2.2, "#321b34"], [16, 1.4, "#e02f26"]];
  for (const [i, f] of clockHands(now).entries()) {
    const [len, width, color] = hands[i];
    g.save();
    g.rotate(f * tau2);
    line(g, color, width, 0, 3, 0, -len);
    g.restore();
  }
  dot(g, 0, 0, 2.1, "#832833");
  g.restore();
}

// labs/world/stool-atlas.js
var clamp4 = (v) => Math.max(0, Math.min(1, v));
var smooth3 = (v) => v * v * (3 - 2 * v);
function stoolPressure(p, q) {
  const u = clamp4(p / 0.17), v = clamp4(q / 0.31), load = smooth3(u) * (1 - smooth3(v));
  const relax = p > 0 && p < 0.8 ? Math.sin(p * 16) * Math.exp(-p * 6) : 0;
  const unload = q > 0 && q < 0.48 ? Math.sin(q * 18) * Math.exp(-q * 6) : 0;
  return Math.round((1.65 * load + 0.94 * relax * (1 - v) - 0.68 * unload) * 24);
}
function stoolCell(n, cell = [62, 80]) {
  if (!Number.isInteger(n) || n < -18 || n > 60) throw new RangeError("Unbaked stool pressure");
  const i = n + 18, [w, h] = cell;
  return [i % 10 * w + 1, Math.floor(i / 10) * h + 1, w - 2, h - 2];
}
function createStoolPressure() {
  const seats2 = Array.from({ length: 3 }, () => ({ sat: Infinity, released: Infinity }));
  let active = null;
  return {
    start(i, t, still) {
      if (active !== null) seats2[active].released = t;
      active = still ? null : i;
      if (active !== null) seats2[i] = { sat: t, released: Infinity };
    },
    release(t) {
      if (active !== null) {
        seats2[active].released = t;
        active = null;
      }
    },
    read(t, still = false) {
      return seats2.map((s) => still ? 0 : stoolPressure(t - s.sat - 0.32, t - s.released));
    }
  };
}

// labs/world/tab-lifecycle.js
function waitUntilVisible(doc) {
  if (!doc.hidden) return Promise.resolve(false);
  return new Promise((resolve) => {
    const check = () => {
      if (doc.hidden) return;
      doc.removeEventListener("visibilitychange", check);
      resolve(true);
    };
    doc.addEventListener("visibilitychange", check);
    check();
  });
}

// labs/world/painter-slots.js
var bands = ["base", "pond", "house", "sofa", "table", "rails"];
var effectsFor = (map2) => /* @__PURE__ */ new Set(["water-crest", "cat-dreams", ...map2.cat ? ["cat"] : [], ...map2.media ? ["mountain-screen"] : [], ...map2.mugs ? ["coffee-table"] : [], ...map2.printer ? ["printer"] : [], ...map2.loungeSeats ? ["beanbag"] : [], ...map2.stools ? map2.stools.map((s) => "stool-" + s.i) : [], ...map2.kitchenActors ? kitchenActorIds : [], ...map2.exterior ? ["sky-city", "windmill"] : [], ...map2.telescope ? ["brass-scope"] : [], ...map2.orrery ? ["orrery"] : [], ...map2.clock ? ["wall-clock"] : [], ...map2.desk ? ["desk-chair-model"] : [], ...map2.shelves ? ["observatory-library", "library-east"] : [], ...map2.journal ? ["open-journal"] : [], ...map2.mailbox ? ["mailbox", "mail-door", "mail-flag", "mail-letter"] : [], ...map2.pond ? ["pond-surface", "pond-flight"] : [], ...map2.animals ? ["frog", "frog-flight", "frog-splash", "turtle"] : []]);
function painterSlots(map2) {
  if (map2.animals && !map2.pond) throw new Error("Animals require pond");
  if (map2.pond && !map2.painterBands) throw new Error("Pond requires exclusive painter slots");
  if (!map2.painterBands) return Object.fromEntries(bands.map((name) => [name, [{ plate: name }]]));
  const names = new Set(map2.layers.map((l) => l[0]).filter((n) => n !== "player"));
  const unseen = effectsFor(map2);
  if (Object.keys(map2.painterBands).length !== bands.length) throw new Error("Incomplete painter bands");
  for (const band of bands) {
    const slots = map2.painterBands[band];
    if (!Array.isArray(slots)) throw new Error("Missing painter band " + band);
    for (const slot of slots) {
      if (Object.keys(slot).length !== 1) throw new Error("Ambiguous painter slot");
      if ("plate" in slot) {
        if (!names.delete(slot.plate)) throw new Error("Duplicate or missing plate " + slot.plate);
      } else if ("effect" in slot) {
        if (!unseen.delete(slot.effect)) throw new Error("Unknown or duplicate effect " + slot.effect);
        const box = map2.boxes[slot.effect];
        if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0)
          throw new Error("Invalid effect bounds " + slot.effect);
      } else throw new Error("Unknown painter slot");
    }
  }
  if (names.size || unseen.size) throw new Error("Incomplete painter manifest");
  return map2.painterBands;
}
function printerAuthoredDamage(map2) {
  const [x, y, w, h] = map2.boxes.printer;
  const toWorld = ([l, t, r, b]) => [x + (l - 340) * w / 106, y + (t - 69) * h / 148, (r - l) * w / 106, (b - t) * h / 148];
  return [[351.55, 110, 405.45, 149], [358, 115, 407, 153]].map(toWorld).concat(map2.printerDamage.slice(1));
}
function migratedEffectBounds(map2, { changedPrinter: changedPrinter2 = false } = {}) {
  return map2.painterBands ? [...effectsFor(map2)].filter((id) => !["sky-city", "windmill", "brass-scope"].includes(id) && !id.startsWith("stool-") && !kitchenActorIds.includes(id) && id !== "wall-clock" && id !== "orrery" && !["pond-flight", "frog", "frog-flight", "frog-splash", "turtle", "printer", "beanbag", "coffee-table", "open-journal", "desk-chair-model", "observatory-library", "library-east", "mailbox", "mail-door", "mail-flag", "mail-letter"].includes(id)).map((id) => map2.boxes[id]).concat(map2.printer ? changedPrinter2 ? printerAuthoredDamage(map2) : map2.printerDamage : []) : [];
}
function paintInBox(ctx2, box, width, height, paint) {
  const [x, y, w, h] = box;
  ctx2.save();
  ctx2.beginPath();
  ctx2.rect(x, y, w, h);
  ctx2.clip();
  ctx2.translate(x, y);
  ctx2.scale(w / width, h / height);
  try {
    paint(ctx2);
  } finally {
    ctx2.restore();
  }
}

// src/rooms/pond/waterfall-sheet.js
var waterfallLip = (x) => 689 + 0.366 * (x - 54);

// src/app/asset-url.js
var assetRoot = new URL("../../assets/", import.meta.url);
var hashes = globalThis.realmAssetVersions || {};
function assetUrl(name, fallbackVersion = null) {
  const relative = name.replace(/^assets\//, "");
  const url = new URL(relative, assetRoot);
  const revision = hashes[url.pathname.slice(assetRoot.pathname.length)] || fallbackVersion;
  if (revision) url.searchParams.set("v", revision);
  return url.href;
}

// src/rooms/pond/waterfall-ribbon-assets.js
var preparedTiles = Object.freeze([
  { name: "layered/prepared-waterfall/waterfall-veil.png", width: 225, height: 186, veil: true },
  { name: "layered/prepared-waterfall/waterfall-streaks.png", width: 225, height: 142, veil: false }
]);

// src/rooms/pond/waterfall-visual.js
function paintWaterfallCrest(g, t, strokePath = (color, width, ...points) => {
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}) {
  const { sin: sin6, cos: cos5, PI: PI6 } = Math;
  g.save();
  g.translate(-44, -670);
  g.lineCap = "round";
  g.lineJoin = "round";
  for (let i = 0; i < 20; i++) {
    let roll = function(p) {
      const v = Math.min(1, Math.max(0, p)), bend = Math.max(0, 1 - v / 0.62);
      return [x + 18 * bend * bend + sin6(i + v * 2.4) * 0.72, edge - 13 + 14 * v + 31 * v * v];
    };
    const x = 58 + i * 10.6 + 2.3 * sin6(i * 2.4), edge = waterfallLip(x);
    const f = (t * 0.62 * (0.43 + 0.046 * cos5(i * 0.9)) + i * 0.618034) % 1;
    const stroke = 0.075 + i % 4 * 0.013;
    if (f > 0.98) continue;
    const a = roll(f), m = roll(f + stroke * 0.52), b = roll(f + stroke);
    const opacity = Math.sin(PI6 * f) ** 0.8 * (i % 3 ? 0.35 : 0.53);
    g.globalAlpha = opacity * 0.34;
    strokePath("#82dfff", 2.8, ...a, ...m, ...b);
    g.globalAlpha = opacity;
    strokePath(i % 3 ? "#a9eaf1" : "#e5fdff", 0.65 + i % 3 * 0.25, ...a, ...m, ...b);
  }
  g.restore();
}

// labs/world/wii-motion.js
var wiiTiming = Object.freeze({ approach: 0.6, insert: 1.06, boot: 0.88, seat: 1.64, ready: 2.26, compress: 1.88, shot: 4.4 });
var discDock = Object.freeze([268, 480]);
var clamp5 = (x) => Math.max(0, Math.min(1, x));
var ease = (x) => {
  x = clamp5(x);
  return x * x * (3 - 2 * x);
};
var mix = (a, b, t) => a + (b - a) * t;
var angle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
function wiiPose(from, to, facing, seatFacing, elapsed) {
  const t = wiiTiming, dock = discDock, face = Math.atan2(462 - dock[1], 259 - dock[0]);
  if (elapsed < t.approach) {
    const p = clamp5(elapsed / t.approach), q = ease(p);
    return { phase: "approach", point: [mix(from[0], dock[0], q), mix(from[1], dock[1], q) - 5 * Math.sin(Math.PI * p)], heading: angle(facing, face, q), slide: 0, show: 1, pulse: 0, pressure: 0, seated: false };
  }
  if (elapsed < t.insert) {
    const p = clamp5((elapsed - t.approach) / (t.insert - t.approach)), slide = ease(p / 0.61);
    return { phase: "insert", point: [...dock], heading: face, slide, show: 1 - Math.max(0, (slide - 0.52) / 0.48), pulse: p > 0.56 ? Math.sin(Math.PI * (p - 0.56) / 0.44) : 0, pressure: 0, seated: false };
  }
  if (elapsed < t.seat) {
    const p = clamp5((elapsed - t.insert) / (t.seat - t.insert)), q = ease(p);
    return { phase: "return", point: [mix(dock[0], to[0], q), mix(dock[1], to[1], q) - 10 * Math.sin(Math.PI * p) + 1.15 * Math.sin(2 * Math.PI * p)], heading: angle(face, seatFacing, q), slide: 1, show: 0, pulse: 0, pressure: 0, seated: false };
  }
  return { phase: elapsed < t.ready ? "boot" : "bowling", point: to.slice(), heading: seatFacing, show: 0, slide: 1, pulse: 0, pressure: 0.73 + 0.27 * clamp5((elapsed - t.seat) / (t.compress - t.seat)), seated: true };
}
function remoteSwing(elapsed, still) {
  if (still || elapsed < 0) return 0;
  const p = elapsed % wiiTiming.shot / wiiTiming.shot;
  const frames = [[0, 0], [0.05, 0], [0.13, -29], [0.23, 37], [0.31, 11], [0.42, 0], [1, 0]];
  for (let i = 1; i < frames.length; i++) {
    const [x, a] = frames[i - 1], [y, b] = frames[i];
    if (p <= y) return mix(a, b, ease((p - x) / (y - x))) * Math.PI / 180;
  }
  return 0;
}

// labs/world/wii-props.js
var paths = /* @__PURE__ */ new Map();
function path(g, d, fill, stroke, width = 1) {
  let a = paths.get(d);
  if (!a) {
    a = new Path2D(d);
    paths.set(d, a);
  }
  if (fill) {
    g.fillStyle = fill;
    g.fill(a);
  }
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke(a);
  }
}
function oval(g, x, y, rx, ry, fill, stroke, width = 1) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke();
  }
}
function paintWiiProps(g, pose, t, still) {
  if (!pose?.wii) return;
  const a = pose.wii;
  g.save();
  g.translate(pose.point[0] - 15, pose.point[1] - 32);
  g.lineCap = "round";
  g.lineJoin = "round";
  if (a.phase === "approach" || a.phase === "insert") {
    const x = a.slide * 6, y = 17 - a.slide * 3;
    g.beginPath();
    g.moveTo(9, 24);
    g.quadraticCurveTo(3, 25, x + 4, y + 1);
    g.strokeStyle = "#201728";
    g.lineWidth = 2.1;
    g.stroke();
    g.save();
    g.translate(x, y);
    path(g, "M3-.7Q4-2 5-1L6.3.7Q6.8 1.9 5.6 2.2L3.2 2.1Q2.2 1.3 3-.7Z", "#fff9e9", "#33263f", 0.85);
    g.rotate(-16 * Math.PI / 180);
    g.globalAlpha = a.show;
    oval(g, 0, 0, 5.5, 2.65, "#d9dcf8", "#625175", 0.75);
    path(g, "M-3.8.9Q-1.7-1.5 1.8-1.9M1.4 1.7L4.1.8", null, "#f6fffa", 0.75);
    oval(g, 0, 0, 1.13, 0.58, "#8f82ac");
    g.restore();
    if (a.pulse > 0) {
      g.save();
      g.translate(6, 14);
      g.globalAlpha = a.pulse * 0.28;
      oval(g, 0, 0, 6.3, 2.4, "#77cfff");
      g.globalAlpha = a.pulse;
      path(g, "M-3.2 0L3.2-1.2", null, "#a9ebff", 1.45);
      g.restore();
    }
  } else if (pose.seated) {
    g.translate(8, 24);
    g.rotate(remoteSwing(t - a.start - wiiTiming.ready, still));
    g.translate(-8, -24);
    path(g, "M8 24Q2 25-2 19", null, "#1b1724", 2.1);
    g.translate(-4, 16);
    g.rotate(-36 * Math.PI / 180);
    path(g, "M-2 9Q-8 12-5 15", null, "#b5b3c8", 0.75);
    path(g, "M-1.3-8.5H1.3Q3.3-8.5 3.3-6.5V7.5Q3.3 9.5 1.3 9.5H-1.3Q-3.3 9.5-3.3 7.5V-6.5Q-3.3-8.5-1.3-8.5Z", "#fbfaff", "#423c5a", 1);
    path(g, "M-.1-6v3m-1.5-1.5h3", null, "#636080", 1);
    oval(g, 0, -1.4, 0.76, 0.76, "#8194ad");
    oval(g, 0, 4.8, 0.61, 0.61, "#7e7298");
    oval(g, -1.55, 7.1, 0.63, 0.63, "#20a5ff");
    path(g, "M-4.6 2Q-3.9 .9-2.9 1.3L-1.6 2.8Q-.4 3.7-1 4.8Q-1.6 6.1-3.6 6.2Q-5.8 6-5.6 3.9Z", "#fffbed", "#38253d", 1);
  }
  g.restore();
}

// src/rooms/mailbox/mailbox.js
function registerMailbox({
  registerSprite,
  registerNook,
  getContext,
  getTime,
  stage,
  motion,
  reduce,
  chestShape,
  contact,
  pivot,
  path: path2,
  oval: oval2,
  star: star3,
  gold
}) {
  const { cos: cos5, PI: PI6 } = Math;
  let g;
  const enter = (context) => {
    g = context;
  };
  const sprite = bindDrawRegistration(registerSprite, 3, getContext, enter);
  const nookPart = bindDrawRegistration(registerNook, 5, getContext, enter);
  let mailAt = -10;
  stage.addEventListener("open-mailbox", () => {
    if (motion.checked && !reduce.matches) mailAt = getTime();
  });
  const postBox = [687, 632, 99, 99], mailSource = [0, 0, 120, 120];
  function mailPiece(id, label, d, render2) {
    nookPart(id, label, postBox, mailSource, d, (t, a, paint) => {
      const age = t - mailAt, ease3 = (x) => 0.5 - 0.5 * cos5(PI6 * Math.max(0, Math.min(1, x)));
      render2(paint, ease3(age / 0.36) - ease3((age - 1.7) / 0.53), t, age);
    }, 855, 790);
  }
  mailPiece("mail-post", "Front terrace \u2022 timber post", "M50 50H65V104H50Z", (paint) => {
    contact(56, 108, 43, 10);
    paint();
  });
  mailPiece(
    "mail-garden",
    "Front terrace \u2022 rock garden",
    "M12 104L19 99 16 94 22 94 17 89 25 90 23 83 30 87 30 79 39 87 34 74 45 80 50 91 63 91 67 80 79 74 74 82 82 81 77 89 85 86 88 92 94 91 91 96 99 100 92 102 87 109 78 109 74 115 66 115 60 120 48 120 42 116 32 116 27 111 20 111Z",
    (paint) => paint()
  );
  mailPiece(
    "mailbox",
    "Front terrace \u2022 red letterbox",
    "M28 52V38Q28 27 39 24L61 16Q78 13 82 31V47L55 59Z",
    (paint, open) => {
      paint();
      if (open > 0) {
        g.globalAlpha = Math.min(1, open * 4);
        chestShape("M30 51V37C31 21 53 24 53 42V56Z", "#301429", "#ff9672");
      }
    }
  );
  mailPiece(
    "mail-door",
    "Mailbox \u2022 hinged door",
    "M28 52V38C29 20 54 19 55 42V59Z",
    (paint, open) => {
      g.translate(41, 55);
      g.transform(1, 0, 0.44 * open, 1 - 1.34 * open, 0, 0);
      g.translate(-41, -55);
      paint();
    }
  );
  sprite("mail-flag", "Mailbox \u2022 signal flag", postBox, (t) => {
    const p = Math.max(0, 1 - Math.abs(t - mailAt - 1.1) / 1.1);
    if (!p) return;
    g.scale(0.825, 0.825);
    g.globalAlpha = Math.min(1, p * 5);
    pivot(68, 21, -1.3 * (1 - p), () => {
      path2("#532737", 3, 68, 21, 68, 5);
      path2("#ffc781", 1, 68, 21, 68, 5);
      chestShape("M68 5L82 2 80 7 82 10 68 13Z", "#ef4338");
    });
  });
  sprite("mail-letter", "Mailbox \u2022 sealed letter", postBox, (t) => {
    const a = t - mailAt;
    if (a < 0.15 || a > 2) return;
    const lift = Math.min(1, (a - 0.15) / 0.6, (2 - a) / 0.5);
    g.translate(34 - 12 * lift, 36 - 24 * lift);
    g.rotate(0.16 - 0.33 * lift);
    g.scale(lift, lift);
    chestShape("M-11 -7H11V7H-11Z", "#fff1c2");
    chestShape("M-11 -7L0 2 11 -7Z", "#fff8d7", "#c2885b");
    oval2(0, 1, 2.3, 2.3, "#c43938");
    star3(14, -5, 2, gold);
  });
  return { isAnimating: (now) => now - mailAt < 2.4 };
}

// src/ui/mailbox-view.js
function renderMailbox(root, { world = false } = {}) {
  root.innerHTML = `<style>
 *{box-sizing:border-box}
 dialog{width:min(790px,95vw);max-width:95vw;max-height:94dvh;padding:0;border:2px solid #ffca82;border-radius:24px;background:#282440;color:#fff1d1;font:15px/1.4 system-ui,sans-serif;box-shadow:0 20px 90px #0e082fa6;overflow:auto;color-scheme:light}
 dialog::backdrop{background:${world ? "#110e29c4" : "#110e29a8;backdrop-filter:blur(5px)"}}
 header,footer,nav,.brand,.tools{display:flex;align-items:center;gap:10px}
 header{padding:16px 20px;border-bottom:1px solid #ffffff1a;justify-content:space-between}
 h1,h2,p{margin:0}h1{font: bold 25px Georgia,serif}
 button{border:none;font:inherit;font-weight:650;color:inherit;cursor:pointer;background:#ffffff10;border-radius:12px;padding:10px 14px}
 button:hover{filter:brightness(1.1);background-color:#ffffff23}
 button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #54bbcb;outline-offset:1px}
 #write{background:#ffca85;color:#40263a}#close{font:24px/1 system-ui;padding:7px 12px}
 .layout{display:grid;grid-template-columns:230px minmax(0,1fr);padding:18px;gap:16px}
 aside{min-width:0}nav{gap:3px;margin-bottom:12px}nav button{flex:1;font-size:14px;padding:8px}
 nav [aria-pressed=true]{background:#514669;color:#ffe09e}
 #list{display:grid;gap:8px;max-height:354px;overflow:auto;padding:3px}
 #list button{display:flex;text-align:left;min-width:0;align-items:center;gap:11px;padding:13px 9px;border:1px solid transparent}
 #list [aria-current=true]{border-color:#d7a05f;background:#483650}
 #list span,#list b,#list small{min-width:0;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 small{color:#d9c7d8;font-size:12px;font-weight:500;margin-top:4px}
 #list i{font:25px Georgia;color:#ffcf91}#list p{font-size:14px;color:#d9c7d8;padding:8px}
 article{position:relative;min-height:370px;display:flex;flex-direction:column;background:linear-gradient(120deg,#fff8dc,#f9e6ba);color:#472d38;padding:26px 30px 18px;border-radius:13px;box-shadow:inset 0 0 0 5px #fff3d4,inset 0 0 0 6px #cf975876,0 6px 0 #17142e}
 article h2{font: bold 24px/1.2 Georgia;margin:8px 65px 18px 0}
 .stamp{position:absolute;top:24px;right:22px;transform:rotate(8deg);background:#473460;border:3px dotted #fff1cd;box-shadow:0 0 0 1px #bd9155;padding:4px}
 #legacy-notice{font-size:12px;line-height:1.4;padding:8px 0;color:#815541}
 .eyebrow{font-size:11px;letter-spacing:1.7px;text-transform:uppercase;font-weight:800;color:#995333}
 .lines{font:18px/30px Georgia,serif;background:repeating-linear-gradient(transparent 0 29px,#86694133 29px 30px);white-space:pre-wrap;overflow-wrap:anywhere}
 footer{margin-top:auto;padding-top:20px;justify-content:space-between;font-size:12px;color:#815541}
 footer button{background:#e3c39066;color:#603843}footer button:hover{background:#e3c390}
 input,textarea{border:0;background:transparent;color:inherit;width:100%;padding:0;display:block}
 input{font:18px Georgia;border-bottom:1px solid #c8aa80;padding:6px 0;margin:0 0 12px}
 input[name=title]{font-weight:bold;font-size:22px}
 textarea{resize:vertical;min-height:180px}
 [hidden]{display:none!important}
 @media(max-width:650px){
 .layout{grid-template-columns:1fr;padding:12px;gap:10px}#list{display:flex;max-height:90px}#list button{flex:0 0 175px;padding:7px}nav{margin:0}header{padding:10px}h1{font-size:20px}.brand svg{display:none}article{padding:18px;min-height:310px}.lines{font-size:16px}.tools{gap:5px}#write{font-size:13px}
 }
 @media(prefers-reduced-motion:no-preference){dialog[open]{animation:appear .25s ease-out}@keyframes appear{from{opacity:0;transform:translateY(12px) scale(.97)}}}
 </style>
 <dialog aria-labelledby="title">
 <header><div class="brand"><svg width="34" height="30" viewBox="0 0 34 30" fill="#ffda91" stroke="#543045" stroke-width="1.5"><path d="M2 9L17 1 32 9V27H2Z"/><path fill="#fff4cd" d="M6 4H28V21H6Z"/><path d="M2 9L17 20 32 9V27H2Z"/><circle cx="17" cy="19" r="4" fill="#d85340"/></svg><h1 id="title">Mailbox</h1></div><div class="tools"><button id="write">\u270E Write a letter</button><button id="close" aria-label="Close mailbox">\xD7</button></div></header>
 <div class="layout"><aside><nav aria-label="Folders"><button id="inbox">Inbox</button><button id="drafts">Drafts</button></nav><div id="list"></div></aside>
 <article><div id="read"><div class="stamp"><svg width="42" height="46" viewBox="0 0 42 46"><circle cx="21" cy="22" r="11" fill="#f4ae7e"/><path fill="#e58778" d="M10 21Q21 23 31 17Q28 10 18 12Z"/><ellipse cx="21" cy="22" rx="20" ry="4" fill="none" stroke="#fff1ab" stroke-width="2" transform="rotate(-25 21 22)"/><path fill="#fffbc5" d="M7 3l1 4 4 1-4 1-1 4-1-4-4-1 4-1ZM35 33l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/></svg></div><div class="eyebrow">From the observatory</div><h2>Welcome aboard</h2><p class="lines">Dear explorer,

The kettle\u2019s on, the koi are awake, and the telescope is yours for the evening.

When you have a minute, try tipping the books on the shelf. A little magic puts them back in order.

Until next time,
The Observatory Keeper</p></div>
 <div id="compose" hidden><div class="eyebrow">Unsent letter</div><input name="to" aria-label="Recipient" placeholder="To\u2026" maxlength="120"><input name="title" aria-label="Subject" placeholder="Subject" maxlength="100"><textarea class="lines" aria-label="Letter" placeholder="Dear\u2026" maxlength="12000"></textarea></div>
 <p id="legacy-notice" role="status" hidden>Older mailbox data exist in this browser. This preview leaves them untouched. Open the original mailbox to access them.</p>
 <footer><span id="status" role="status"></span><button id="save" hidden>Save draft</button></footer>
 </article></div></dialog>`;
}

// src/ui/mailbox-drafts.js
var legacyDraftKey = "personalrealm.mail.drafts.v1";
var draftPrefix = "personalrealm.mail.drafts.v2.";
var migrationKey = draftPrefix + "migrated-v1";
var draftFields = ["to", "title", "body"];
var validId = (id) => typeof id === "string" && /^[a-zA-Z0-9-]+$/.test(id);
var fieldValue = (v) => typeof v === "string" ? v : "";
var draftValues = (d) => Object.fromEntries(draftFields.map((field) => [field, fieldValue(d?.[field])]));
var newDraftId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + "-" + Math.random().toString(36).slice(2);
var draftKey = (id, part) => draftPrefix + id + "." + part;
function createMailboxDraftStore(getStorage = () => globalThis.localStorage) {
  function tombstone(storage, id) {
    return storage.getItem(draftKey(id, "deleted")) !== null;
  }
  function clean(storage, id) {
    for (const field of [...draftFields, "meta"]) storage.removeItem(draftKey(id, field));
  }
  function read(storage, id) {
    if (!validId(id) || tombstone(storage, id)) return null;
    const rawMeta = storage.getItem(draftKey(id, "meta"));
    let meta;
    try {
      meta = JSON.parse(rawMeta || "null");
    } catch {
      return null;
    }
    if (!meta || typeof meta.created !== "number" || !Number.isFinite(meta.created)) return null;
    const values2 = Object.fromEntries(draftFields.map((field) => [field, fieldValue(storage.getItem(draftKey(id, field)))]));
    if (tombstone(storage, id)) return null;
    return { id, created: meta.created, ...values2 };
  }
  function list() {
    const storage = getStorage(), ids = /* @__PURE__ */ new Set(), result = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(draftPrefix) && key.endsWith(".meta")) {
        const id = key.slice(draftPrefix.length, -5);
        if (validId(id)) ids.add(id);
      }
    }
    for (const id of ids) {
      const d = read(storage, id);
      if (d) result.push(d);
    }
    return result.sort((a, b) => b.created - a.created || a.id.localeCompare(b.id));
  }
  function remove(storage, id) {
    storage.setItem(draftKey(id, "deleted"), "1");
    clean(storage, id);
  }
  function update(id, changes, { create = false, created = Date.now(), createOnly = false } = {}) {
    if (!validId(id)) throw new TypeError("Invalid draft identity");
    const storage = getStorage();
    if (tombstone(storage, id)) {
      clean(storage, id);
      return { kind: "deleted" };
    }
    const previous2 = read(storage, id);
    if (previous2 && createOnly) return { kind: "saved", draft: previous2 };
    if (!previous2 && !create) return { kind: "deleted" };
    if (!previous2) {
      if (storage.getItem(draftKey(id, "meta")) !== null) throw new Error("Invalid draft metadata");
      changes = draftValues(changes);
      if (!Object.values(changes).some((value) => value.trim())) {
        for (const field of draftFields) {
          if (storage.getItem(draftKey(id, "meta")) !== null) break;
          storage.removeItem(draftKey(id, field));
        }
        const published = read(storage, id);
        return published ? { kind: "saved", draft: published } : { kind: "empty" };
      }
    }
    for (const field of draftFields) {
      if (!Object.hasOwn(changes, field)) continue;
      if (tombstone(storage, id)) {
        clean(storage, id);
        return { kind: "deleted" };
      }
      if (createOnly && read(storage, id)) return { kind: "saved", draft: read(storage, id) };
      const text = fieldValue(changes[field]);
      if (text) storage.setItem(draftKey(id, field), text);
      else storage.removeItem(draftKey(id, field));
    }
    if (tombstone(storage, id)) {
      clean(storage, id);
      return { kind: "deleted" };
    }
    if (!previous2 && !read(storage, id)) storage.setItem(draftKey(id, "meta"), JSON.stringify({ created }));
    if (tombstone(storage, id)) {
      clean(storage, id);
      return { kind: "deleted" };
    }
    const merged = read(storage, id);
    if (!merged) return { kind: "deleted" };
    if (!draftFields.some((field) => merged[field].trim())) {
      remove(storage, id);
      return { kind: "empty" };
    }
    return { kind: "saved", draft: merged };
  }
  function migrateLegacy() {
    const storage = getStorage();
    if (storage.getItem(migrationKey) !== null) return;
    const raw = storage.getItem(legacyDraftKey);
    if (raw === null) {
      storage.setItem(migrationKey, "1");
      return;
    }
    let legacy;
    try {
      legacy = JSON.parse(raw);
    } catch {
      return;
    }
    if (!Array.isArray(legacy)) return;
    const malformed = legacy.filter((d) => !d || typeof d.title !== "string");
    for (let i = 0; i < legacy.length; i++) {
      const d = legacy[i], id = "legacy-" + i;
      if (!d || typeof d.title !== "string" || read(storage, id) || tombstone(storage, id)) continue;
      const values2 = draftValues(d);
      if (draftFields.some((field) => values2[field].trim())) update(id, values2, { create: true, created: -i, createOnly: true });
    }
    if (malformed.length) storage.setItem(legacyDraftKey, JSON.stringify(malformed));
    else storage.removeItem(legacyDraftKey);
    storage.setItem(migrationKey, "1");
  }
  return {
    list,
    read: (id) => read(getStorage(), id),
    update,
    migrateLegacy,
    isDeleted: (id) => validId(id) && tombstone(getStorage(), id),
    legacyPresent() {
      const raw = getStorage().getItem(legacyDraftKey);
      if (raw === null) return false;
      try {
        const data = JSON.parse(raw);
        return !Array.isArray(data) || data.length > 0;
      } catch {
        return true;
      }
    }
  };
}

// src/ui/mailbox.js
function initializeMailbox({ stage = document.getElementById("layered-stage"), world = false, onOpen = () => {
}, onClose = () => {
} } = {}) {
  if (!stage || !world && !document.documentElement.classList.contains("layered-home")) return;
  const host = document.createElement("div");
  document.body.append(host);
  const root = host.attachShadow({ mode: "open" });
  renderMailbox(root, { world });
  const $ = (s) => root.querySelector(s), dialog = $("dialog"), list = $("#list"), status = $("#status");
  const fields = Array.from(root.querySelectorAll("input,textarea")), store = createMailboxDraftStore();
  const memory = /* @__PURE__ */ new Map();
  let drafts = [], active = null, folder = "inbox";
  function refresh() {
    try {
      $("#legacy-notice").hidden = !store.legacyPresent();
      const stored = store.list();
      for (const [id, d] of memory) {
        if (store.isDeleted(id) || d.persisted && !store.read(id)) memory.delete(id);
      }
      drafts = stored.filter((d) => !memory.has(d.id));
    } catch {
      return false;
    }
    drafts = [...memory.values(), ...drafts].sort((a, b) => b.created - a.created || a.id.localeCompare(b.id));
    return true;
  }
  function renderList() {
    $("#inbox").setAttribute("aria-pressed", String(folder === "inbox"));
    $("#drafts").setAttribute("aria-pressed", String(folder === "drafts"));
    list.replaceChildren();
    const letters = folder === "inbox" ? [{ title: "Welcome aboard", to: "Observatory Keeper" }] : drafts;
    for (const d of letters) {
      const b = document.createElement("button");
      b.innerHTML = '<i aria-hidden="true">\u2709</i><span><b></b><small></small></span>';
      b.querySelector("b").textContent = d.title || "Untitled letter";
      b.querySelector("small").textContent = folder === "inbox" ? d.to : "To " + (d.to || "\u2026");
      b.setAttribute("aria-current", String(folder === "inbox" || active?.id === d.id));
      b.onclick = () => show(folder === "inbox" ? null : d);
      list.append(b);
    }
    if (!letters.length) {
      const p = document.createElement("p");
      p.textContent = "No saved drafts yet.";
      list.append(p);
    }
  }
  function currentFields() {
    return Object.fromEntries(draftFields.map((name, i) => [name, fields[i].value]));
  }
  function display(values2) {
    fields.forEach((f, i) => {
      const value = values2[draftFields[i]];
      if (f.value !== value) f.value = value;
    });
  }
  function setEditing(enabled) {
    fields.forEach((f) => f.disabled = !enabled);
    $("#save").disabled = !enabled;
  }
  function forgetDeleted() {
    const { id, created } = active, blank = draftValues();
    memory.delete(id);
    drafts = drafts.filter((d) => d.id !== id);
    active = { id, created, ...blank, base: blank, persisted: true, deleted: true };
    display(blank);
    setEditing(false);
    status.textContent = "This draft was removed in another tab. Write a new letter to continue.";
  }
  function fresh() {
    return { id: newDraftId(), created: Date.now(), ...draftValues(), base: draftValues(), persisted: false };
  }
  function show(d) {
    active = d ? { ...d, ...draftValues(d), base: d.base || draftValues(d), persisted: d.persisted ?? true } : null;
    folder = d ? "drafts" : "inbox";
    $("#read").hidden = !!d;
    $("#compose").hidden = $("#save").hidden = !d;
    if (active) {
      try {
        if (store.isDeleted(active.id) || active.persisted && !store.read(active.id)) {
          forgetDeleted();
          renderList();
          return;
        }
      } catch {
      }
    }
    display(active?.deleted ? draftValues() : active || draftValues());
    setEditing(!!active && !active.deleted);
    status.textContent = active?.deleted ? "This draft was removed in another tab. Write a new letter to continue." : d ? "Drafts stay in this browser. Sending is not available yet." : "\u2726   Observatory Post";
    renderList();
  }
  function save() {
    if (!active) return;
    if (active.deleted) {
      display(draftValues());
      return;
    }
    const values2 = currentFields(), changes = Object.fromEntries(draftFields.filter((field) => values2[field] !== active.base[field]).map((field) => [field, values2[field]]));
    Object.assign(active, values2);
    try {
      const result = store.update(active.id, changes, { create: !active.persisted, created: active.created });
      memory.delete(active.id);
      if (result.kind === "deleted") {
        forgetDeleted();
      } else if (result.kind === "empty") {
        if (active.persisted || store.isDeleted(active.id)) active = { ...fresh(), ...values2 };
        status.textContent = "Empty draft \xB7 Unsent";
      } else {
        active = { ...result.draft, base: draftValues(result.draft), persisted: true };
        display(active);
        status.textContent = "Saved in this browser \xB7 Unsent";
      }
      refresh();
    } catch {
      memory.set(active.id, { ...active });
      drafts = [...memory.values(), ...drafts.filter((d) => !memory.has(d.id))];
      status.textContent = "Storage unavailable. This draft is only in memory.";
    }
    renderList();
  }
  function sync() {
    if (!refresh()) return;
    if (active && !active.deleted) {
      try {
        const remote = store.read(active.id);
        if (store.isDeleted(active.id) || active.persisted && !remote) {
          forgetDeleted();
        } else if (remote) {
          active.persisted = true;
          const local = currentFields();
          for (const field of draftFields) {
            if (local[field] === active.base[field]) {
              local[field] = remote[field];
              active.base[field] = remote[field];
            }
          }
          Object.assign(active, local);
          display(local);
          if (memory.has(active.id)) memory.set(active.id, { ...active });
        }
      } catch {
      }
    }
    renderList();
  }
  function write() {
    show(fresh());
    fields[0].focus();
  }
  window.addEventListener("storage", (e) => {
    const relevant = e.key === null || e.key === legacyDraftKey || e.key?.startsWith(draftPrefix);
    const cleared = e.key === null || e.key?.startsWith(draftPrefix) && e.key.endsWith(".deleted");
    if (relevant && (dialog.open || cleared && (active || memory.size))) sync();
  });
  $("#compose").addEventListener("input", save);
  $("#save").onclick = save;
  $("#write").onclick = () => {
    refresh();
    write();
  };
  $("#inbox").onclick = () => show(null);
  $("#drafts").onclick = () => {
    refresh();
    drafts.length ? show(drafts[0]) : write();
  };
  $("#close").onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    }
  });
  stage.addEventListener("open-mailbox", () => {
    if (dialog.open) return;
    try {
      $("#legacy-notice").hidden = !store.legacyPresent();
    } catch {
    }
    show(null);
    dialog.showModal();
    onOpen();
  });
  dialog.addEventListener("close", onClose);
  return { isOpen: () => dialog.open, close: () => {
    if (dialog.open) dialog.close();
  } };
}

// labs/world/paint-helpers.js
function worldPaintHelpers(g) {
  return {
    oval(x, y, w, h, fill, stroke = null, l = 1) {
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
      if (fill) {
        g.fillStyle = fill;
        g.fill();
      }
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = l;
        g.stroke();
      }
    },
    path(color, width, ...p) {
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.strokeStyle = color;
      g.lineWidth = width;
      g.stroke();
    },
    ramp(x, y, u, v, ...colors) {
      const a = g.createLinearGradient(x, y, u, v);
      colors.forEach((c, i) => a.addColorStop(i / (colors.length - 1), c));
      return a;
    }
  };
}

// labs/world/sprite-hit.js
function spriteHit(mask, size, box, point, unit2) {
  const [cw, ch] = size, [l, t, w, h] = box, [x, y] = point;
  const fx = (x - l) * cw / w, fy = (y - t) * ch / h;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  const inside3 = (a, b) => a >= 0 && a < cw && b >= 0 && b < ch && mask[b * cw + a];
  if (inside3(ix, iy)) return true;
  const rx = Math.min(2, cw / (w * unit2)), ry = Math.min(2, ch / (h * unit2));
  for (let b = Math.max(0, Math.floor(fy - ry)); b < Math.min(ch, Math.ceil(fy + ry)); b++)
    for (let a = Math.max(0, Math.floor(fx - rx)); a < Math.min(cw, Math.ceil(fx + rx)); a++) {
      if (!inside3(a, b)) continue;
      const dx = Math.max(a - fx, 0, fx - a - 1) / rx, dy = Math.max(b - fy, 0, fy - b - 1) / ry;
      if (dx * dx + dy * dy <= 1) return true;
    }
  return false;
}

// labs/world/mailbox.js
function createWorldMailbox(g, map2, sprites2, masks, reduce, { clock: clock2, open, onOpenRequest = () => {
}, fixed: fixed2 = false }) {
  const stage = new EventTarget(), painters = /* @__PURE__ */ new Map(), shapes = /* @__PURE__ */ new Map();
  let started = -Infinity, modal = null, button = null;
  const noop3 = () => {
  };
  const begin = (timestamp, mode2) => {
    if (fixed2 || modal?.isOpen()) return;
    onOpenRequest("mailbox", Number.isFinite(timestamp) ? timestamp : null, mode2);
    started = clock2();
    stage.dispatchEvent(new Event("open-mailbox"));
  };
  const { isAnimating } = registerMailbox({
    registerSprite(id, label, box, draw) {
      painters.set(id, { draw, source: false });
    },
    registerNook(id, label, box, source, path2, draw) {
      if (id === "mailbox" || id === "mail-door") painters.set(id, { draw, source: true });
    },
    getContext: () => g,
    getTime: clock2,
    stage,
    motion: { checked: true },
    reduce,
    chestShape(d, fill, stroke = "#361d30") {
      let shape = shapes.get(d);
      if (!shape) {
        shape = new Path2D(d);
        shapes.set(d, shape);
      }
      g.fillStyle = fill;
      g.fill(shape);
      g.strokeStyle = stroke;
      g.lineWidth = 1.15;
      g.stroke(shape);
    },
    contact: noop3,
    pivot(x, y, a, draw) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.translate(-x, -y);
      draw();
      g.restore();
    },
    star(x, y, r, c) {
      g.save();
      g.translate(x, y);
      g.fillStyle = c;
      g.beginPath();
      for (let j = 0; j < 8; j++) {
        const d = j % 2 ? r * 0.23 : r;
        g.lineTo(d * Math.cos(j * Math.PI / 4), d * Math.sin(j * Math.PI / 4) * 1.38);
      }
      g.fill();
      g.restore();
    },
    gold: "#ffe58a",
    ...worldPaintHelpers(g)
  });
  if (!fixed2) {
    modal = initializeMailbox({ stage, world: true, onOpen: open });
    button = document.createElement("button");
    button.type = "button";
    button.className = "world-cat-action";
    button.setAttribute("aria-label", "Open mailbox");
    button.addEventListener("click", (event) => begin(event.timeStamp, event.detail ? "mouse" : "keyboard"));
    document.body.append(button);
  }
  const isOpen = () => !!modal?.isOpen();
  return {
    isOpen,
    action(x, y, unit2, eventTimestamp) {
      if (!Object.entries(map2.mailMasks).some(([n, m]) => spriteHit(masks[n], m.size, m.box, [x, y], unit2))) return false;
      begin(eventTimestamp, "scene");
      return true;
    },
    resize(left2, top2, unit2) {
      if (!button) return;
      const [x, y, w, h] = map2.boxes.mailbox;
      Object.assign(button.style, { left: left2 + x * unit2 + "px", top: top2 + y * unit2 + "px", width: w * unit2 + "px", height: h * unit2 + "px" });
    },
    active(t) {
      return !reduce.matches && isAnimating(t);
    },
    snapshot() {
      return { open: isOpen(), age: Number.isFinite(started) ? clock2() - started : null };
    },
    paint(id, t) {
      const { draw, source } = painters.get(id);
      paintInBox(g, map2.boxes[id], source ? 120 : 99, source ? 120 : 99, () => {
        g.lineJoin = g.lineCap = "round";
        if (source) draw(t, Infinity, () => g.drawImage(sprites2[id], 0, 0, 120, 120));
        else draw(t, Infinity);
      });
    }
  };
}

// src/player/interactions/seats.js
var sofaArea = [317, 328, 674, 464];
var cushionRows = [
  [340, 404, 409],
  [357, 400, 413],
  [382, 395, 415],
  [404, 394, 409],
  [430, 387, 402],
  [463, 379, 394],
  [486, 376, 388],
  [513, 372, 383],
  [524, 372, 383],
  [547, 377, 388],
  [576, 383, 395],
  [606, 389, 401],
  [621, 392, 402],
  [638, 390, 398],
  [654, 386, 393]
];
function cushionAt(x, y) {
  const sx = Math.max(340, Math.min(654, x));
  const back = contactY(cushionRows, sx) - 2;
  const edge = contactY(cushionRows.map(([u, , v]) => [u, v]), sx) + 2;
  const t = Math.min(1, Math.max(0, (sx - 486) / 59));
  const dir2 = -1.03 - 0.97 * t * t * (3 - 2 * t);
  return { x: sx, y: Math.min(edge, Math.max(back, y)), area: sofaArea, dir: dir2, sofa: true };
}
var beanbagSeat = { area: [306, 449, 367, 492], x: 328, y: 466, dir: Math.atan2(410 - 466, 266 - 328), beanbag: true };
var wiiConsoleArea = [242, 452, 273, 471];
var seats = [
  beanbagSeat,
  { area: sofaArea, x: 393, y: 402, dir: -1.03, sofa: true },
  { area: [961, 381, 1023, 457], x: 991, y: 427, dir: -2, desk: true },
  { area: [1107, 184, 1172, 248], x: 1137, y: 224, dir: -2.3, greenhouse: true }
];

// labs/world/lounge-seats.js
function createLoungeSeatTargets(map2, masks, sit, playWii2) {
  const buttons = [];
  function hit(name, x, y, unit2) {
    const meta = map2.mediaMasks[name];
    return spriteHit(masks[name], meta.size, meta.box, [x, y], unit2);
  }
  function button(label, place) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "world-cat-action";
    el.setAttribute("aria-label", label);
    el.addEventListener("click", () => sit(place, [place.x, place.y]));
    document.body.append(el);
    buttons.push({ el, area: place.area });
  }
  button("Sit on beanbag", beanbagSeat);
  button("Sit on sofa", cushionAt(seats[1].x, seats[1].y));
  if (map2.stools) for (const s of map2.stools) button("Sit on kitchen stool " + (s.i + 1), { ...s.seat, kitchenStool: s.i });
  if (map2.gardenSeat) button("Sit in greenhouse", seats[3]);
  if (playWii2) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "world-cat-action";
    el.setAttribute("aria-label", "Load Wii disc and play bowling");
    el.addEventListener("click", () => playWii2([258, 463]));
    document.body.append(el);
    buttons.push({ el, area: wiiConsoleArea });
  }
  return {
    action(x, y, unit2, before) {
      if (map2.stools) for (const s of map2.stools) {
        const place = { ...s.seat, kitchenStool: s.i }, [l2, t2, r2, b2] = place.area;
        if (x >= l2 && x <= r2 && y >= t2 && y <= b2 && hit("stool-" + s.i, x, y, unit2)) {
          sit(place, [x, y], before);
          return true;
        }
      }
      if (map2.gardenSeat) {
        const place = seats[3], [l2, t2, r2, b2] = place.area;
        if (x >= l2 && x <= r2 && y >= t2 && y <= b2 && hit("reading-chair", x, y, unit2)) {
          sit(place, [x, y], before);
          return true;
        }
      }
      if (playWii2 && hit("lounge-wii-console", x, y, unit2)) {
        playWii2([x, y]);
        return true;
      }
      const [l, t, r, b] = beanbagSeat.area;
      if (x >= l && x <= r && y >= t && y <= b && hit("lounge-beanbag", x, y, unit2)) {
        sit(beanbagSeat, [x, y]);
        return true;
      }
      if (hit("sofa", x, y, unit2) && !hit("coffee-table", x, y, unit2) && !hit("lounge-books", x, y, unit2)) {
        sit(cushionAt(x, y), [x, y]);
        return true;
      }
      return false;
    },
    resize(left2, top2, unit2) {
      for (const { el, area: [l, t, r, b] } of buttons) Object.assign(el.style, {
        left: left2 + l * unit2 + "px",
        top: top2 + t * unit2 + "px",
        width: (r - l) * unit2 + "px",
        height: (b - t) * unit2 + "px"
      });
    }
  };
}
function paintCushionContact(g, p, still) {
  if (!p?.seatPoint || p.seatKind !== "sofa") return;
  const k = p.kind === "departing" ? p.pressure : still ? 1 : p.pressure;
  const load = Math.max(0, Math.min(1, (k - 0.48) / 0.21)), spring = Math.max(0, k - 0.69);
  if (!load) return;
  const pressure = load * (1 + 0.65 * Math.cos(18 * spring) * Math.exp(-8 * spring));
  g.save();
  g.translate(...p.seatPoint);
  g.scale(15 + pressure * 3, 4.2 + pressure);
  const shade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, "#320f27d4");
  shade.addColorStop(0.48, "#4c102986");
  shade.addColorStop(1, "#450c1a00");
  g.globalAlpha = Math.min(1, Math.max(0, (k - 0.2) * 2));
  g.fillStyle = shade;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

// labs/world/mug-motion.js
var mugs = Object.freeze([
  { name: "left", center: [463.5, 450], box: [449, 435, 478, 463], source: [44, 57, 59, 51] },
  { name: "right", center: [550.5, 450], box: [541, 438, 560, 460], source: [220, 62, 40, 39] }
]);
var ease2 = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
function mugPose(mug, table, size, rear, elapsed, still = false, previous2 = null) {
  const [l, t, w, h] = table, [sw, sh] = size, [x, y, cw, ch] = mug.source;
  const side = mug.name === "left" ? 1 : -1, mx = l + (x + cw / 2) * w / sw, my = t + (y + ch / 2) * h / sh, W2 = cw * w / sw, H2 = ch * h / sh;
  const clearTop = (left3) => {
    const lo = Math.max(0, Math.floor((left3 - l - 1) * sw / w)), hi = Math.min(sw - 1, Math.ceil((left3 + 36 - l) * sw / w));
    let edge = sh;
    for (let col = lo; col <= hi; col++) edge = Math.min(edge, rear[col]);
    return t + edge * h / sh - 35 - 2.25;
  };
  const step = Math.max(11, Math.min(16, w * 0.088)), rx = mx - side * step - 15, ry = Math.min(my - 18, clearTop(rx));
  const adjacent = previous2 && Math.abs(previous2[0] - 15 - rx) < 8 && Math.abs(previous2[1] - 32 - ry) < 16 && previous2[1] - 32 <= clearTop(previous2[0] - 15);
  const fromX = adjacent ? previous2[0] - 15 : rx - 2.5 * side, fromY = adjacent ? previous2[1] - 32 : ry - 5;
  const ms = elapsed * 1e3, approach = still ? 1 : ease2(ms / 265);
  const lift = still ? 1 : ms < 310 ? 0 : ms < 795 ? ease2((ms - 310) / 485) : ms < 1280 ? 1 : 1 - ease2((ms - 1280) / 465);
  const reach = still ? 1 : ms < 310 ? ease2((ms - 150) / 160) : ms < 1745 ? 1 : 1 - ease2((ms - 1745) / 235);
  const left2 = fromX + (rx - fromX) * approach + side * 1.7 * lift, top2 = Math.min(fromY + (ry - fromY) * approach - 0.7 * lift, clearTop(left2));
  const contact = still ? 1 : ease2((ms - 640) / 155) * (1 - ease2((ms - 1260) / 135));
  const angle2 = -side * (0.5 * lift + 0.12 * contact), sinA = Math.sin(angle2), cosA = Math.cos(angle2), rimX = -side * W2 * 0.13, rimY = -H2 * 0.4;
  const drinkX = 15.4 + side * 2.4 - (rimX * cosA - rimY * sinA), drinkY = 17.6 - (rimX * sinA + rimY * cosA);
  const cupX = mx - left2 + (drinkX - (mx - left2)) * lift + side * 2.7 * Math.sin(Math.PI * lift);
  const cupY = my - top2 + (drinkY - (my - top2)) * lift - 6.5 * Math.sin(Math.PI * lift);
  const ax = 15 + side * 7.8, ay = 20.2, gripX = -side * W2 * 0.34, gripY = H2 * 0.17;
  const gx = ax + (cupX + gripX * cosA - gripY * sinA - ax) * reach, gy = ay + (cupY + gripX * sinA + gripY * cosA - ay) * reach;
  return {
    name: mug.name,
    point: [left2 + 15, top2 + 32],
    left: left2,
    top: top2,
    heading: -Math.PI / 2 + 0.16 * side,
    holding: still || ms >= 310 && ms < 1745,
    done: ms > (still ? 750 : 2e3),
    contact,
    reach,
    cup: [cupX, cupY, W2, H2, angle2],
    arm: [ax, ay, ax + (gx - ax) * 0.56, ay + (gy - ay) * 0.45 + 3.2 * reach, gx, gy],
    clearance: clearTop(left2) - top2 + 2.25,
    distance: Math.abs(mx - (left2 + 15))
  };
}

// labs/world/mugs.js
var grip;
var creases;
function createWorldMugs(g, map2, sprites2, mask, reduce, { clock: clock2, begin, finish, fixed: fixed2 }) {
  const meta = map2.mediaMasks["coffee-table"], table = map2.boxes["coffee-table"];
  let state = null, prior = null, buttons = [];
  function start2(mug, previous2) {
    if (fixed2) return false;
    state = { mug, previous: previous2, start: clock2(), still: reduce.matches };
    begin();
    return true;
  }
  if (!fixed2) for (const mug of mugs) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "world-cat-action";
    b.setAttribute("aria-label", "Drink from the " + mug.name + " coffee mug");
    b.onclick = () => start2(mug, null);
    document.body.append(b);
    buttons.push([b, mug.box]);
  }
  return {
    action(x, y, u, previous2) {
      const mug = mugs.find(({ box: [l, t, r, b] }) => x >= l && x <= r && y >= t && y <= b);
      return !!mug && spriteHit(mask, meta.size, table, [x, y], u) && start2(mug, previous2);
    },
    resize(left2, top2, u) {
      for (const [b, [l, t, r, d]] of buttons) Object.assign(b.style, { left: left2 + l * u + "px", top: top2 + t * u + "px", width: (r - l) * u + "px", height: (d - t) * u + "px" });
    },
    // Native sip stays active while the mouse stays within 19 CSS px of
    // the authored mug center, not the avatar's displaced drinking pose.
    keepsPointer(x, y, u) {
      if (!state) return false;
      const [cx, cy] = state.mug.center;
      return Math.hypot(x - cx, y - cy) * u < 19;
    },
    stop() {
      state = null;
    },
    update(t) {
      if (!state) {
        prior = null;
        return null;
      }
      const p = mugPose(state.mug, table, meta.size, map2.mugs[state.mug.name].rear, t - state.start, state.still, state.previous);
      if (p.done) {
        state = null;
        prior = null;
        finish(p.point, p.heading);
        return null;
      }
      prior = p;
      return p;
    },
    snapshot() {
      return prior;
    },
    paintTable(p) {
      g.drawImage(sprites2[p?.holding ? "table-clean-" + p.name : "coffee-table"], ...table);
    },
    paintPlayer(p, t) {
      if (!p) return;
      if (p.contact > 0.65) {
        drawHeadingFrame(g, sprites2.headings, p.point, p.heading, true);
      } else drawHeading(g, sprites2.headings, p.point, p.heading, t, !reduce.matches);
    },
    paintProps(p) {
      if (!p?.reach) return;
      g.save();
      g.translate(p.left, p.top);
      g.lineCap = g.lineJoin = "round";
      const [ax, ay, ex, ey, gx, gy] = p.arm;
      g.beginPath();
      g.moveTo(ax, ay);
      g.quadraticCurveTo(ex, ey, gx, gy);
      g.strokeStyle = "#282033";
      g.lineWidth = 1.65;
      g.stroke();
      const [x, y, w, h, a] = p.cup;
      if (p.holding) {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.drawImage(sprites2["cup-" + p.name], -w / 2, -h / 2, w, h);
        g.restore();
      }
      g.translate(gx, gy);
      g.rotate(a);
      g.scale(p.reach * 0.92, p.reach * 0.92);
      grip ??= new Path2D("M-2.5 .9Q-2.8-.7-1.4-1.2L-.4-1.1Q.1-2.3 1.1-1.7L1.7-.6Q2.8 0 2.2 1.2L1.5 2.1Q-.45 3.25-1.9 2Z");
      creases ??= new Path2D("M.2-.8L.8.15M1.3-.5L1.75.35");
      g.fillStyle = "#fff6e7";
      g.strokeStyle = "#39283a";
      g.lineWidth = 0.68;
      g.fill(grip);
      g.stroke(grip);
      g.strokeStyle = "#ab9294";
      g.lineWidth = 0.38;
      g.stroke(creases);
      g.restore();
    }
  };
}

// src/rooms/workshop/printer.js
function createPrinterJob(storage, modelCount) {
  const printerStorageKey = "personalrealm.workshop-print.v1";
  const printMinutes = [34, 42, 28, 37, 39, 41];
  const printDuration = (index) => printMinutes[index] * 6e4;
  let activePrint;
  return function printerJob(now = Date.now()) {
    if (!activePrint) {
      let saved;
      try {
        saved = JSON.parse(storage.getItem(printerStorageKey));
      } catch {
      }
      const valid2 = saved && Number.isInteger(saved.index) && saved.index >= 0 && saved.index < modelCount && Number.isFinite(saved.start) && saved.start > 0 && saved.start <= now;
      activePrint = valid2 && now - saved.start < printDuration(saved.index) ? saved : { index: valid2 ? (saved.index + 1) % modelCount : 0, start: now };
      try {
        storage.setItem(printerStorageKey, JSON.stringify(activePrint));
      } catch {
      }
    }
    const elapsed = Math.max(0, now - activePrint.start), duration = printDuration(activePrint.index);
    return { index: activePrint.index, progress: Math.min(1, elapsed / duration), remaining: Math.max(0, duration - elapsed) };
  };
}

// src/rooms/workshop/workshop-printer-view.js
function registerWorkshopPrinter({ labPart, getContext, lookup, motion, reduce, requestRepaint, halo, oval: oval2, path: path2, ramp }) {
  const $ = lookup, { sin: sin6, PI: PI6 } = Math, tau3 = 2 * PI6, paths3 = /* @__PURE__ */ new Map();
  let g;
  function printShape(d, fill, stroke = "#1f203d", line2 = 0.8) {
    if (!paths3.has(d)) paths3.set(d, new Path2D(d));
    const p = paths3.get(d);
    g.fillStyle = fill;
    g.fill(p);
    if (stroke) {
      g.lineWidth = line2;
      g.strokeStyle = stroke;
      g.stroke(p);
    }
  }
  const workshopPrints = [
    ["Robot", 23, 10, "#8de6df", () => {
      printShape("M-8-15L3-18 9-14 8-5 2-2-9-5Z", "#5cb8b8");
      printShape("M-8-15L2-13 9-14 3-18Z", "#bcf1e6");
      printShape("M2-13L9-14 8-5 2-2Z", "#3a8b9d");
      printShape("M-8-13L2-11V-6L-8-8Z", "#244262");
      path2("#d3fff1", 1.4, -5, -10, -4.5, -9.8, -1, -9, -0.5, -8.8);
      path2("#a1e6d5", 0.9, 0, -16, 0, -21, 3, -22);
      oval2(3, -22, 1.4, 1.4, "#ffd799");
      printShape("M-8-5L2-2 7-3 6 0-1 2-9 0Z", "#55969a");
    }],
    ["Rocket", 26, 9, "#fbd5a4", () => {
      printShape("M-5-8Q-6-16-1-22L1-26Q8-20 7-8L6-5 0-3-5-5Z", "#f6ca9f");
      printShape("M1-26Q8-20 7-8L6-5 3-5 3-17Z", "#ce926d", null);
      printShape("M-3-19L1-26 5-21 6-18 1-17Z", "#f08f74");
      printShape("M-5-11L-9-4V0L-4-3-1-6 2-5 7 0 8-4 6-11 4-7 0-6Z", "#d86966");
      oval2(0.5, -14, 2.7, 3.3, "#385b80", "#ffe5bf", 0.85);
    }],
    ["Koi", 18, 15, "#ffbc88", () => {
      printShape("M-13-11Q-8-16-1-14Q5-14 8-9L14-14 13-8 16-5 8-5Q4 0-3-1Q-10-2-13-7Z", "#f3b474");
      printShape("M-10-10L-7-14-2-14Q4-13 1-10L-4-8Z", "#fcdfb5", null);
      printShape("M-6-10Q-3-14 1-14L4-10Q2-6-3-7Z", "#e97d58", null);
      printShape("M-1-7L3-4 0-2-4-3Z", "#f9d2a2", null);
      oval2(-9, -9, 0.85, 0.85, "#312039");
      oval2(-1, 0, 5.2, 1.8, "#5d7f9b", "#283758", 0.65);
    }],
    ["Planter", 24, 10, "#bae0aa", () => {
      printShape("M-7-10L7-10 5 0 0 2-5 0Z", "#e59577");
      oval2(0, -10, 7.7, 2.8, "#645064", "#ffc197", 1);
      printShape("M-1-10L-5-17-10-19-10-15-4-11-2-10-3-20 1-24 4-21 2-13 6-18 10-19 9-14 3-10Z", "#a2d391");
      path2("#d7eda8", 0.85, -1, -10, 1, -20);
      path2("#6d9f86", 0.9, 0, -10, 7, -16);
    }],
    ["Gem", 25, 11, "#dec6ff", () => {
      printShape("M-10-12L-4-22 1-25 8-19 11-9 5 0-5 0Z", "#ad91e5");
      printShape("M1-25L4-16 8-19Z", "#e5cdff", null);
      printShape("M-10-12L-5-13 4-16 1-25-4-22Z", "#d2a9f2", null);
      printShape("M4-16L8-19 11-9 5 0Z", "#796abe", null);
      path2("#f7e1ff", 1, -5, -13, 4, -16, 4, -4);
    }],
    ["Planet", 25, 13, "#b5c0ff", () => {
      printShape("M-1.6-8H1.6L2.6-2 4 0 0 2-4 0-2.6-2Z", "#7590bb");
      oval2(0, -14, 8, 9, ramp(-6, -22, 6, -6, "#b7d3ff", "#7a96e7", "#5568a3"), "#344575", 0.85);
      g.save();
      g.rotate(-0.27);
      oval2(3.6, -13.5, 13, 3.2, null, "#eec896", 1.8);
      g.restore();
      oval2(-3, -16, 1.5, 2.7, "#c5d9eb");
    }]
  ];
  const printerJob = createPrinterJob({ getItem: (key) => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) }, workshopPrints.length);
  let lastPrinterFrame = null;
  const printerWindow = new Path2D("M352 110L404 122V157L352 146Z");
  labPart(
    "lab-core",
    "Workshop \u2022 3D printer",
    [975, 577, 81, 105],
    [340, 69, 106, 148],
    "M345 98L375 84 375 76 435 88 435 98 440 100 440 110 437 112 437 197 411 212 345 196Z",
    { body: (t, a, paint) => {
      g = getContext();
      paint();
      g.save();
      g.clip(printerWindow);
      g.fillStyle = ramp(352, 108, 400, 160, "#202748", "#171e3f", "#384f8a");
      g.fillRect(351, 109, 55, 50);
      path2("#617ab28c", 1.45, 356, 114, 356, 143);
      path2("#7b98dba8", 1, 401, 122, 401, 154);
      printShape("M356 143L379 136 402 144 396 154 369 149 356 146Z", "#334967", "#627da5");
      printShape("M357 143L379 136 402 144 392 151 368 148Z", "#657d9d", "#8998b8", 0.65);
      for (let i = 0; i < 4; i++) path2("#9cb8cd42", 0.4, 361 + i * 3, 144 + i * 0.8, 380 + i * 4, 138 + i * 1.45);
      g.restore();
      path2("#242345", 2.3, 361, 160, 396, 169);
      path2("#6392c3", 0.7, 361, 160.4, 396, 169.4);
      for (let j = 1; j < 3; j++) oval2(399 + j * 4, 187 + j * 0.85, 0.9, 0.65, "#7fd8c7");
    }, effect: (t, a, paint, { capture = false } = {}) => {
      g = getContext();
      const current = capture ? lastPrinterFrame : printerJob();
      if (!current) throw Error("Printer frame unavailable");
      if (!capture) lastPrinterFrame = current;
      const { index, progress, remaining } = current, still = reduce.matches || !motion.checked;
      const [name, height, width, color, model] = workshopPrints[index];
      const done = progress === 1, steps = height * 1.4 | 0, layer = done ? steps : Math.max(1, Math.floor(progress * steps));
      if (!capture) {
        const printer2 = $("layered-lab-core");
        if (printer2.dataset.printModel !== name) printer2.dataset.printModel = name;
        if (printer2.dataset.printLayer !== String(layer)) printer2.dataset.printLayer = layer;
        const state = done ? "complete" : "printing";
        if (printer2.dataset.printState !== state) printer2.dataset.printState = state;
        if (!printerStatus.hidden) renderPrintStatus(name, progress, remaining);
        const label = "3D printer status: " + name + (done ? " finished" : " printing");
        if (printer2.getAttribute("aria-label") !== label) printer2.setAttribute("aria-label", label);
      }
      g.save();
      g.clip(printerWindow);
      const x = 379, y = 146, reveal = layer / steps * height;
      if (layer) {
        g.save();
        g.translate(x, y);
        if (!done) {
          g.beginPath();
          g.rect(-18, -reveal, 36, reveal + 4);
          g.clip();
        }
        model();
        g.restore();
      }
      const headX = done ? 397 : still ? x : x + width * 0.58 * sin6(t * tau3 * 0.62);
      const headY = done ? 126 : Math.max(124, y - reveal - 1.6);
      const barY = headY - 3.7 - (headX - 356) * 0.13;
      path2("#242e54", 2.9, 356, barY, 401, barY + 5.85);
      path2("#91abc7", 0.9, 356, barY - 0.45, 401, barY + 5.4);
      oval2(headX, headY - 3.3, 3.2, 2.15, "#272a47", "#a0b6d1", 0.6);
      path2(done ? "#7696bb" : color, 1.35, headX, headY - 3, headX, headY);
      if (!done) {
        halo(headX, headY, 5.2, color, 0.5);
        oval2(headX, headY, 0.7, 0.62, "#fff3d1");
      }
      path2("#a5b9fa20", 1.2, 353, 111, 353, 146, 404, 154);
      g.restore();
      if (layer) {
        const dx = 35 * layer / steps;
        path2(color, 0.75, 361, 160.2, 361 + dx, 160.2 + dx * 9 / 35);
      }
      oval2(399, 187, 0.9, 0.65, done ? "#b3efc3" : "#ffba75");
    } }
  );
  const printerControl = $("layered-lab-core");
  printerControl.tabIndex = 0;
  printerControl.removeAttribute("aria-hidden");
  printerControl.setAttribute("role", "button");
  printerControl.setAttribute("aria-label", "3D printer status");
  printerControl.setAttribute("aria-expanded", "false");
  printerControl.setAttribute("aria-controls", "printer-status");
  const printerStatus = document.createElement("output");
  printerStatus.id = "printer-status";
  printerStatus.hidden = true;
  printerStatus.style.cssText = "position:fixed;z-index:1040;pointer-events:none;padding:8px 11px;border:1px solid #88b6ae;border-radius:8px;background:#173142;color:#fff0cb;font:600 12px/1.3 system-ui,sans-serif;box-shadow:0 5px 18px #10152ca0;white-space:nowrap;max-width:calc(100vw - 20px)";
  document.body.append(printerStatus);
  let printerStatusTimer;
  function renderPrintStatus(name, progress, remaining) {
    const pct = Math.floor(progress * 100);
    const detail = remaining === 0 ? "finished \xB7 on the plate" : Math.ceil(remaining / 6e4) + " min left";
    const value = name + " \xB7 " + pct + "% \xB7 " + detail;
    if (printerStatus.value !== value) printerStatus.value = value;
  }
  function closePrinterStatus() {
    clearTimeout(printerStatusTimer);
    printerStatus.hidden = true;
    printerControl.setAttribute("aria-expanded", "false");
  }
  function togglePrinterStatus() {
    if (!printerStatus.hidden) {
      closePrinterStatus();
      return;
    }
    const { index, progress, remaining } = printerJob();
    renderPrintStatus(workshopPrints[index][0], progress, remaining);
    printerStatus.hidden = false;
    printerControl.setAttribute("aria-expanded", "true");
    const r = printerControl.getBoundingClientRect(), box = printerStatus.getBoundingClientRect();
    printerStatus.style.left = Math.max(10, Math.min(innerWidth - box.width - 10, r.left + (r.width - box.width) * 0.5)) + "px";
    printerStatus.style.top = Math.max(8, r.top - box.height - 7) + "px";
    printerStatusTimer = setTimeout(closePrinterStatus, 5500);
    requestRepaint();
  }
  printerControl.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closePrinterStatus();
      return;
    }
    if (event.repeat || event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    togglePrinterStatus();
  });
  window.addEventListener("resize", closePrinterStatus, { passive: true });
  return { togglePrinterStatus };
}

// labs/world/printer.js
function createWorldPrinter(g, map2, mask, reduce, { fixed: fixed2 = false } = {}) {
  const control = document.createElement("button");
  control.type = "button";
  control.id = "world-printer";
  control.className = "world-cat-action";
  if (!fixed2) document.body.append(control);
  let effect;
  const { togglePrinterStatus } = registerWorkshopPrinter({
    labPart(id, label, box, rect2, outline, anim) {
      if (id !== "lab-core" || box.join(",") !== "975,577,81,105" || rect2.join(",") !== "340,69,106,148")
        throw Error("Unexpected printer registration");
      effect = anim.effect;
    },
    getContext: () => g,
    lookup: () => control,
    motion: { checked: true },
    reduce,
    requestRepaint: () => {
    },
    halo: (...args) => paintRadialHalo(g, ...args),
    ...worldPaintHelpers(g)
  });
  if (!effect) throw Error("Authored printer effect unavailable");
  control.addEventListener("click", togglePrinterStatus);
  return {
    paint(t) {
      paintInBox(g, map2.boxes.printer, 81, 105, () => {
        g.lineJoin = g.lineCap = "round";
        g.scale(81 / 106, 105 / 148);
        g.translate(-340, -69);
        effect(t, Infinity, () => {
        });
      });
    },
    action(x, y, unit2) {
      if (!spriteHit(mask, map2.printerMask.size, map2.boxes.printer, [x, y], unit2)) return false;
      togglePrinterStatus();
      return true;
    },
    resize(left2, top2, unit2) {
      const [x, y, w, h] = map2.boxes.printer;
      Object.assign(control.style, { left: left2 + x * unit2 + "px", top: top2 + y * unit2 + "px", width: w * unit2 + "px", height: h * unit2 + "px" });
    },
    snapshot() {
      return { ...control.dataset, expanded: control.getAttribute("aria-expanded") === "true" };
    }
  };
}

// src/engine/render/prepared-cutout-art.js
var mediaConsolePath = "M269 576L279 572V524L304 517V493L387 475L406 478V504L421 497L427 501V550L440 554V565L435 567V603L425 605V601L324 629L319 634H310L308 605L283 599V617L272 614V591L269 589Z";
var gardenTrailRect = Object.freeze([206, 236, 124, 91]);
var mediaConsoleRect = Object.freeze([264, 473, 181, 171]);
var preparedCutoutSpecs = Object.freeze({
  chart: { box: [352, 0, 114, 54], sources: ["layered/realm-concept.webp"] },
  canopy: { box: [0, 0, 350, 240], sources: ["layered/realm-concept.webp"] },
  "garden-trail": { box: [352, 56, ...gardenTrailRect.slice(2)], sources: ["layered/accent-atlas.webp"] },
  "garden-middle": { box: [352, 149, 101, 71], sources: ["layered/realm-concept.webp"] },
  "garden-corner": { box: [352, 222, 68, 90], sources: ["layered/realm-concept.webp"] },
  "media-console": { box: [0, 242, ...mediaConsoleRect.slice(2)], sources: ["layered/accent-atlas.webp"] },
  "rail-strip": { box: [183, 242, 46, 8], sources: ["layered/prepared-furniture/stair-rail-left.png", "layered/stair-rail-right.webp"] },
  "rail-posts": { box: [183, 252, 150, 211], sources: ["layered/prepared-furniture/stair-rail-left.png", "layered/stair-rail-right.webp"] }
});

// src/rooms/lounge/cat-sleep.js
var cycle = 3.6;
var flight = 2.7;
var clamp6 = (x) => Math.max(0, Math.min(1, x));
var smooth4 = (x) => {
  const p = clamp6(x);
  return p * p * (3 - 2 * p);
};
var wrap = (x, period) => (x % period + period) % period;
function sleepBreath(time) {
  return Math.cos(wrap(time, cycle) / cycle * Math.PI * 2);
}
function sleepMarkPose(time, index) {
  const elapsed = wrap(time - index * 0.78, cycle);
  if (elapsed >= flight) return null;
  const p = elapsed / flight, alpha = smooth4(p / 0.16) * (1 - smooth4((p - 0.68) / 0.32));
  return { x: 18 - 5 * p + 1.4 * Math.sin(Math.PI * p), y: 43 - 33 * p, size: 5.5 + 3.8 * p, alpha, angle: -0.15 + 0.18 * p };
}
function glyph(g, { x, y, size, alpha, angle: angle2 }, strength) {
  if (alpha <= 0) return;
  g.save();
  g.translate(x, y);
  g.rotate(angle2);
  g.globalAlpha *= alpha * strength;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(-size * 0.42, -size * 0.36);
  g.lineTo(size * 0.4, -size * 0.36);
  g.lineTo(-size * 0.36, size * 0.37);
  g.lineTo(size * 0.44, size * 0.37);
  g.strokeStyle = "#493951";
  g.lineWidth = 1.85;
  g.stroke();
  g.strokeStyle = "#fff0d4";
  g.lineWidth = 1.05;
  g.stroke();
  g.restore();
}
function drawCatSleepMarks(g, time, { still = false, petting = false } = {}) {
  const strength = petting ? 0.4 : 0.91;
  if (still) {
    glyph(g, { x: 17, y: 23, size: 7, alpha: 0.72, angle: -0.08 }, strength);
    return;
  }
  const p = wrap(time, cycle) / 0.95;
  if (p < 1) {
    const a = Math.sin(Math.PI * p) * strength * 0.58;
    g.save();
    g.globalAlpha *= a;
    g.translate(19 + 7 * p, 49 - 3 * p);
    g.scale(1 + p * 0.6, 1 + p * 0.4);
    g.strokeStyle = "#e9e3ce";
    g.lineWidth = 0.65;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-1, -2);
    g.quadraticCurveTo(2, -4, 4, -1.8);
    g.moveTo(0, 0.4);
    g.quadraticCurveTo(3, -0.4, 5, 0.8);
    g.stroke();
    g.restore();
  }
  for (let i = 0; i < 3; i++) {
    const pose = sleepMarkPose(time, i);
    if (pose) glyph(g, pose, strength);
  }
}

// src/rooms/lounge/media.js
var tableLightDirtyRect = Object.freeze([50, 0, 225, 120]);
function registerLoungeMedia({
  registerSprite,
  registerAddition,
  getContext,
  stage,
  motion,
  reduce,
  contact,
  halo,
  oval: oval2,
  path: path2,
  ramp,
  groundStain,
  clockNow = () => performance.now()
}) {
  const { sin: sin6, cos: cos5, PI: PI6 } = Math;
  let g;
  const enter = (context) => {
    g = context;
  };
  const sprite = bindDrawRegistration(registerSprite, 3, getContext, enter);
  const addition = bindDrawRegistration(registerAddition, 5, getContext, enter);
  sprite("console-shadow", "Lounge \u2022 console contact", [178, 414, 166, 89], () => {
    g.save();
    g.translate(79, 51);
    g.rotate(-0.24);
    contact(0, 0, 69, 13);
    contact(0, -2, 55, 6);
    g.restore();
    for (const [x, y] of [[28, 60], [55, 72], [132, 50]]) contact(x, y, 7, 3);
    halo(40, 43, 45, "#ed9450", 0.095);
  });
  addition(
    "media-console",
    "Lounge \u2022 stereo cabinet",
    [199, 377, 121, 116],
    mediaConsoleRect,
    mediaConsolePath,
    (t, a) => {
      g.translate(0, 0.35 * Math.exp(-a * 3) * sin6(a * 9));
    }
  );
  const crtGlass = new Path2D("M4 10L50 1V36L4 48Z");
  const pinsInRack = [
    [23, 16],
    [21, 14.5],
    [25, 14.5],
    [19, 13],
    [23, 13],
    [27, 13],
    [17, 11.7],
    [21, 11.7],
    [25, 11.7],
    [29, 11.7]
  ];
  const fullRack = (1 << pinsInRack.length) - 1;
  const only = (...is) => is.reduce((mask, i) => mask | 1 << i, 0);
  const bowlingFrames = [
    [{ before: fullRack, down: fullRack, aim: 23, label: "STRIKE!" }],
    [
      { before: fullRack, down: fullRack ^ only(6, 7), aim: 25, label: "8 PINS" },
      { before: only(6, 7), down: only(6, 7), aim: 19, label: "SPARE!" }
    ],
    [
      { before: fullRack, down: 0, aim: 37, label: "GUTTER" },
      { before: fullRack, down: only(0, 1, 2, 4, 5, 8), aim: 26, label: "6 PINS" }
    ],
    [
      { before: fullRack, down: fullRack ^ only(9), aim: 22, label: "9 PINS" },
      { before: only(9), down: 0, aim: 21, label: "OPEN" }
    ]
  ];
  let bowlingStart, shotPlan = [];
  function wiiShot(now) {
    if (bowlingStart !== stage.wiiStartedAt || !shotPlan.length) {
      bowlingStart = stage.wiiStartedAt;
      const order = bowlingFrames.slice();
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      shotPlan = order.flat();
    }
    const active = motion.checked && !reduce.matches;
    const elapsed = Math.max(0, now - bowlingStart) / 4400;
    return { shot: shotPlan[active ? Math.floor(elapsed) % shotPlan.length : 0], phase: active ? elapsed % 1 : 0.12 };
  }
  if (runtimeOptions.debug === "1") stage.wiiShot = wiiShot;
  function paintWiiBoot(now) {
    const f = Math.max(0, Math.min(1, (now - stage.wiiBootAt) / 1380));
    g.fillStyle = ramp(0, 0, 40, 37, "#10223d", "#205572", "#173448");
    g.fillRect(-1, -1, 48, 41);
    for (let y = 2; y < 37; y += 3) {
      g.globalAlpha = 0.09;
      path2("#abe9ef", 0.55, 0, y, 46, y);
    }
    g.globalAlpha = 1;
    oval2(23, 17, 17, 12, "#8edcf020");
    const lift = (1 - Math.min(1, f * 4)) * 2.2;
    g.font = "bold 14px sans-serif";
    g.textAlign = "center";
    g.fillStyle = "#e3fcff";
    g.fillText("Wii", 23, 21 + lift);
    g.font = "bold 4.2px monospace";
    g.fillStyle = "#bceffc";
    g.fillText("READING DISC", 23, 27.5);
    g.fillStyle = "#0b2239";
    g.fillRect(9, 30, 28, 2.5);
    g.fillStyle = "#78dce9";
    g.fillRect(9.5, 30.55, 27 * Math.min(1, f * 1.1), 1.4);
  }
  function paintWiiBowling(now) {
    const { shot, phase } = wiiShot(now);
    const clamp8 = (n) => Math.max(0, Math.min(1, n));
    const roll = clamp8((phase - 0.21) / 0.43), hit = clamp8((phase - 0.64) / 0.2);
    const gutter = shot.aim > 32;
    g.fillStyle = "#183f63";
    g.fillRect(-1, -1, 48, 41);
    g.fillStyle = "#127796";
    g.fillRect(0, 8, 46, 5);
    g.fillStyle = "#b77b56";
    g.fill(new Path2D("M15 10H31L46 38H0Z"));
    g.fillStyle = "#e9b678";
    g.fill(new Path2D("M16 10H30L41 38H5Z"));
    for (const x of [17, 20, 23, 26, 29]) path2("#a96748a6", 0.55, x, 11, 23 + (x - 23) * 3, 38);
    path2("#e4f2c0a0", 0.65, 16, 10, 5, 38);
    path2("#e4f2c0a0", 0.65, 30, 10, 41, 38);
    g.fillStyle = "#b7f7fa";
    g.font = "bold 4.8px monospace";
    g.fillText("Wii", 2, 5.6);
    g.fillStyle = "#fcf6d6";
    g.fillText(hit > 0.48 ? shot.label : "BOWLING", 16, 5.6);
    const rollDistance = roll * roll, follow = clamp8(hit / 0.64), carry = follow * (2 - follow);
    function drawBall() {
      if (follow >= 1) return;
      const x = gutter ? 23 + 14 * rollDistance + 3 * sin6(rollDistance * PI6) + 2.5 * carry : 19.5 + (shot.aim - 19.5) * rollDistance + sin6(rollDistance * PI6) * 1.6 + (shot.aim - 23) * carry * 0.3;
      const y = 34 - 19 * rollDistance - 6.5 * carry, r = 3.25 - 2.24 * rollDistance - 0.34 * carry;
      g.save();
      g.globalAlpha = 1 - follow * follow;
      oval2(x + 0.6, y + 1, r, Math.max(0.45, r * 0.34), "#5336637d");
      oval2(x, y, r, r, "#5143a7", "#292657", 0.45);
      oval2(x - r * 0.3, y - r * 0.37, r * 0.48, r * 0.36, "#9a98ef");
      oval2(x + 0.45 * r, y - r * 0.28, 0.57 * r, 0.44 * r, "#302751");
      g.restore();
    }
    if (hit > 0) drawBall();
    for (let i = pinsInRack.length - 1; i >= 0; i--) {
      if (!(shot.before & 1 << i)) continue;
      const [x, y] = pinsInRack[i], falls = !!(shot.down & 1 << i);
      if (falls && hit >= 1) continue;
      const tumble = falls ? Math.max(0, hit - i % 4 * 0.035) ** 0.88 : 0;
      const dx = (x === 23 ? i % 2 ? -1 : 1 : Math.sign(x - 23)) * (2.2 + i % 3) * tumble;
      g.save();
      g.translate(x + dx, y - (3.9 + i % 3) * tumble + 3 * tumble * tumble);
      g.rotate(dx * 0.39);
      g.globalAlpha = 1 - tumble * tumble;
      g.fillStyle = "#fff4d7";
      g.fill(new Path2D("M-.8 1.25Q-1.2 .2-.39-.85V-2.2Q0-2.7 .39-2.2V-.85Q1.2 .2 .8 1.25Z"));
      path2("#b94765", 0.5, -0.42, -1.1, 0.42, -1.1);
      g.restore();
    }
    if (hit === 0) drawBall();
    if (hit > 0.48 && (shot.label === "STRIKE!" || shot.label === "SPARE!")) {
      for (const [i, x] of [9, 13, 32, 36, 40].entries()) {
        const y = 13 - 6 * hit + i % 2 * 3;
        g.fillStyle = i % 2 ? "#ffc26d" : "#baf7ff";
        g.fillRect(x, y, 1.1, 1.6);
      }
    }
  }
  const consoleBay = new Path2D("M238.4 459.6L306 440.1L305.5 457.4L240 476.1Z");
  function inConsoleBay() {
    g.translate(-236, -437);
    g.clip(consoleBay);
  }
  sprite("lounge-media-bay", "Lounge \u2022 cabinet shelf interior", [236, 437, 73, 42], () => {
    inConsoleBay();
    g.fillStyle = ramp(264, 450, 267, 475, "#2c1a28", "#42282d", "#523037");
    g.fillRect(236, 437, 73, 42);
    g.fillStyle = "#633e35";
    g.fill(new Path2D("M234 472L301 453L308 457L237 477Z"));
    path2("#92654b", 0.7, 239, 475.2, 305.5, 456.8);
    path2("#271622b3", 1.9, 238.2, 460, 305.8, 440.5);
    path2("#a76b4645", 0.55, 240, 463, 305, 444.3);
  });
  function consoleFace(color, points) {
    const outline = new Path2D();
    points.forEach(([x, y], i) => i ? outline.lineTo(x, y) : outline.moveTo(x, y));
    outline.closePath();
    g.fillStyle = color;
    g.fill(outline);
  }
  function consoleShell(w, h, dx, dy, [front, top2, side, edge]) {
    consoleFace("#24131d86", [[-1, 1], [w + 2, 1.2], [w + dx + 1, dy + 0.1], [dx, dy + 0.5]]);
    consoleFace("#1f131ee5", [[0.25, -0.3], [w, -0.25], [w + dx, dy - 0.5], [dx, dy - 0.7]]);
    consoleFace(side, [[w, -h], [w + dx, -h + dy], [w + dx, dy - 0.5], [w, -0.55]]);
    consoleFace(top2, [[0, -h], [dx, -h + dy], [w + dx, -h + dy], [w, -h]]);
    consoleFace(front, [[0, -h], [w, -h], [w, -0.55], [w - 0.8, 0], [0.65, 0], [0, -0.65]]);
    path2(edge, 0.63, 0.5, -h + 0.15, w - 0.15, -h + 0.15, w + dx - 0.45, -h + dy + 0.16);
    path2("#584c66af", 0.58, w, -h + 0.35, w, -0.72, w + dx - 0.3, dy - 0.67);
    path2("#241b2a6d", 0.55, 1, -0.28, w - 1, -0.28);
  }
  sprite("lounge-wii-console", "Lounge \u2022 Wii", [236, 437, 73, 42], () => {
    inConsoleBay();
    g.translate(242.7, 469.9);
    g.transform(1, -0.29, 0, 1, 0, 0);
    consoleShell(22, 6.7, 9.4, -3.1, [
      ramp(0, -7, 0, 1, "#eeeaf1", "#cfcada", "#a59fb5"),
      ramp(4, -10, 25, -4, "#e6deeb", "#bdb7cf", "#a8a6bd"),
      ramp(22, -6, 31, -9, "#6f728e", "#555872"),
      "#ffebf3"
    ]);
    path2("#f1e2e891", 0.58, 2, -7.15, 9.8, -9.45, 29.2, -9.45);
    for (let i = 0; i < 5; i++) {
      const x = 23.2 + i * 1.5, y = -3.4 - (x - 22) * 0.33;
      path2("#34364e", 0.6, x, y, x, y + 1.4);
    }
    path2("#716a80", 0.55, 2, -1.45, 4.3, -1.45);
    path2("#565775", 0.95, 7, -3.4, 20, -3.4);
    path2("#83cfea", 0.7, 13.3, -2.92, 19.8, -2.92);
    oval2(2.65, -4, 0.72, 0.69, "#8cadb2", "#63768b", 0.45);
  });
  sprite("lounge-snes-console", "Lounge \u2022 Super Nintendo", [236, 437, 73, 42], () => {
    inConsoleBay();
    g.translate(275.3, 460.15);
    g.transform(1, -0.29, 0, 1, 0, 0);
    consoleShell(19, 5.9, 9.45, -3.45, [
      ramp(0, -6, 0, 1, "#c7bbd0", "#aa9db6", "#877690"),
      ramp(2, -11, 24, -5, "#d0c7d5", "#bdb0c7", "#a89db7"),
      ramp(19, -5, 28, -8, "#74637f", "#51445e"),
      "#e5d9e6"
    ]);
    consoleFace("#8c7b9b", [[3.7, -6.05], [17.2, -6.05], [23.1, -8.28], [9.6, -8.25]]);
    consoleFace("#bdb2c7", [[3.7, -6.75], [17.2, -6.75], [23.1, -8.98], [9.6, -8.95]]);
    path2("#d9c7df", 0.55, 4, -6.75, 17.1, -6.75, 22.7, -8.92);
    path2("#514957", 0.9, 10.9, -8.65, 20, -8.65);
    path2("#796096", 1.3, 5.2, -6.75, 7.65, -6.75);
    path2("#9c79b9", 1.1, 13.7, -6.75, 16, -6.75);
    for (let i = 0; i < 4; i++) {
      const x = 21 + i * 1.45, y = -3.2 - (x - 19) * 0.35;
      path2("#473951", 0.65, x, y, x, y + 1.35);
    }
    path2("#51445c", 0.88, 4.6, -2.65, 7.1, -2.65);
    path2("#51445c", 0.88, 10, -2.65, 12.5, -2.65);
    oval2(2.05, -2.05, 0.56, 0.48, "#d49087");
  });
  sprite("mountain-screen", "Lounge \u2022 fireside television", [239, 386, 55, 50], (t) => {
    g.save();
    g.clip(crtGlass);
    g.transform(1, -0.21, 0, 1, 4, 10);
    if (stage.dataset.loungeTv === "off") {
      g.fillStyle = ramp(3, 0, 33, 39, "#34303b", "#201e2b", "#1c1a25", "#22202a");
      g.fillRect(-1, -1, 48, 41);
      g.fillStyle = ramp(0, 0, 29, 18, "#a297a533", "#7e738d17", "#71607e00");
      g.fill(new Path2D("M0 0H35L0 24Z"));
      path2("#b9a0a448", 0.54, 1, 1.3, 44, 1.3);
      g.restore();
      return;
    }
    const now = clockNow(), frozen = !motion.checked || reduce.matches;
    const playing = stage.dataset.loungeWii === "playing";
    if (stage.wiiBootAt != null && (!playing || now < stage.wiiStartedAt) && !frozen) {
      paintWiiBoot(now);
      g.restore();
      return;
    }
    if (playing) {
      paintWiiBowling(now);
      g.restore();
      return;
    }
    g.fillStyle = ramp(0, 1, 46, 39, "#392026", "#211521", "#301824");
    g.fillRect(-1, -1, 48, 41);
    for (let y = 2; y < 31; y += 4.8) {
      path2("#70403848", 0.45, 0, y, 46, y);
      for (let x = -3 + Math.floor(y / 4) % 2 * 5; x < 46; x += 10) path2("#73504849", 0.42, x, y, x, y + 4.8);
    }
    g.fillStyle = ramp(0, 28, 0, 39, "#512a2b", "#261923", "#4e2b2a");
    g.fillRect(0, 28, 46, 12);
    halo(23, 29, 28, "#f86b27", 0.55 + 0.035 * sin6(t * 1.4));
    halo(23, 23, 25, "#c53b24", 0.24 + 0.025 * sin6(t * 1.08 + 1));
    for (let i = 0; i < 35; i++) {
      const x = 3 + i * 17.23 % 40, y = 30 + i * 7.81 % 6;
      g.fillStyle = i % 5 ? "#6b3731" : "#ad5740";
      g.fillRect(x, y, 0.63 + i % 3 * 0.42, 0.38 + i % 2 * 0.43);
    }
    function tongue(x, base, w, h, lean, colors) {
      const flame = new Path2D();
      flame.moveTo(x - w, base);
      flame.bezierCurveTo(x - w * 1.22, base - h * 0.36, x + lean * 0.63 - w * 0.25, base - h * 0.55, x + lean, base - h);
      flame.bezierCurveTo(x + lean + w * 0.63, base - h * 0.69, x + w * 0.27, base - h * 0.46, x + w * 0.78, base - h * 0.32);
      flame.bezierCurveTo(x + w * 1.08, base - h * 0.14, x + w * 0.82, base - h * 0.06, x + w, base);
      flame.closePath();
      g.fillStyle = ramp(x, base, x + lean, base - h, ...colors);
      g.fill(flame);
    }
    tongue(
      13.5,
      31,
      9.5,
      24 + 2.7 * sin6(t * 1.8),
      -4 + 2.7 * sin6(t * 2.05),
      ["#e64c22", "#ec692a", "#b74623bd", "#9e3d3408"]
    );
    tongue(
      31.5,
      31.8,
      10.2,
      24 + 2.4 * sin6(t * 1.51 + 1),
      5 + 2.2 * cos5(t * 1.72),
      ["#f36a26", "#eb7427", "#e3682dc2", "#a33f2908"]
    );
    tongue(
      22.7,
      32.2,
      10.4,
      29.5 + 2.5 * sin6(t * 1.44 + 2),
      -2 + 2.8 * sin6(t * 1.74 + 0.45),
      ["#f3872c", "#ffaf4a", "#fc8d3ed8", "#de541b16"]
    );
    tongue(
      18.6,
      31.6,
      6.7,
      18 + 2.05 * sin6(t * 2.12 + 1),
      -2.9 + sin6(t * 2.25),
      ["#ffc951", "#ffc360", "#ffa44dab", "#f4722a15"]
    );
    tongue(
      29.1,
      32,
      6.9,
      20.2 + 1.8 * sin6(t * 1.86 + 3),
      3.7 + 1.6 * cos5(t * 1.55),
      ["#ffc345", "#ffd374", "#ffb3519c", "#fc8c4411"]
    );
    tongue(
      23.7,
      31.7,
      5.4,
      19 + 1.7 * cos5(t * 2.2),
      -0.35 + sin6(t * 1.7),
      ["#fff2a3", "#ffde80", "#ffd771b8", "#ffaf4111"]
    );
    for (const [x, y, a, w] of [[8.5, 30.7, -0.11, 23], [21, 34.8, -0.13, 19.5], [11, 36.1, 0.06, 18]]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = ramp(0, -2, 0, 3, "#af5633", "#64372c", "#392327");
      g.fillRect(0, -1.7, w, 4);
      oval2(w, 0.3, 2.05, 2.15, "#9c553e", "#d3884a", 0.47);
      oval2(w + 0.13, 0.18, 1.12, 1.22, "#733a32", "#d18554", 0.4);
      path2("#e87c40b8", 0.63, 1, -1.1, w * 0.7, -1.42, w - 2, -1.2);
      path2("#42252d", 0.58, 2, 0.35, 6.2, 0.08, 11, 0.65, w - 2, 0.28);
      g.restore();
    }
    for (let i = 0; i < 14; i++) {
      const x = 4.1 + i * 13.53 % 37, y = 32.2 + i * 3.7 % 6;
      g.globalAlpha = 0.4 + 0.28 * sin6(t * 2.15 + i * 1.81);
      g.fillStyle = i % 3 ? "#ed6738" : "#ffbd53";
      g.fillRect(x, y, 0.75 + i % 4 * 0.38, 0.55 + i % 2 * 0.42);
    }
    for (let i = 0; i < 8; i++) {
      const f = (t * (0.2 + i * 0.011) + i * 0.241) % 1;
      const x = 11 + i * 7.1 % 23 + 3.2 * sin6(f * 3.7 + i), y = 32 - f * (24 + i % 4);
      g.globalAlpha = sin6(f * PI6) ** 1.3 * 0.92;
      g.fillStyle = i % 3 ? "#ff9b53" : "#ffdd89";
      g.fillRect(x, y, 0.47 + i % 3 * 0.24, 0.53 + i % 2 * 0.42);
    }
    g.globalAlpha = 1;
    for (let y = 1; y < 40; y += 2.8) {
      g.fillStyle = "#35182b25";
      g.fillRect(0, y, 46, 0.31);
    }
    path2("#efad7766", 0.48, 1, 1.4, 44, 1.4);
    g.restore();
  });
  sprite("lounge-beanbag", "Lounge \u2022 black beanbag", [294, 441, 81, 59], () => {
    contact(43, 51, 35, 7);
    contact(46, 51, 25, 4);
    const cover = new Path2D("M10 33Q10 24 19 20Q25 17 31 15C39 10 41 7 50 7Q60 6 65 15Q67 21 71 26Q76 32 75 41Q74 47 64 51Q53 55 34 52Q17 51 12 44Q8 40 10 33Z");
    g.save();
    g.clip(cover);
    g.fillStyle = ramp(28, 11, 44, 54, "#514954", "#43404b", "#38333e", "#2c2833", "#231f2c");
    g.fillRect(0, 0, 81, 59);
    groundStain(52, 16, 25, 22, -0.28, [[0, "#81707f84"], [0.53, "#7566754c"], [1, "#76677800"]]);
    groundStain(16, 29, 23, 14, -0.4, [[0, "#a86c5080"], [0.5, "#8d63553c"], [1, "#76574200"]]);
    groundStain(36, 24, 19, 10, -0.27, [[0, "#29243175"], [0.5, "#312b373a"], [1, "#312b3700"]]);
    groundStain(58, 41, 22, 11, 0.17, [[0, "#66566e55"], [0.51, "#63546b38"], [1, "#65556d00"]]);
    groundStain(33, 33, 22, 11, 0.12, [[0, "#64556439"], [0.54, "#5f4f6324"], [1, "#5f506400"]]);
    groundStain(20, 35, 12, 2, 0.34, [[0, "#201b2a58"], [1, "#201b2a00"]]);
    groundStain(62, 32, 8, 1.8, -0.53, [[0, "#211c2a62"], [1, "#211c2a00"]]);
    for (let i = 0; i < 220; i++) {
      const x = 8 + i * 23.719 % 68, y = 5 + i * 13.677 % 49;
      g.fillStyle = i % 3 ? "#a89bad16" : "#0e0a162e";
      g.fillRect(x, y, 0.68 + i % 3 * 0.25, 0.57 + i % 2 * 0.2);
    }
    g.restore();
    g.lineWidth = 1.1;
    g.strokeStyle = "#1b1723";
    g.stroke(cover);
    function seam(outline, color, width) {
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke(new Path2D(outline));
    }
    seam("M12 34Q15 42 27 45Q48 54 65 47Q72 44 74 41", "#15111d9f", 1.15);
    seam("M13 34Q16 40 28 44Q48 51 65 46", "#95808756", 0.68);
    seam("M44 11Q53 8 59 13Q62 15 63 18", "#b09aa266", 0.77);
    seam("M66 22Q69 26 70 31", "#a7959d40", 0.67);
  });
  addition(
    "napping-cat",
    "Sleeping ginger cat",
    [429, 365, 58, 30],
    [547, 473, 76, 37],
    "M551 501Q549 486 560 480Q569 473 585 479L591 481L595 477L600 481L606 479L610 487L613 495L620 497L619 501L610 501Q605 507 591 503L584 504Q582 509 575 505Q570 509 565 504Q554 505 551 501Z",
    (t, a, w, h) => {
      oval2(w * 0.48, h * 0.83, w * 0.43, 3, "#48152866");
      const pet = stage.dataset.loungePet;
      const lift = !pet && a < 2 ? sin6(a * PI6 / 2) ** 2 : 0;
      const purr = pet && !reduce.matches ? 0.012 * (1 + sin6(t * 7)) : 0;
      g.translate(w * 0.5, h * 0.86);
      g.rotate(-0.045 * lift);
      const breath = reduce.matches || !motion.checked ? 0 : sleepBreath(t);
      g.scale(1 + 8e-3 * breath, 1 + 0.034 * breath + 0.13 * lift + purr);
      g.translate(-w * 0.5, -h * 0.86);
    }
  );
  sprite("cat-dreams", "Cat \u2022 sleepy snoring", [461, 338, 48, 55], (t) => {
    const cat2 = document.getElementById("layered-napping-cat");
    if (!cat2 || cat2.hidden) return;
    drawCatSleepMarks(g, t, { still: reduce.matches || !motion.checked, petting: !!stage.dataset.loungePet });
  });
}

// src/player/interactions/lounge-media.js
function createLoungeMediaControls({ stage, lookup, focusTarget }) {
  const $ = lookup;
  const riffNotes = [
    [0, 43, 0.65],
    [0.15, 55, 0.38],
    [0.3, 59, 0.48],
    [0.47, 62, 0.46],
    [0.65, 66, 0.58],
    [0.92, 62, 0.39],
    [1.1, 48, 0.63],
    [1.23, 55, 0.39],
    [1.39, 60, 0.49],
    [1.57, 64, 0.48],
    [1.74, 67, 0.63],
    [2.02, 64, 0.39],
    [2.23, 50, 0.55],
    [2.38, 57, 0.43],
    [2.53, 62, 0.51],
    [2.73, 66, 0.54],
    [3, 43, 0.58],
    [3.04, 55, 0.52],
    [3.08, 59, 0.4],
    [3.12, 62, 0.36],
    [3.16, 67, 0.43]
  ];
  const leftSpeaker = [207, 409, 237, 453], rightSpeaker = [293, 394, 312, 437], tvBox = [227, 381, 293, 440];
  const cabinetVisible = () => !stage.classList.contains("layout-editing") && !$("layered-media-console")?.hidden;
  let riffContext, activeRiff = null;
  const strings = /* @__PURE__ */ new Map();
  function guitarString(ctx2, midi) {
    if (strings.has(midi)) return strings.get(midi);
    const rate = ctx2.sampleRate, hz = 440 * 2 ** ((midi - 69) / 12), delay = rate / hz - 0.5;
    const length = Math.ceil(delay) + 2, wire = new Float32Array(length);
    let seed = midi * 9689, prev = 0;
    for (let i = 0; i < length; i++) {
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      prev = 0.56 * prev + 0.44 * (seed / 2147483648 - 1);
      wire[i] = prev;
    }
    const channel = ctx2.createBuffer(1, Math.round(rate * (midi < 53 ? 1.64 : 1.48)), rate), data = channel.getChannelData(0);
    let body = 0, prior = 0;
    for (let i = 0; i < data.length; i++) {
      const head = i % length, read = (head + length - delay) % length, k = Math.floor(read), f = read - k;
      const vibration = wire[k] * (1 - f) + wire[(k + 1) % length] * f;
      wire[head] = (0.57 * vibration + 0.43 * prior) * (midi < 53 ? 0.996 : 0.994);
      prior = vibration;
      body = 0.965 * body + 0.035 * vibration;
      const attack = Math.min(1, i / (rate * 3e-3)), tail = Math.min(1, (data.length - i) / (rate * 0.14));
      data[i] = (vibration * 0.72 + body * 0.32) * attack * tail;
    }
    strings.set(midi, channel);
    return channel;
  }
  function endRiff(run, cancel = false) {
    if (activeRiff !== run) return;
    activeRiff = null;
    delete stage.dataset.loungeRiff;
    if (cancel) for (const source of run.notes) source.stop();
  }
  function playGuitarRiff() {
    if (activeRiff || !cabinetVisible()) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      riffContext ??= new AC();
    } catch {
      return;
    }
    const ctx2 = riffContext, run = { notes: [] };
    activeRiff = run;
    ctx2.resume().then(() => {
      if (activeRiff !== run || document.hidden) {
        endRiff(run);
        return;
      }
      const volume = ctx2.createGain(), warmth = ctx2.createBiquadFilter();
      volume.gain.value = 0.34;
      warmth.type = "lowpass";
      warmth.frequency.value = 3950;
      warmth.Q.value = 0.3;
      warmth.connect(volume);
      volume.connect(ctx2.destination);
      const start2 = ctx2.currentTime + 0.018;
      stage.dataset.loungeRiff = "playing";
      for (const [i, [at, midi, velocity]] of riffNotes.entries()) {
        const note = ctx2.createBufferSource(), touch = ctx2.createGain();
        note.buffer = guitarString(ctx2, midi);
        touch.gain.value = velocity;
        note.connect(touch);
        touch.connect(warmth);
        run.notes.push(note);
        note.onended = () => {
          note.disconnect();
          touch.disconnect();
          if (i === riffNotes.length - 1) {
            warmth.disconnect();
            volume.disconnect();
            endRiff(run);
          }
        };
        note.start(start2 + at);
      }
    }).catch(() => endRiff(run, true));
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && activeRiff) endRiff(activeRiff, true);
  });
  const tvPowerKey = "personalRealm.loungeTvPower";
  const tvControl = focusTarget("Toggle TV power", tvBox, () => {
    if (cabinetVisible()) toggleLoungeTv();
  });
  let tvInitiallyOn = true;
  try {
    tvInitiallyOn = localStorage.getItem(tvPowerKey) !== "off";
  } catch {
  }
  setLoungeTv(tvInitiallyOn);
  focusTarget("Play guitar riff on left speaker", leftSpeaker, playGuitarRiff);
  focusTarget("Play guitar riff on right speaker", rightSpeaker, playGuitarRiff);
  function toggleLoungeTv() {
    const on = stage.dataset.loungeTv === "off";
    setLoungeTv(on);
    try {
      localStorage.setItem(tvPowerKey, on ? "on" : "off");
    } catch {
    }
  }
  function setLoungeTv(on) {
    stage.dataset.loungeTv = on ? "on" : "off";
    tvControl.setAttribute("aria-pressed", String(on));
    stage.dispatchEvent(new Event("lounge-tv-change"));
  }
  return { leftSpeaker, rightSpeaker, tvBox, cabinetVisible, playGuitarRiff, toggleLoungeTv, setLoungeTv };
}

// labs/world/lounge-media.js
var noop = () => {
};
var inside2 = (b, x, y) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
function createWorldLoungeMedia(ctx2, map2, masks, reduce, { fixed: fixed2 = false } = {}) {
  const stage = document.createElement("div"), buttons = [];
  const controls = createLoungeMediaControls({
    stage,
    lookup: () => null,
    focusTarget(label, box, activate) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "world-cat-action";
      el.setAttribute("aria-label", label);
      el.addEventListener("click", activate);
      if (!fixed2) document.body.append(el);
      buttons.push({ el, box });
      return el;
    }
  });
  let screen, sceneNow = 0;
  registerLoungeMedia({
    registerSprite(id, label, box, paint) {
      if (id === "mountain-screen") screen = paint;
    },
    registerAddition: noop,
    getContext: () => ctx2,
    stage,
    motion: { checked: true },
    reduce,
    clockNow: () => sceneNow * 1e3,
    contact: noop,
    groundStain: noop,
    halo: (...a) => paintRadialHalo(ctx2, ...a),
    ...worldPaintHelpers(ctx2)
  });
  if (!screen) throw Error("Missing authored TV painter");
  function hit(name, x, y, unit2) {
    const meta = map2.mediaMasks[name];
    return spriteHit(masks[name], meta.size, meta.box, [x, y], unit2);
  }
  return {
    wakeWii() {
      if (stage.dataset.loungeTv === "off") controls.setLoungeTv(true);
    },
    updateWii(state, t) {
      sceneNow = t;
      stage.dataset.loungeWii = state?.playing ? "playing" : "idle";
      stage.wiiBootAt = state?.bootAt == null ? null : state.bootAt * 1e3;
      stage.wiiStartedAt = state ? state.readyAt * 1e3 : null;
    },
    wiiShot() {
      if (!stage.wiiShot || stage.dataset.loungeWii !== "playing" || sceneNow * 1e3 < stage.wiiStartedAt) return null;
      return stage.wiiShot(sceneNow * 1e3);
    },
    paint(t) {
      sceneNow = t;
      paintInBox(ctx2, map2.boxes["mountain-screen"], 55, 50, () => {
        ctx2.lineJoin = "round";
        ctx2.lineCap = "round";
        screen(reduce.matches ? 0 : t);
      });
    },
    action(x, y, unit2) {
      if ((inside2(controls.leftSpeaker, x, y) || inside2(controls.rightSpeaker, x, y)) && hit("media-console", x, y, unit2)) {
        controls.playGuitarRiff();
        return true;
      }
      if (inside2(controls.tvBox, x, y) && (hit("mountain-screen", x, y, unit2) || hit("media-console", x, y, unit2))) {
        controls.toggleLoungeTv();
        return true;
      }
      return false;
    },
    resize(left2, top2, unit2) {
      for (const { el, box: [l, t, r, b] } of buttons) Object.assign(el.style, {
        left: left2 + l * unit2 + "px",
        top: top2 + t * unit2 + "px",
        width: (r - l) * unit2 + "px",
        height: (b - t) * unit2 + "px"
      });
    },
    snapshot() {
      return { power: stage.dataset.loungeTv, playing: stage.dataset.loungeRiff === "playing" };
    }
  };
}

// labs/world/lounge-cat.js
var clamp7 = (x) => Math.max(0, Math.min(1, x));
var smooth5 = (x) => {
  x = clamp7(x);
  return x * x * (3 - 2 * x);
};
var arc = (from, to, p) => from + (to - from) * p;
var angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
var seatKind = (s) => s.kitchenStool != null ? "stool" : s.greenhouse ? "greenhouse" : s.beanbag ? "beanbag" : "sofa";
function createLoungeCat(box) {
  let transition = null, pose = null, seat2 = null, bagRelease = null, lastTime = 0;
  const stools = createStoolPressure();
  function sample(t) {
    lastTime = t;
    if (!transition) return pose;
    const q = transition, k = clamp7((t - q.start) / q.duration);
    if (q.kind === "wii") {
      const elapsed = Math.max(0, t - q.start), w = wiiPose(q.from, q.to, q.heading, seat2.dir, elapsed);
      pose = {
        point: w.point,
        heading: w.heading,
        scale: [1, 1],
        seated: w.seated,
        side: seat2.side,
        seatPoint: [seat2.x, seat2.y],
        seatKind: "beanbag",
        pet: false,
        pressure: w.pressure,
        kind: w.seated ? "seated" : "loading",
        petAge: 0,
        wii: { ...w, start: q.start }
      };
      return pose;
    }
    if (seat2.greenhouse) {
      const landing = q.kind === "landing";
      const p = landing ? smooth5(k) : smooth5((k - 0.15) / 0.85);
      const squash = landing ? Math.sin(Math.PI * smooth5(Math.max(0, (k - 0.7) / 0.3))) : k < 0.24 ? Math.sin(Math.PI * k / 0.24) : 0;
      const release = Math.sin(Math.PI * p), front = Math.sign(q.to[0] - q.from[0]) || 1;
      pose = {
        point: [
          arc(q.from[0], q.to[0], p) + (landing ? 0 : front * 3.5 * release),
          arc(q.from[1], q.to[1], p) + (landing ? -9 * release + 2 * squash : 3.6 * squash + release * (10 * (1 - p) - 7 * p))
        ],
        heading: q.heading + angleDelta(q.heading, landing ? seat2.dir : q.targetHeading) * p,
        scale: [1 + 0.067 * squash - 0.033 * release, 1 - 0.075 * squash + 0.064 * release],
        seated: landing ? k >= 0.7 : k < 0.18,
        side: seat2.side,
        seatPoint: [seat2.x, seat2.y],
        seatKind: "greenhouse",
        pet: false,
        pressure: landing ? k : 1 - k,
        kind: landing ? k === 1 ? "seated" : "landing" : "departing",
        petAge: 0
      };
      if (k === 1) {
        transition = null;
        if (landing) {
          pose.point = q.to.slice();
          pose.heading = seat2.dir;
          pose.scale = [1, 1];
        } else {
          seat2 = null;
          pose = null;
        }
      }
      return pose;
    }
    if (q.kind === "landing") {
      const landing = seat2.kitchenStool != null ? 0.78 : seat2.beanbag ? 0.73 : 0.69;
      const p = smooth5(Math.min(k / landing, 1));
      const lift = q.lift * Math.sin(Math.PI * p);
      const squash = k >= landing ? Math.sin((k - landing) / (1 - landing) * Math.PI) : 0;
      pose = {
        point: [arc(q.from[0], q.to[0], p), arc(q.from[1], q.to[1], p) - lift + 2.1 * squash],
        heading: q.heading + angleDelta(q.heading, seat2.dir) * smooth5(k / 0.72),
        scale: [1 + 0.065 * squash, 1 - 0.075 * squash],
        seated: p >= 0.99,
        side: seat2.side,
        seatPoint: [seat2.x, seat2.y],
        seatKind: seatKind(seat2),
        pet: seat2.pet,
        pressure: k,
        kind: k === 1 ? seat2.pet ? "petting" : "seated" : "landing",
        petAge: Math.max(0, t - q.start - q.duration)
      };
      if (k === 1) {
        transition = null;
        pose.point = q.to.slice();
        pose.heading = seat2.dir;
        pose.scale = [1, 1];
      }
    } else {
      const p = smooth5((k - 0.13) / 0.87), squash = k < 0.16 ? Math.sin(Math.PI * k / 0.16) : 0;
      pose = {
        point: [arc(q.from[0], q.to[0], p), arc(q.from[1], q.to[1], p) - (seat2.beanbag || seat2.kitchenStool != null ? 18 : 23) * Math.sin(Math.PI * p) + 3 * squash],
        heading: q.heading + angleDelta(q.heading, q.targetHeading) * p,
        scale: [1 + 0.075 * squash - 0.035 * Math.sin(Math.PI * p), 1 - 0.09 * squash + 0.055 * Math.sin(Math.PI * p)],
        seated: k < 0.16,
        side: seat2.side,
        seatPoint: [seat2.x, seat2.y],
        seatKind: seatKind(seat2),
        pet: seat2.pet,
        pressure: 1 - k,
        kind: "departing",
        petAge: 0
      };
      if (k === 1) {
        transition = null;
        seat2 = null;
        pose = null;
      }
    }
    return pose;
  }
  function compress(t) {
    if (seat2?.beanbag && pose?.kind !== "departing" && pose?.kind !== "loading") {
      const k = seat2.still ? 0 : pose?.pressure ?? 0;
      const q2 = clamp7((k - 0.73) / 0.27);
      return 1.6 * smooth5(q2 / 0.42) - 0.6 * smooth5((q2 - 0.42) / 0.58);
    }
    if (!bagRelease) return 0;
    const q = clamp7((t - bagRelease.start) / 0.42);
    return bagRelease.from * (1 - smooth5(q));
  }
  function sitAt(place, point, heading2, t, still = false, forcePet = false, fromPoint = point) {
    const before = sample(t);
    const pet = forcePet || !!place.sofa && place.x >= 406 && place.x <= 507;
    const side = place.x < box[0] + box[2] / 2 ? "left" : "right";
    if (seat2?.kitchenStool != null && seat2.kitchenStool === place.kitchenStool && pose?.kind !== "departing") return false;
    if (seat2?.greenhouse && place.greenhouse && pose?.kind !== "departing") return false;
    if (seat2?.beanbag && !seat2.wii && place.beanbag && pose?.kind !== "departing") return false;
    if (seat2?.sofa && place.sofa && Math.abs(seat2.x - place.x) < 1 && Math.abs(seat2.y - place.y) < 1 && pose?.kind !== "departing") return false;
    if (seat2?.beanbag && !place.beanbag) bagRelease = { from: compress(t), start: t };
    if (place.kitchenStool != null) stools.start(place.kitchenStool, t, still);
    else stools.release(t);
    seat2 = { ...place, side, pet, anchor: point.slice(), directCat: forcePet };
    const from = before?.point ?? fromPoint, to = [place.x, place.y + (place.beanbag ? 1.6 : place.greenhouse || place.kitchenStool != null ? 0 : 4)], span = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (still) {
      transition = null;
      pose = { point: to, heading: place.dir, scale: [1, 1], seated: true, side, seatPoint: [place.x, place.y], seatKind: seatKind(place), pet, pressure: 0, kind: pet ? "petting" : "seated", petAge: 0 };
      return true;
    }
    transition = {
      kind: "landing",
      start: t,
      duration: place.kitchenStool != null ? 0.44 : place.greenhouse ? 0.31 : place.beanbag ? (360 + Math.min(155, span * 0.63)) / 1e3 : (640 + Math.min(220, span * 1.05)) / 1e3,
      from: from.slice(),
      to,
      heading: before?.heading ?? heading2,
      lift: place.kitchenStool != null ? 12 : place.beanbag ? Math.min(16, 9 + span * 0.043) : Math.min(22, 11 + span * 0.09)
    };
    sample(t);
    return true;
  }
  return {
    sit(point, heading2, t, still = false) {
      const side = point[0] < box[0] + box[2] / 2 ? "left" : "right";
      if (seat2?.pet && seat2.side === side && pose?.kind !== "departing") return false;
      const place = cushionAt(side === "right" ? 494 : 412, side === "right" ? 385 : 402);
      return sitAt(place, point, heading2, t, still, true);
    },
    sitAt,
    startWii(point, heading2, t, still = false) {
      const before = sample(t);
      if (seat2?.wii && pose?.kind !== "departing") return false;
      if (seat2?.beanbag) bagRelease = { from: compress(t), start: t };
      stools.release(t);
      seat2 = { ...beanbagSeat, wii: true, pet: false, side: "left", anchor: point.slice(), still };
      const to = [seat2.x, seat2.y + 1.6];
      transition = {
        kind: "wii",
        start: still ? t - wiiTiming.ready : t,
        duration: Infinity,
        from: before?.point.slice() ?? point.slice(),
        to,
        heading: before?.heading ?? heading2
      };
      if (still) {
        sample(t);
        pose.pressure = 0;
      } else sample(t);
      return true;
    },
    wiiState(t) {
      if (!seat2?.wii || pose?.kind === "departing") return null;
      const start2 = transition?.start;
      if (start2 == null) return null;
      const elapsed = t - start2;
      return {
        start: start2,
        phase: pose?.wii?.phase,
        bootAt: elapsed >= wiiTiming.boot ? start2 + wiiTiming.boot : null,
        readyAt: start2 + wiiTiming.ready,
        playing: elapsed >= wiiTiming.seat
      };
    },
    stoolPressure(t, still) {
      return stools.read(t, still);
    },
    bagScale(t) {
      const p = compress(t);
      return [1 + 0.047 * p, 1 - 0.06 * p];
    },
    move(point, t, still = false) {
      if (!pose) return;
      if (transition?.kind === "departing") {
        transition.to = point.slice();
        return;
      }
      if (seat2.wii && Math.hypot(point[0] - seat2.anchor[0], point[1] - seat2.anchor[1]) < 18) return;
      if (seat2.sofa && !seat2.directCat) {
        if (Math.hypot(point[0] - seat2.anchor[0], point[1] - seat2.anchor[1]) < 18) return;
      } else if (point[0] >= seat2.area[0] - 5 && point[0] <= seat2.area[2] + 5 && point[1] >= seat2.area[1] - 5 && point[1] <= seat2.area[3] + 5) return;
      const p = sample(t);
      if (!p) return;
      if (seat2.beanbag) bagRelease = { from: compress(t), start: t };
      stools.release(t);
      if (still) {
        transition = pose = seat2 = bagRelease = null;
        return;
      }
      const dx = point[0] - p.point[0], dy = point[1] - p.point[1];
      transition = { kind: "departing", start: t, duration: seat2.greenhouse ? 0.66 : seat2.beanbag || seat2.kitchenStool != null ? 0.48 : 0.52, from: p.point.slice(), to: point.slice(), heading: p.heading, targetHeading: Math.atan2(dy, dx) };
    },
    update(t) {
      const p = sample(t);
      if (p?.kind === "petting") p.petAge = Math.max(0, t - (seat2.settledAt ?? (seat2.settledAt = t)));
      return p;
    },
    leave() {
      stools.release(lastTime);
      transition = pose = seat2 = bagRelease = null;
    }
  };
}
var glovePath = "M-3.3 1.2Q-3.6-.3-2.3-1.1L-.65-1Q.6-2.4 1.7-2.15Q2.6-2 2.2-.95L3.25-.98Q4.5-.4 3.7.55L3 1Q3.8 1.4 3.05 2.15L1.5 2.7-1.6 2.75Q-3 2.5-3.3 1.2Z";
var creases2 = "M.2.2L1-.35M.9 1L1.65 .35";
var heartPath = "M0 1.9C-4-.7-2.9-3.4-1.4-2.6Q-.65-2.4 0-1.45Q.75-2.55 1.7-2.55C3.45-2.55 3.55-.35 0 1.9Z";
function petGeometry(p, box, still) {
  if (p?.kind !== "petting") return null;
  const left2 = p.side === "left", side = left2 ? 1 : -1, t = p.petAge;
  const phase = t % 1.08 / 1.08, reach = still ? 1 : smooth5(t / 0.315);
  const brush = smooth5(phase / 0.64) - smooth5((phase - 0.69) / 0.31), release = smooth5((phase - 0.64) / 0.1) * (1 - smooth5((phase - 0.82) / 0.18));
  const turn = p.heading + Math.PI / 2, baseX = side * 8.2, baseY = 5.2;
  const ax = p.point[0] + baseX * Math.cos(turn) - baseY * Math.sin(turn);
  const ay = p.point[1] - 18 + baseX * Math.sin(turn) + baseY * Math.cos(turn);
  const tx = box[0] + box[2] * (left2 ? 0.47 : 0.68), ty = box[1] + box[3] * (left2 ? 0.4 : 0.33) - 1.2;
  const x = arc(ax, tx, reach) + (still ? 0 : side * 6 * (brush - 0.42) * reach);
  const y = arc(ay, ty, reach) - (still ? 0 : 2.8 * release + 1.15 * Math.sin(Math.PI * reach));
  return { ax, ay, x, y, tx, ty, side, reach, release, heart: (t % 3.24 - 1.35) / 0.81, still };
}
function paintPetArm(g, p) {
  if (!p || !p.reach) return;
  g.save();
  g.lineCap = "round";
  g.lineWidth = 1.7;
  g.strokeStyle = "#261d2e";
  g.beginPath();
  g.moveTo(p.ax, p.ay);
  g.quadraticCurveTo(arc(p.ax, p.x, 0.51), p.ay + 2.8 * p.reach - p.release, p.x - p.side * 1.5 * p.reach, p.y);
  g.stroke();
  g.restore();
}
var glove;
var lines;
var heart;
function paintPetGlove(g, p) {
  if (!p || !p.reach) return;
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.side * (7 - 7 * p.release) * Math.PI / 180);
  g.scale(p.side * p.reach, p.reach);
  g.fillStyle = "#fff6e7";
  g.strokeStyle = "#39283a";
  g.lineWidth = 0.74;
  glove ??= new Path2D(glovePath);
  g.fill(glove);
  g.stroke(glove);
  g.strokeStyle = "#ad9698";
  g.lineWidth = 0.45;
  lines ??= new Path2D(creases2);
  g.stroke(lines);
  g.restore();
  if (!p.still && p.heart > 0 && p.heart < 1) {
    g.save();
    g.translate(p.tx + 3 * p.heart, p.ty - 5 - 12 * p.heart);
    g.scale(0.78, 0.78);
    g.globalAlpha = 0.65 * Math.sin(Math.PI * p.heart);
    g.fillStyle = "#f7aec0";
    g.strokeStyle = "#7b4e69";
    g.lineWidth = 0.65;
    heart ??= new Path2D(heartPath);
    g.fill(heart);
    g.stroke(heart);
    g.restore();
  }
}

// labs/world/frame-queue.js
function createWorldFrameQueue(report = (error) => globalThis.reportError ? globalThis.reportError(error) : console.error(error)) {
  let next = 1, pending = /* @__PURE__ */ new Map(), active = null;
  return {
    request(fn) {
      const id = next++;
      pending.set(id, fn);
      return id;
    },
    cancel(id) {
      pending.delete(id);
      active?.delete(id);
    },
    flush(time) {
      active = pending;
      pending = /* @__PURE__ */ new Map();
      try {
        for (const [id, fn] of active) {
          active.delete(id);
          try {
            fn(time);
          } catch (error) {
            report(error);
          }
        }
      } finally {
        active = null;
      }
    },
    get size() {
      return pending.size;
    }
  };
}

// src/engine/render/scene-v2/profile.js
var sharp = Object.freeze({ backend: "gpu", hz: 60, scope: "full", sharpGpu: true, nativeFlow: true, maxPixels: 25e5 });
var sharpLab = Object.freeze({ ...sharp, allowSoftwareGpu: true });
var composite = Object.freeze({ ...sharp, directComposites: true, snapNativeGeometry: true, preferCanvasKitchen: true, splitSharpSetup: true, trustInitialGeometry: true, clipImmutableAlpha: true, cropImmutableAlpha: true });
var compositeLab = Object.freeze({ ...composite, allowSoftwareGpu: true });
var croppedLab = compositeLab;
var profiles = Object.freeze({
  // These opt-in profiles share exactly one renderer and scene. Lab
  // variants permit software GL for reproducible correctness experiments;
  // none changes the native production default or uses OS-specific logic.
  "scene-v2-sharp-gpu": sharp,
  "scene-v2-sharp-gpu-lab": sharpLab,
  "scene-v2-sharp-gpu-composite": composite,
  "scene-v2-sharp-gpu-composite-lab": compositeLab,
  "scene-v2-sharp-gpu-static-candidate": { ...composite, reuseGpuResize: true, monitorPatches: true, staticCandidate: true },
  "scene-v2-sharp-gpu-static-aligned": { ...composite, reuseGpuResize: true, monitorPatches: true, staticCandidate: true, staticPixelAligned: true },
  "scene-v2-sharp-gpu-static-release": { ...composite, reuseGpuResize: true, monitorPatches: true, staticCandidate: true, staticPixelAligned: true, platformSafeStatic: true, gpuPrimeBudget: true, gpuShadowCrop: true },
  "scene-v2-sharp-gpu-static-release-lab": { ...compositeLab, reuseGpuResize: true, monitorPatches: true, staticCandidate: true, staticPixelAligned: true, platformSafeStatic: true, gpuPrimeBudget: true, gpuShadowCrop: true },
  // Intentional static native route: same artwork, hit targets and clocks,
  // no WebGL probe, source-registry traversal, or second scene texture atlas.
  "scene-v2-static-native": { ...composite, backend: "native", nativeStatic: true, staticPixelAligned: true },
  // Opt-in shared decoded-body atlas views: no startup bitmap crop burst.
  "scene-v2-static-native-atlas-view": { ...composite, backend: "native", nativeStatic: true, staticPixelAligned: true, nativeAtlasViews: true, verifiedStaticSampling: true },
  "scene-v2-sharp-gpu-static-balanced": { ...composite, reuseGpuResize: true, monitorPatches: true, staticPixelAligned: true, gpuPrimeBudget: true, gpuShadowCrop: true },
  "scene-v2-sharp-gpu-static-balanced-lab": { ...compositeLab, reuseGpuResize: true, monitorPatches: true, staticPixelAligned: true, gpuPrimeBudget: true, gpuShadowCrop: true },
  "scene-v2-sharp-gpu-static-world": { ...composite, reuseGpuResize: true, monitorPatches: true, staticPixelAligned: true, gpuPrimeBudget: true, gpuShadowCrop: true, gpuLiveStaticWorld: true, retainedGatewayIvy: true },
  "scene-v2-sharp-gpu-static-world-lab": { ...compositeLab, reuseGpuResize: true, monitorPatches: true, staticPixelAligned: true, gpuPrimeBudget: true, gpuShadowCrop: true, gpuLiveStaticWorld: true, retainedGatewayIvy: true },
  "scene-v2-sharp-gpu-live-world": { ...composite, reuseGpuResize: true, monitorPatches: true, staticPixelAligned: true, gpuPrimeBudget: true, gpuShadowCrop: true, gpuLiveStaticWorld: true },
  "scene-v2-sharp-gpu-live-world-lab": { ...compositeLab, reuseGpuResize: true, monitorPatches: true, staticPixelAligned: true, gpuPrimeBudget: true, gpuShadowCrop: true, gpuLiveStaticWorld: true },
  "scene-v2-sharp-gpu-crop-lab": croppedLab,
  "scene-v2-sharp-gpu-snap-lab": { ...sharpLab, snapNativeGeometry: true },
  "scene-v2-sharp-gpu-native-snap-lab": { ...sharpLab, maxPixels: 8e6, maxEdge: 4096, snapNativeGeometry: true },
  "scene-v2-sharp-gpu-native-lab": { ...sharpLab, maxPixels: 8e6, maxEdge: 4096 },
  "scene-v2": { width: 960, backend: "auto", hz: 30 },
  "scene-v2-gpu": { width: 960, backend: "gpu", hz: 30 },
  "scene-v2-2d": { width: 960, backend: "2d", hz: 30 },
  "scene-v2-hd": { width: 1280, backend: "auto", hz: 30 },
  "scene-v2-fast": { width: 960, backend: "auto", hz: 60 },
  "scene-v2-lean": { width: 800, backend: "auto", hz: 20, roomHz: 20, ambientFactor: 2, kitchenHz: 15 },
  "scene-v2-lean-2d": { width: 800, backend: "2d", hz: 20, roomHz: 20, ambientFactor: 2, kitchenHz: 15 },
  "scene-v2-ceiling": { width: 960, backend: "2d", hz: 10, roomHz: 15, ambientFactor: 4, kitchenHz: 10, ceiling: true },
  "scene-v2-full": { width: 960, backend: "auto", hz: 30, roomHz: 30, kitchenHz: 20, scope: "full" },
  "scene-v2-full-gpu": { width: 960, backend: "gpu", hz: 30, roomHz: 30, kitchenHz: 20, scope: "full" },
  "scene-v2-full-2d": { width: 960, backend: "2d", hz: 30, roomHz: 30, kitchenHz: 20, scope: "full" },
  "scene-v2-full-lean": { width: 800, backend: "auto", hz: 20, roomHz: 20, ambientFactor: 2, kitchenHz: 15, scope: "full" },
  "scene-v2-full-lean-2d": { width: 800, backend: "2d", hz: 20, roomHz: 20, ambientFactor: 2, kitchenHz: 15, scope: "full" },
  "scene-v2-priority-2d": { width: 800, backend: "2d", hz: 20, roomHz: 20, ambientFactor: 3, kitchenHz: 15, priority: true },
  "scene-v2-full-priority": { width: 800, backend: "auto", hz: 20, roomHz: 20, ambientFactor: 3, kitchenHz: 15, scope: "full", priority: true },
  "scene-v2-full-priority-2d": { width: 800, backend: "2d", hz: 20, roomHz: 20, ambientFactor: 3, kitchenHz: 15, scope: "full", priority: true },
  "scene-v2-responsive-2d": { width: 800, backend: "2d", hz: 15, roomHz: 15, ambientFactor: 4, kitchenHz: 8, priority: true, holdMs: 1500, maxAmbient: 2, freezeAmbientOnMove: true, fastDepth: true },
  "scene-v2-full-responsive": { width: 800, backend: "auto", hz: 15, roomHz: 15, ambientFactor: 4, kitchenHz: 8, scope: "full", priority: true, holdMs: 1500, maxAmbient: 2, freezeAmbientOnMove: true, nativeFlow: true, fastDepth: true },
  "scene-v2-full-responsive-2d": { width: 800, backend: "2d", hz: 15, roomHz: 15, ambientFactor: 4, kitchenHz: 8, scope: "full", priority: true, holdMs: 1500, maxAmbient: 2, freezeAmbientOnMove: true, nativeFlow: true, fastDepth: true, progressiveStartup: true, ambientContinuity: true }
});
var isSceneV2 = (mode2) => Object.hasOwn(profiles, mode2);

// src/engine/animation/frame-dispatcher.js
function createFrameDispatcher({ request, cancel, report = () => {
}, afterFrame = () => {
} }) {
  let next = 1, handle = null, active = null, pending = /* @__PURE__ */ new Map();
  const stats2 = { requested: 0, delivered: 0, nativeFrames: 0, cancelled: 0, peakCallbacks: 0 };
  function wake() {
    if (handle === null && active === null && pending.size) handle = request(dispatch);
  }
  function dispatch(time) {
    handle = null;
    active = pending;
    pending = /* @__PURE__ */ new Map();
    stats2.nativeFrames++;
    stats2.peakCallbacks = Math.max(stats2.peakCallbacks, active.size);
    try {
      for (const [id, fn] of active) {
        active.delete(id);
        stats2.delivered++;
        try {
          fn(time);
        } catch (error) {
          try {
            report(error);
          } catch {
          }
        }
      }
      try {
        afterFrame(time);
      } catch (error) {
        try {
          report(error);
        } catch {
        }
      }
    } finally {
      active = null;
      wake();
    }
  }
  return {
    request(fn) {
      if (typeof fn !== "function") throw new TypeError("Invalid animation frame callback");
      const id = next++;
      pending.set(id, fn);
      stats2.requested++;
      wake();
      return id;
    },
    cancel(id) {
      if (pending.delete(id) || active?.delete(id)) stats2.cancelled++;
      if (!pending.size && handle !== null) {
        cancel(handle);
        handle = null;
      }
    },
    stats: () => ({ ...stats2, pending: pending.size, active: active?.size ?? 0 })
  };
}
var shared = runtimeOptions.batch === "shared-frame" || isSceneV2(runtimeOptions.batch);
var finalizers = /* @__PURE__ */ new Set();
var dispatcher = createFrameDispatcher({
  request: (fn) => globalThis.requestAnimationFrame(fn),
  cancel: (id) => globalThis.cancelAnimationFrame(id),
  afterFrame: (time) => {
    for (const fn of finalizers) fn(time);
  },
  report: (error) => {
    if (globalThis.reportError) globalThis.reportError(error);
    else setTimeout(() => {
      throw error;
    }, 0);
  }
});
function requestSceneFrame(fn) {
  return shared ? dispatcher.request(fn) : globalThis.requestAnimationFrame(fn);
}
function cancelSceneFrame(id) {
  if (shared) dispatcher.cancel(id);
  else globalThis.cancelAnimationFrame(id);
}

// src/ui/daily-dive-view.js
var DIVE_RECEDING_MS = 220;
var games = [
  ["krill", "Krillion", "https://krillion.io/", "krillion.png"],
  ["map", "Worldle", "https://worldle.teuteuf.fr/", "worldle.png"],
  ["globe", "Globle", "https://globle-game.com/", "globle.svg"],
  ["note", "Mario Heardle", "https://ninjigalaxy.github.io/mario-heardle/", "mario-heardle.svg"]
];
function renderDailyDive(shadow, resolveAsset = assetUrl) {
  const ripples = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3c-2 3-4 5-4 7a4 4 0 0 0 8 0c0-2-2-4-4-7ZM6 14c-2 1-3 2-3 3 0 2 4 3 9 3s9-1 9-3c0-1-1-2-3-3m-11 2c1 1 3 1 5 1s4 0 5-1"/></svg>';
  const surface = `<svg class="water-sheet" viewBox="0 0 460 310" preserveAspectRatio="none" aria-hidden="true" focusable="false">
 <defs>
  <linearGradient id="splash-pool" x1=".1" x2=".65" y1="0" y2="1">
   <stop stop-color="#64c8d4" stop-opacity=".93"/><stop offset=".22" stop-color="#29839c" stop-opacity=".96"/>
   <stop offset=".51" stop-color="#1b526e" stop-opacity=".985"/><stop offset=".84" stop-color="#11364f" stop-opacity=".985"/>
   <stop offset="1" stop-color="#29798c" stop-opacity=".96"/>
  </linearGradient>
  <linearGradient id="splash-rim" x1="0" x2="1" y1=".05" y2=".92">
   <stop stop-color="#7bdee2"/><stop offset=".24" stop-color="#e6fff7"/>
   <stop offset=".51" stop-color="#80d8e5"/><stop offset=".73" stop-color="#bffcef"/><stop offset="1" stop-color="#61aebe"/>
  </linearGradient>
  <linearGradient id="splash-drops" x1=".03" x2=".7" y1="0" y2="1">
   <stop stop-color="#ddfff6"/><stop offset=".38" stop-color="#91e4eb"/><stop offset="1" stop-color="#4098b8"/>
  </linearGradient>
  <path id="splash-outline" d="
   M7 180C15 153 22 119 16 99C12 81 3 74 3 64C4 54 12 57 19 66C33 83 38 79 34 63
   C30 47 16 25 25 12C34 0 45 24 57 35C75 52 92 57 88 36C86 22 93 9 103 11C116 12 112 38 126 49
   C141 62 155 53 166 45C177 37 181 19 193 20C207 22 199 43 214 53C228 63 251 63 274 55
   C299 46 314 33 328 20C342 9 362 2 369 12C376 23 355 30 358 45C360 59 378 51 393 32
   C402 18 417 11 423 20C430 32 410 49 415 64C422 80 437 59 447 64C459 70 447 83 442 98
   C435 118 451 137 451 165C452 183 442 210 452 229C459 243 468 250 456 257C448 263 438 250 431 258
   C422 270 408 282 390 283C369 283 358 278 350 286C345 292 353 298 342 302C330 306 325 295 312 297
   C288 299 273 307 253 302C222 291 212 299 195 301C166 305 158 290 136 291C108 285 85 302 66 287
   C48 271 40 281 30 285C18 290 14 283 22 272C27 264 32 261 26 249C18 233 3 226 4 209
   C6 195 2 195 7 180Z"/>
  <clipPath id="splash-cut"><use href="#splash-outline"/></clipPath>
 </defs>
 <use href="#splash-outline" fill="url(#splash-pool)" stroke="#153b54" stroke-width="4" vector-effect="non-scaling-stroke"/>
 <use href="#splash-outline" fill="none" stroke="url(#splash-rim)" stroke-width="1.55" vector-effect="non-scaling-stroke"/>
 <g clip-path="url(#splash-cut)" fill="none" stroke-linecap="round">
  <path d="M20 24C26 36 31 60 48 73C75 94 93 67 89 46M97 21C103 39 98 52 118 64C141 76 175 58 187 32M321 30C303 49 280 62 258 66M359 16C341 30 332 57 357 64C379 70 397 45 411 24M442 75C427 87 427 99 437 126" stroke="#dcfff5" stroke-width="2.4" opacity=".83"/>
  <path d="M-8 106C22 113 46 86 58 85C83 86 97 79 113 73C146 80 162 69 189 59S226 76 262 76 329 61 351 68 403 70 437 95 465 103 470 97" stroke="#b4faff" stroke-width="3.6" opacity=".34"/>
  <path d="M18 144C22 125 31 117 44 114M25 190C20 212 31 250 64 264M418 143C428 171 419 182 427 193M418 253C400 274 386 267 369 269" stroke="#b4f5ec" stroke-width="2" opacity=".47"/>
  <path d="M-8 238C31 261 51 259 81 271S124 282 157 276S222 277 255 286S300 282 320 282S373 263 397 267S432 260 466 230" stroke="#70cee1" stroke-width="6.2" opacity=".33"/>
  <path d="M19 256C42 266 71 273 100 280S147 279 165 282S193 291 224 286S260 294 300 291S354 276 383 279S421 264 440 251" stroke="#c7fff5" stroke-width="1.6" opacity=".56"/>
 </g>
 <g class="splash-spray" fill="url(#splash-drops)" stroke="#c9fff3" stroke-width="1.08">
  <path d="M62 22C51 16 41 2 48-4C55-9 64 3 66 15C68 20 67 23 62 22Z"/>
  <path d="M76 11C68 8 65-3 70-5C75-7 81 2 80 8C80 11 78 12 76 11Z" opacity=".75"/>
  <path d="M8 45C2 43-3 34 1 31C6 29 13 38 12 42C12 45 10 46 8 45Z"/>
  <path d="M295 25C291 21 300 9 311 6C321 3 323 9 315 14C307 18 300 28 295 25Z"/>
  <path d="M397 7C394 3 402-5 411-7C417-8 418-4 413 0C407 4 400 11 397 7Z" opacity=".84"/>
  <path d="M442 46C441 41 450 31 458 32C463 32 464 37 459 39C452 42 444 52 442 46Z"/>
  <path d="M454 274C456 267 465 262 468 268C471 273 460 280 455 279C453 279 453 277 454 274Z" opacity=".85"/>
  <path d="M77 306C70 306 67 311 70 314C74 318 81 312 83 309C84 307 81 306 77 306Z" opacity=".7"/>
  <circle cx="119" cy="23" r="2.7" opacity=".76"/><circle cx="430" cy="8" r="3" opacity=".78"/>
  <circle cx="7" cy="266" r="2.4" opacity=".8"/><circle cx="440" cy="295" r="2.2" opacity=".74"/>
 </g>
</svg>`;
  shadow.innerHTML = `<style>
 :host,*{-webkit-user-select:none;user-select:none}
 :host{--cream:#fff2cd;--aqua:#b4eee7;--dive-recede:${DIVE_RECEDING_MS}ms;--dive-recede-ease:ease-out;color:var(--cream);font:500 14px/1.4 system-ui,sans-serif}
 *,*::after,*::before{box-sizing:border-box}
 [hidden]{display:none!important}
 button,a{font:inherit;cursor:pointer}
 button:focus-visible,a:focus-visible{outline:2px solid #ddfff1;outline-offset:3px}
 .trigger{pointer-events:auto;position:absolute;left:9.5%;top:89.3%;width:12.1%;height:21.4%;
  min-height:44px;min-width:44px;transform:translate(-50%,-50%);border:0;border-radius:45%;
  color:var(--cream);background:transparent;display:grid;place-items:center;padding:0;touch-action:manipulation}
 .tail{position:absolute;left:3.45%;top:100%;width:12.1%;height:max(0px,calc(50dvh - 50%));pointer-events:auto;cursor:pointer;touch-action:manipulation}
 .trigger span{position:relative;display:grid;justify-items:center;gap:0;color:#e4fff9;
  opacity:.62;transform:translateY(0);transition:opacity var(--dive-recede) var(--dive-recede-ease),transform var(--dive-recede) var(--dive-recede-ease);text-shadow:0 1px 3px #143c77,0 0 5px #143c77;
  letter-spacing:.065em;font-size:clamp(9px,1.05vw,12px);font-weight:650;line-height:1.06;white-space:nowrap}
 .trigger:focus-visible{outline:none}
 .trigger:focus-visible span{text-decoration:underline;text-underline-offset:3px}
 .trigger svg{width:1.5em;height:1.5em;color:#d2fff6}
 .trigger:hover span,.trigger:focus-visible span,.trigger[aria-expanded="true"] span{opacity:1;transform:translateY(-2px)}
 /* Recede together with the panel while the modal is still semantically open. */
 .trigger[data-receding] span,
 .trigger[data-pointer-return]:not(:hover):not([aria-expanded="true"]) span{
  opacity:.62;transform:translateY(0);text-decoration:none
 }
 dialog{pointer-events:auto;position:fixed;inset:auto auto var(--bottom,1.25rem) var(--left,1.25rem);margin:0;
  isolation:isolate;width:min(478px,calc(100vw - 18px));max-width:none;max-height:none;
  overflow:visible;color:#eafff9;padding:0;border:none;background:transparent}
 .scene-spray{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0}
 .scene-drop,.scene-ripple{position:absolute;display:block;opacity:0;left:var(--x);top:var(--y)}
 .scene-drop{width:var(--size);height:calc(var(--size) * 1.55);margin:calc(var(--size) * -.75) 0 0 calc(var(--size) * -.5);
  border-radius:74% 34% 70% 49% / 83% 51% 55% 31%;
  background:radial-gradient(ellipse at 36% 24%,#f7ffff 0%,#cafff1 14%,#82dcf4a6 34%,#3ca8d26e 67%,#166a988f 100%);
  box-shadow:inset 0 0 0 1px #d0ffff66,0 1px 3px #123f68ac;
 }
 dialog.splash-live .scene-drop{animation:scene-bead var(--flight) var(--delay) linear both}
 .scene-ripple{width:var(--ring);height:var(--ring);margin:calc(var(--ring) * -.5) 0 0 calc(var(--ring) * -.5);
  border-radius:50%;border:1.5px solid #bbfaffb8;box-shadow:0 0 3px #4ba9d480,inset 0 0 2px #e0fff388;
 }
 dialog.splash-live .scene-ripple{animation:scene-ring .84s var(--delay) ease-out both}
 @keyframes scene-bead{
  0%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--tilt)) scale(.28,1.35)}
  8%{opacity:.88}
  20%{transform:translate(var(--arc-x1),var(--arc-y1)) rotate(var(--tilt)) scale(.53,1.28)}
  40%{opacity:.94;transform:translate(var(--arc-x2),var(--arc-y2)) rotate(var(--tilt)) scale(.76,1.15)}
  55%{transform:translate(var(--arc-x3),var(--arc-y3)) rotate(var(--tilt)) scale(.94,.99)}
  72%{opacity:.86;transform:translate(0,0) rotate(var(--tilt)) scale(1.04,.81)}
  85%{opacity:.55;transform:translate(0,6px) rotate(var(--tilt)) scale(.83,.97)}
  100%{opacity:0;transform:translate(0,17px) rotate(var(--tilt)) scale(.66,1.09)}
 }
 @keyframes scene-ring{
  0%{opacity:0;transform:scale(.13,.075)}
  16%{opacity:.73}
  72%{opacity:.31}
  100%{opacity:0;transform:scale(1,.52)}
 }
 .dive-panel{position:relative;z-index:1;padding:43px 31px 29px}
 .water-sheet{position:absolute;inset:-13px -1px -4px;width:calc(100% + 2px);height:calc(100% + 17px);z-index:-1;pointer-events:none;overflow:visible;filter:drop-shadow(0 12px 13px #0c1e33a6)}
 dialog.splash-live:not(.settled) .dive-panel{
  transform-origin:var(--source-x) var(--source-y);animation:resurface 650ms cubic-bezier(.26,.54,.34,1) both}
 dialog.splash-live:not(.settled) :is(header,nav){animation:read-splash 650ms ease-out both}
 dialog::backdrop{background:radial-gradient(ellipse at 18% 85%,#123b4d26,#07152252 72%)}
 dialog.splash-live:not(.settled)::backdrop{animation:shade-splash 650ms ease-out both}
 dialog.settled :is(.dive-panel,.scene-spray),dialog.settled::backdrop{
  opacity:1;transition:opacity var(--dive-recede) var(--dive-recede-ease)
 }
 dialog.settled .dive-panel{translate:0 0;transition:opacity var(--dive-recede) var(--dive-recede-ease),translate var(--dive-recede) var(--dive-recede-ease)}
 dialog.settled.receding :is(.dive-panel,.scene-spray),dialog.settled.receding::backdrop{opacity:0}
 dialog.settled.receding .dive-panel{translate:0 7px}
 @keyframes resurface{
  from{transform:scale(.065,.085)}
  to{transform:scale(1)}
 }
 @keyframes read-splash{0%,23%{opacity:0}75%,100%{opacity:1}}
 @keyframes shade-splash{from{opacity:0}to{opacity:1}}
 header{position:relative;display:flex;align-items:center;min-height:46px;padding:0 0 7px 47px;
  background:radial-gradient(ellipse at 42% 98%,#a2eff257 0%,transparent 65%) bottom left/100% 1px no-repeat}
 .glyph{display:grid;place-items:center;flex:none;
  background:radial-gradient(ellipse at 32% 22%,#b2ffef64,#57c0d05c 35%,#4c9db84a 59%,#1d5f7d92 81%,#9de8ee70 99%);
  border:1px solid #b5fff381;border-radius:57% 43% 52% 48% / 50% 58% 42% 50%;
  box-shadow:inset 1px 1px #e0fef669,inset -1px -2px #4facc962}
 .glyph img{display:block;width:78%;height:78%;object-fit:contain;border-radius:20%}
 h2:focus{outline:none}
 h2{margin:0;font:650 clamp(25px,4.35vw,35px)/1 "DynaPuff","Trebuchet MS",sans-serif;
  letter-spacing:-.018em;color:#d9fffa;filter:drop-shadow(0 2px 0 #194861)}
 @supports (background-clip:text){
  h2{background:linear-gradient(179deg,#f7fff5 22%,#ddfff3 45%,#9ce6eb 90%);background-clip:text;color:transparent}
 }
 @media(forced-colors:active){h2{background:none;color:CanvasText;filter:none}}
 nav{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:9px}
 .game{position:relative;display:flex;align-items:center;gap:9px;min-height:57px;padding:7px 11px;text-decoration:none;color:#f4fff7;
  border:1px solid #8fd8daac;border-radius:23px 17px 23px 18px/27px 26px 24px 26px;
  background:radial-gradient(ellipse at 30% 0%,#78d3e363,transparent 63%),radial-gradient(ellipse at 85% 105%,#6ec4cc6c,transparent 53%),
   linear-gradient(140deg,#22637e,#1f4c67 52%,#265a73);
  box-shadow:inset 1px 1px #d5f8f760,inset -1px -3px #83e6ed22,0 3px 7px #132e4459;
  transition:transform .18s,border-color .18s,filter .18s}
 .game strong{font:530 clamp(12px,1.55vw,14px)/1.17 "DynaPuff","Trebuchet MS",sans-serif;
  letter-spacing:.012em;color:#ecfffa;text-shadow:0 1px 1px #173751}
 .game:nth-child(even){border-radius:18px 24px 17px 22px/24px 29px 25px 26px}
 .game::after{content:'';position:absolute;pointer-events:none;left:12%;top:5px;width:19%;height:3px;border-radius:90% 20% 80% 0%;
  border-top:1px solid #e4fff3a3;rotate:-3deg}
 .game:hover,.game:focus-visible,.game.is-pointed{border-color:#c6fff0;transform:translateY(-2px);filter:brightness(1.12)}
 dialog:not([data-guide-input=mouse]),dialog:not([data-guide-input=mouse])::backdrop{cursor:default!important}
 dialog[data-guide-input=mouse],dialog[data-guide-input=mouse] *{cursor:none!important}
 dialog[data-guide-input=mouse]::backdrop{cursor:none}
 .dive-guide{position:absolute;z-index:2;left:0;top:0;width:52px;height:47px;pointer-events:none}
 .menu-bot{position:absolute;display:block;width:52px;height:47px;overflow:visible;shape-rendering:geometricPrecision}
 .menu-bot .cartoon-arm{fill:none;stroke:#17141c;stroke-width:2.25}
 .menu-bot .cartoon-glove,.menu-bot .glove-cuff{fill:#fffefa;stroke:#17141c;stroke-width:.88}
 .menu-bot .glove-seam{fill:none;stroke:#574c5a;stroke-width:.6}
 .menu-bot .arm-aim,.menu-bot .arm-point{display:none}
 .dive-guide[data-side=left] .arm-left .arm-aim,.dive-guide[data-side=right] .arm-right .arm-aim{display:inline}
 .dive-guide[data-side=left] .arm-left .arm-rest,.dive-guide[data-side=right] .arm-right .arm-rest{display:none}
 .dive-guide[data-side=left] .arm-left .arm-point,.dive-guide[data-side=right] .arm-right .arm-point{display:inline}
 .menu-bot .arm-invite{display:none}
 .dive-guide[data-idle][data-side=left] .arm-left .arm-point,
 .dive-guide[data-idle][data-side=right] .arm-right .arm-point{display:none}
 .dive-guide[data-idle][data-side=left] .arm-left .arm-invite,
 .dive-guide[data-idle][data-side=right] .arm-right .arm-invite{
  display:inline}
 .arm-invite .hand-b{opacity:0}
 .dive-guide[data-idle] .arm-invite .hand-a{animation:invite-hand-a .34s steps(1,end) both}
 .dive-guide[data-idle] .arm-invite .hand-b{animation:invite-hand-b .34s steps(1,end) both}
 @keyframes invite-hand-a{0%{opacity:0}62%,100%{opacity:1}}
 @keyframes invite-hand-b{0%{opacity:1}62%,100%{opacity:0}}
 .glyph{width:31px;height:32px}
 strong{display:block;text-shadow:0 1px #173a55;font-size:14px;line-height:1.12}
 @media(max-width:600px){dialog{inset:auto 0 max(12px,env(safe-area-inset-bottom)) 0;margin-inline:auto}.dive-panel{padding:39px 22px 25px}.water-sheet{inset:-10px -1px -4px;height:calc(100% + 14px)}}
 @media(max-width:450px){.game{padding-inline:9px;gap:7px}.glyph{width:28px;height:29px}}
 @media(max-width:355px){.dive-panel{padding-inline:17px}nav{gap:5px}.glyph{width:24px;height:25px}.game{gap:5px;padding:5px 7px}.game strong{font-size:11px}}
 @media(max-height:335px){
  .dive-panel{padding-block:28px 19px}
  header{min-height:43px;padding-bottom:4px}
  nav{row-gap:6px;margin-top:6px}
  .game{min-height:49px;padding-block:5px}
 }
 @media(max-height:540px) and (max-width:600px){
  dialog{bottom:max(8px,env(safe-area-inset-bottom))}
 }
 @media(max-height:220px){
  .dive-panel{padding-block:21px 16px}
  header{min-height:33px;padding-left:38px}
  h2{font-size:22px}
  .game{min-height:42px}
  .glyph{width:25px;height:25px}
 }

 @media(max-height:190px){
  .dive-panel{padding-block:16px 11px}
  header{min-height:26px;padding-bottom:3px}
  h2{font-size:19px}
  nav{margin-top:4px;gap:4px 9px}
  .game{min-height:34px;padding-block:3px}
  .glyph{width:23px;height:23px}
  .game strong{font-size:12px}
 }

 @media(prefers-reduced-motion:reduce){*,*::before,*::after,dialog::backdrop{animation:none!important;transition:none!important}}
 </style>
 <button class="trigger" type="button" aria-label="Open Daily Dive at the waterfall" aria-expanded="false" aria-haspopup="dialog" aria-controls="dive-menu"><span>${ripples} Daily Dive</span></button>
 <div class="tail" aria-hidden="true"></div>
 <dialog id="dive-menu" aria-labelledby="dive-title"><div class="scene-spray" aria-hidden="true"></div><div class="dive-panel">
  ${surface}
  <header><h2 id="dive-title" tabindex="-1" autofocus>Daily Dive</h2></header>
  <nav aria-label="Daily games">${games.map(([kind, name, url, icon]) => `<a class="game ${kind}" href="${url}" target="_blank" rel="noopener noreferrer"><span class="glyph"><img src="${resolveAsset("game-icons/" + icon)}" alt="" width="24" height="24"></span><strong>${name}</strong></a>`).join("")}</nav>
 </div></dialog>`;
}

// src/ui/daily-dive-guide.js
function createDailyDiveGuide({ stage, menu, choices, tray, onMenuMouse, createAvatar, queueFrame = requestSceneFrame, cancelFrame = cancelSceneFrame }) {
  const guide = document.createElement("span");
  guide.className = "dive-guide";
  guide.hidden = true;
  guide.setAttribute("aria-hidden", "true");
  let facing = stage.playerMenuFacing, guideMountObserver = null;
  let avatar, arrow, head, armRig, frontReach, armGroups, gaze, aimArms, artX = 0, artY = 0, headX = 0, headY = 0, viewHeading = -Math.PI / 2;
  const shoulders = { left: 9.5, right: 20.5 }, shoulderY = 20;
  function ensureGuide() {
    facing = stage.playerMenuFacing;
    if (avatar) return true;
    const playerSVG = createAvatar?.() || document.querySelector("#layered-player .pointer-pal");
    if (!playerSVG) return false;
    guideMountObserver?.disconnect();
    guideMountObserver = null;
    const svgNS = "http://www.w3.org/2000/svg";
    avatar = playerSVG.cloneNode(true);
    avatar.classList.add("menu-bot");
    avatar.removeAttribute("style");
    avatar.setAttribute("viewBox", "-11 -7 52 47");
    arrow = avatar.querySelector(".pointer-arrow");
    arrow.removeAttribute("style");
    head = document.createElementNS(svgNS, "g");
    head.setAttribute("class", "menu-head");
    const face = avatar.querySelector(".pointer-gaze").parentElement;
    face.querySelector(".pointer-hat").parentElement.remove();
    gaze = face.querySelector(".pointer-gaze");
    armRig = document.createElementNS(svgNS, "g");
    armRig.setAttribute("class", "menu-arms");
    const arm = `<g class="arm-rest">
  <path class="cartoon-arm" d="M0 0Q3.2 2.2 4.3 7.3"/>
  <path class="cartoon-glove" d="M2.8 7.2Q2.2 7.9 2.1 8.7L1.5 9.6Q1.1 10.3 2 10.7L3 10.4Q2.9 11.8 3.8 12.1Q4.7 12.4 4.9 11.5Q5.6 12.4 6.2 11.4Q7.2 11.6 7.5 10.8Q8.2 10.4 7.8 9.6Q7.4 8.1 5.6 7.4Z"/>
  <path class="glove-cuff" d="M2.7 7.5 2.9 6.2Q4.5 6 5.7 6.9L5.5 8.1Q4 7.5 2.7 7.5Z"/>
  <path class="glove-seam" d="M3.8 8.8l.1 1M5.1 8.8l.3.9"/>
 </g><g class="arm-aim">
  <path class="cartoon-arm" d="M0 0Q4.1 3.1 7.2 1.6Q8.6 1 10.3 .1"/>
  <g class="arm-point">
   <path class="cartoon-glove" d="M9.5-1.2Q10.4-2.6 12.3-2.4Q13.4-2.3 14.1-1.3L17.6-1.2Q19-1.2 19-.2Q19 .7 17.7 .8L14.6 .9Q15.2 1.6 14.3 2.1Q14.2 3.1 13.2 3Q12.4 3.6 11.5 2.8Q10 2.5 9.5 1.6Z"/>
   <path class="glove-seam" d="M11.1-.7l1.1 1M12.5-.9l.9.9M13.1 1.4l1.1.1"/>
  </g>
  <g class="arm-invite">
   <g class="hand-a">
    <path class="cartoon-glove" d="M9.7.6Q10.3-1.4 11.7-1.5L13.2-.7 15-2.3Q16-2.9 16.4-2.1Q16.6-1.5 15.9-.9L17.2-1.5Q18.2-1.9 18.5-1.1Q18.7-.4 17.6 .1L16.7 .7Q17.6 .6 17.8 1.2Q17.9 1.8 17 2.2L15.1 2.7Q12.4 4.1 10.6 2.4Z"/>
    <path class="glove-seam" d="M12.1 .1q1 .2 1.8 1.2M13.1-.2l1.4.9"/>
   </g>
   <g class="hand-b" transform="rotate(-9 10 1)">
    <path class="cartoon-glove" d="M9.7.6Q10.3-1.4 11.7-1.5L13.2-.7 15-2.3Q16-2.9 16.4-2.1Q16.6-1.5 15.9-.9L17.2-1.5Q18.2-1.9 18.5-1.1Q18.7-.4 17.6 .1L16.7 .7Q17.6 .6 17.8 1.2Q17.9 1.8 17 2.2L15.1 2.7Q12.4 4.1 10.6 2.4Z"/>
    <path class="glove-seam" d="M12.1 .1q1 .2 1.8 1.2M13.1-.2l1.4.9"/>
   </g>
  </g>
  <path class="glove-cuff" d="M9.1-1.2Q9.8-1.7 10.7-1.3L10.9 2Q10 2.3 9.2 1.8Z"/>
 </g>`;
    armRig.innerHTML = `<g class="arm-left" transform="translate(${shoulders.left} ${shoulderY}) scale(-1 1)">${arm}</g>
 <g class="arm-right" transform="translate(${shoulders.right} ${shoulderY})">${arm}</g>`;
    head.append(face);
    head.insertAdjacentHTML("beforeend", `<g class="menu-hat" transform="rotate(-9 15 8.5)" stroke-width="1.25">
  <path d="M9.4 8.2 10.6 2.7Q14.7 .5 19.2 2.6L20.4 8.2Z" fill="#d78949"/>
  <path d="M11.7 3.4 15.5 2.6" stroke="#ffdc8e" stroke-width=".8"/>
  <path d="M10.5 6.6Q15 6 19.4 6.5" fill="none" stroke="#533348" stroke-width="1.6"/>
  <path d="M6.8 8Q14.8 6.9 23 8L22.4 9.6Q15 10.2 7.5 9.6Z" fill="#ffce78"/>
 </g>`);
    aimArms = { left: armRig.querySelector(".arm-left .arm-aim"), right: armRig.querySelector(".arm-right .arm-aim") };
    avatar.insertAdjacentHTML("afterbegin", '<defs><clipPath id="dive-reach-cut"><path clip-rule="evenodd" d="M-48-45H82V72H-48Z M6 8H24V19H6Z"/></clipPath></defs>');
    armGroups = { left: armRig.querySelector(".arm-left"), right: armRig.querySelector(".arm-right") };
    frontReach = document.createElementNS(svgNS, "g");
    frontReach.setAttribute("class", "front-reach");
    frontReach.setAttribute("clip-path", "url(#dive-reach-cut)");
    avatar.insertBefore(armRig, arrow);
    avatar.append(frontReach, head);
    guide.append(avatar);
    menu.append(guide);
    return true;
  }
  function waitForGuide() {
    if (guideMountObserver || ensureGuide()) return;
    guideMountObserver = new MutationObserver(() => {
      if (menu.open && ensureGuide()) queueGuide();
    });
    guideMountObserver.observe(document.body, { childList: true, subtree: true });
  }
  let pointed = null, guideInput = "", guideFrame = 0, lastPointer = null, idleTimer = 0, idleOrigin = null, headingOrigin = null;
  const idleDelay = 820;
  function cancelIdle() {
    clearTimeout(idleTimer);
    idleTimer = 0;
    idleOrigin = null;
    guide.removeAttribute("data-idle");
  }
  function trackIdle(choice, x, y, pressed) {
    if (guideInput !== "mouse" || !choice || pressed) {
      cancelIdle();
      return;
    }
    if (idleOrigin?.choice === choice && Math.hypot(x - idleOrigin.x, y - idleOrigin.y) < 2) return;
    cancelIdle();
    idleOrigin = { choice, x, y };
    idleTimer = setTimeout(() => {
      idleTimer = 0;
      if (!menu.open || guideInput !== "mouse" || pointed !== choice || guide.hidden || document.hidden) return;
      facing?.rest();
      guide.dataset.idle = "";
      queueGuide();
    }, idleDelay);
  }
  function highlight(choice) {
    if (pointed === choice) return;
    pointed?.classList.remove("is-pointed");
    pointed = choice;
    pointed?.classList.add("is-pointed");
  }
  function hideGuide() {
    cancelIdle();
    cancelFrame(guideFrame);
    guideFrame = 0;
    guideInput = "";
    lastPointer = null;
    headingOrigin = null;
    guide.hidden = true;
    guide.removeAttribute("data-side");
    layerReach("", false);
    guideMountObserver?.disconnect();
    guideMountObserver = null;
    menu.removeAttribute("data-guide-input");
    highlight(null);
  }
  function layerReach(side, front) {
    if (!frontReach) return;
    const active = side && front ? armGroups[side] : null;
    const previous2 = frontReach.firstElementChild;
    if (previous2 !== active) {
      if (previous2) armRig.append(previous2);
      if (active) frontReach.append(active);
    }
    if (side) guide.dataset.reachLayer = front ? "front" : "back";
    else guide.removeAttribute("data-reach-layer");
  }
  function placeGuide(x, y, direction) {
    guide.style.left = x + "px";
    guide.style.top = y + "px";
    if (direction) guide.dataset.side = direction;
    else {
      guide.removeAttribute("data-side");
      layerReach("", false);
    }
    guide.hidden = false;
    if (guideInput === "mouse") menu.dataset.guideInput = "mouse";
    else menu.removeAttribute("data-guide-input");
  }
  function applyGuideFacing(now) {
    const current = facing?.step(now), heading2 = current?.heading ?? -Math.PI / 2;
    viewHeading = heading2;
    const turn = (heading2 + Math.PI / 2) * 180 / Math.PI;
    arrow.setAttribute("transform", "rotate(" + turn + " 15 14)");
    const dpr = devicePixelRatio, snap = (value) => Math.round(value * dpr) / dpr;
    artX = snap(-26 - 19 * Math.cos(heading2));
    artY = snap(-21 - 19 * Math.sin(heading2));
    avatar.style.left = artX + "px";
    avatar.style.top = artY + "px";
    headX = snap(3 * Math.cos(heading2));
    headY = snap(3 * Math.sin(heading2));
    const pose = "translate(" + headX + " " + headY + ")";
    head.setAttribute("transform", pose);
    armRig.setAttribute("transform", pose);
    frontReach.setAttribute("transform", pose);
    gaze.style.translate = (current?.lookX || "0px") + " " + (current?.lookY || "0px");
    if (current?.turning) queueGuide();
  }
  function aimAtTile(choice, x, y, menuBox, scaleX, scaleY, r) {
    if (!choice || !r) return "";
    const tx = (r.left + r.width / 2 - menuBox.left) * scaleX - x - artX - 11 - headX;
    const ty = (r.top + r.height / 2 - menuBox.top) * scaleY - y - artY - 7 - headY;
    const side = Math.abs(tx - 15) > 2 ? tx > 15 ? "right" : "left" : guide.dataset.side || (choices.indexOf(choice) % 2 ? "right" : "left");
    const mirror = side === "left" ? -1 : 1;
    const dx = (tx - shoulders[side]) * mirror, dy = ty - shoulderY;
    const angle2 = Math.atan2(dy, dx) * 180 / Math.PI;
    const distance = Math.hypot(dx, dy);
    const alignment = distance ? (dx * mirror * Math.cos(viewHeading) + dy * Math.sin(viewHeading)) / distance : 0;
    const alreadyFront = guide.dataset.side === side && guide.dataset.reachLayer === "front";
    layerReach(side, distance > 4 && alignment < (alreadyFront ? -0.08 : -0.22));
    const arm = aimArms[side], reach = Math.max(2, Math.min(8, Math.round(Math.hypot(dx, dy) - 12)));
    arm.setAttribute("transform", "rotate(" + angle2 + ")");
    if (arm.dataset.reach !== String(reach)) {
      arm.dataset.reach = reach;
      arm.querySelector(".cartoon-arm").setAttribute("d", "M0 0Q" + (4.1 + reach * 0.22) + " 3.1 " + (7.2 + reach * 0.46) + " 1.6Q" + (8.6 + reach * 0.7) + " 1 " + (10.3 + reach) + " .1");
      for (const part of arm.querySelectorAll(".arm-point,.arm-invite,.glove-cuff"))
        part.setAttribute("transform", "translate(" + reach + " 0)");
    }
    return side;
  }
  function drawGuide(now) {
    guideFrame = 0;
    if (!menu.open) return;
    if (!ensureGuide()) {
      waitForGuide();
      return;
    }
    const box = menu.getBoundingClientRect();
    if (!box.width || !box.height) {
      queueGuide();
      return;
    }
    const scaleX = menu.offsetWidth / box.width, scaleY = menu.offsetHeight / box.height;
    const targetBox = pointed?.getBoundingClientRect();
    let keyboardPoint = null;
    if (guideInput === "keyboard" && pointed) {
      const right = choices.indexOf(pointed) % 2 !== 0;
      keyboardPoint = [
        tray.offsetLeft + pointed.offsetLeft + (right ? 8 : pointed.offsetWidth - 8),
        tray.offsetTop + pointed.offsetTop + pointed.offsetHeight / 2 - 12
      ];
    }
    applyGuideFacing(now);
    if (keyboardPoint) {
      const [x2, y2] = keyboardPoint;
      placeGuide(x2, y2, aimAtTile(pointed, x2, y2, box, scaleX, scaleY, targetBox));
      return;
    }
    if (!lastPointer) return;
    const { x, y } = lastPointer;
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) {
      if (guideInput === "mouse") {
        cancelIdle();
        highlight(null);
        placeGuide((x - box.left) * scaleX, (y - box.top) * scaleY, "");
      }
      return;
    }
    const localX = (x - box.left) * scaleX, localY = (y - box.top) * scaleY;
    placeGuide(localX, localY, aimAtTile(pointed, localX, localY, box, scaleX, scaleY, targetBox));
  }
  function queueGuide() {
    if (!guideFrame) guideFrame = queueFrame(drawGuide);
  }
  function moveGuide(event) {
    if (!menu.open) return;
    const current = event.target.closest(".game");
    const input = event.pointerType === "mouse" ? "mouse" : "touch";
    const x = event.clientX, y = event.clientY, choice = choices.includes(current) ? current : null;
    if (input !== "mouse" || guideInput !== "mouse" || !headingOrigin) headingOrigin = { x, y };
    else if (event.type === "pointermove" && Math.hypot(x - headingOrigin.x, y - headingOrigin.y) >= 2) {
      facing?.steer(x - headingOrigin.x, y - headingOrigin.y, performance.now());
      headingOrigin = { x, y };
    }
    guideInput = input;
    lastPointer = { x, y };
    if (input === "mouse") onMenuMouse(lastPointer);
    highlight(choice);
    trackIdle(choice, x, y, event.type === "pointerdown");
    queueGuide();
  }
  function openGuide(origin) {
    if (origin) {
      guideInput = "mouse";
      lastPointer = origin;
      headingOrigin = origin;
      drawGuide(performance.now());
    } else waitForGuide();
  }
  function focusChoice(choice) {
    if (!choice.matches(":focus-visible") && guideInput !== "keyboard") return;
    cancelIdle();
    guideInput = "keyboard";
    lastPointer = null;
    highlight(choice);
    queueGuide();
  }
  function navigateChoice(event, activeElement) {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[event.key];
    if (!delta || event.altKey || event.metaKey || event.ctrlKey) return;
    const current = choices.indexOf(activeElement);
    const target = current < 0 ? pointed ? choices.indexOf(pointed) : 0 : (current + delta + choices.length) % choices.length;
    event.preventDefault();
    cancelIdle();
    guideInput = "keyboard";
    lastPointer = null;
    highlight(choices[target]);
    choices[target].focus();
    queueGuide();
  }
  return {
    open: openGuide,
    prepare: ensureGuide,
    hide: hideGuide,
    move: moveGuide,
    queue: queueGuide,
    cancelIdle,
    focusChoice,
    navigateChoice,
    input: () => guideInput,
    resumeMouse: (point) => (stage.playerMenuFacing || facing)?.resumeMouse(point.x, point.y)
  };
}

// src/ui/daily-dive-spray.js
function createDailyDiveSpray({ sceneSpray, reduce }) {
  let sprayEnd = 0;
  function clearSceneSpray() {
    clearTimeout(sprayEnd);
    sprayEnd = 0;
    if (sceneSpray.firstChild) sceneSpray.replaceChildren();
  }
  function splashAcrossScene({ x: ox, y: oy }) {
    clearSceneSpray();
    if (reduce.matches) return;
    const width = innerWidth, height = innerHeight;
    const columns = width < 600 ? 4 : 6, rows = 3;
    const pieces = document.createDocumentFragment(), random = (min, max) => min + Math.random() * (max - min);
    const px = (n) => Math.round(n) + "px", ms = (n) => Math.round(n) + "ms";
    function waterspot(type, x, y) {
      const el = document.createElement("i");
      el.className = type;
      el.style.setProperty("--x", (x / width * 100).toFixed(2) + "%");
      el.style.setProperty("--y", (y / height * 100).toFixed(2) + "%");
      pieces.append(el);
      return el.style;
    }
    for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
      const x = (col + random(0.13, 0.87)) * width / columns, y = (row + random(0.13, 0.87)) * height / rows;
      const lead = row === rows - 1 ? 0 : random(0, 62), flight2 = random(760, 1140), dx = ox - x, dy = oy - y;
      const drop = waterspot("scene-drop", x, y);
      drop.setProperty("--size", px(random(5, width < 600 ? 13 : 21)));
      drop.setProperty("--delay", ms(lead));
      drop.setProperty("--flight", ms(flight2));
      drop.setProperty("--dx", px(dx));
      drop.setProperty("--dy", px(dy));
      const lift = random(29, 89);
      for (const [i, t] of [[1, 0.2 / 0.72], [2, 0.4 / 0.72], [3, 0.55 / 0.72]]) {
        const remain = (1 - t) * (1 - t);
        drop.setProperty("--arc-x" + i, px(dx * remain));
        drop.setProperty("--arc-y" + i, px(dy * remain - 4 * lift * t * (1 - t)));
      }
      drop.setProperty("--tilt", Math.round(random(-37, 37)) + "deg");
      if ((row + col) % 2 === 0 || Math.random() > 0.69) {
        const ring = waterspot("scene-ripple", x, y);
        ring.setProperty("--ring", px(random(19, 49)));
        ring.setProperty("--delay", ms(lead + flight2 * 0.71));
      }
    }
    sceneSpray.append(pieces);
    sprayEnd = setTimeout(clearSceneSpray, 1870);
  }
  return { clear: clearSceneSpray, launch: splashAcrossScene };
}

// src/ui/daily-deep-dive.js
function initializeDailyDive({ sceneStage = null, resolveAsset, createAvatar, queueFrame = requestSceneFrame, cancelFrame = cancelSceneFrame, onOpen = () => {
}, onClose = () => {
}, onOpenRequest = () => {
} } = {}) {
  if (!sceneStage && !document.documentElement.classList.contains("layered-home")) return;
  const stage = sceneStage || document.getElementById("layered-stage");
  if (!stage || document.getElementById("daily-deep-dive")) return;
  const host = document.createElement("div");
  host.id = "daily-deep-dive";
  host.style.cssText = "position:absolute;inset:0;z-index:2147483647;pointer-events:none";
  stage.append(host);
  const shadow = host.attachShadow({ mode: "open" });
  renderDailyDive(shadow, resolveAsset);
  const trigger = shadow.querySelector(".trigger"), menu = shadow.querySelector("dialog");
  const choices = Array.from(menu.querySelectorAll(".game"));
  const tray = menu.querySelector("nav"), pane = menu.querySelector(".dive-panel"), sceneSpray = menu.querySelector(".scene-spray");
  let enteredMenu = false, lastMenuMouse = null, hoverPoint = null, priorSceneMouse = null;
  let menuBounds = null, triggerBounds = null;
  const menuBox = () => menuBounds ??= menu.getBoundingClientRect();
  const triggerBox = () => triggerBounds ??= trigger.getBoundingClientRect();
  function invalidateBounds() {
    menuBounds = triggerBounds = null;
  }
  const boundsObserver = typeof ResizeObserver === "function" ? new ResizeObserver(invalidateBounds) : null;
  boundsObserver?.observe(menu);
  boundsObserver?.observe(trigger);
  const guide = createDailyDiveGuide({ stage, menu, choices, tray, createAvatar, queueFrame, cancelFrame, onMenuMouse: (point) => {
    lastMenuMouse = point;
  } });
  const splashSlop = 38, edgeSlop = 8, exitGrace = 240, exitFade = DIVE_RECEDING_MS;
  function contains(box, x, y, pad = 0) {
    return x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad;
  }
  function inApproach(x, y, box, pad) {
    const button = triggerBox();
    return contains(button, x, y, pad) || x >= Math.max(button.left, box.left) - pad && x <= Math.min(button.right, box.right) + pad && y >= box.bottom && y <= button.top;
  }
  function nearMenu(x, y, box, animating) {
    const pad = animating ? splashSlop : edgeSlop;
    if (contains(box, x, y)) {
      if (!animating) enteredMenu = true;
      return true;
    }
    return contains(box, x, y, pad) || (animating || !enteredMenu) && inApproach(x, y, box, pad);
  }
  menu.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    const near2 = nearMenu(
      event.clientX,
      event.clientY,
      menuBox(),
      !reduce.matches && !menu.classList.contains("settled")
    );
    guide.move(event);
    if (near2) cancelHoverExit();
  });
  menu.addEventListener("pointermove", (event) => {
    event.stopPropagation();
    if (event.pointerType !== "mouse") return;
    const { clientX: x, clientY: y } = event, box = menuBox();
    const animating = !reduce.matches && !menu.classList.contains("settled");
    const near2 = nearMenu(x, y, box, animating);
    guide.move(event);
    if (near2) {
      cancelHoverExit();
      return;
    }
    if (animating) closeMenu("pointer-exit");
    else scheduleHoverExit();
  });
  menu.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    guide.move(event);
  });
  menu.addEventListener("animationend", (event) => {
    if (event.target !== pane || event.animationName !== "resurface") return;
    menu.classList.add("settled");
    if (lastMenuMouse) {
      const { x, y } = lastMenuMouse;
      enteredMenu = contains(menuBox(), x, y);
    }
    guide.queue();
  });
  for (const choice of choices) choice.addEventListener("focus", () => guide.focusChoice(choice));
  menu.addEventListener("keydown", (event) => {
    cancelHoverExit();
    guide.navigateChoice(event, shadow.activeElement);
  });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const spray = createDailyDiveSpray({ sceneSpray, reduce });
  let hoverTimer = 0, gameCloseTimer = 0, exitTimer = 0, fadeTimer = 0, hoverBlocked = false;
  function setReceding(active) {
    menu.classList.toggle("receding", active);
    trigger.toggleAttribute("data-receding", active);
  }
  function clearHoverExitTimers() {
    clearTimeout(exitTimer);
    clearTimeout(fadeTimer);
    exitTimer = 0;
    fadeTimer = 0;
  }
  function cancelHoverExit() {
    if (!exitTimer && !fadeTimer && !menu.classList.contains("receding")) return;
    clearHoverExitTimers();
    setReceding(false);
  }
  function scheduleHoverExit() {
    if (exitTimer || fadeTimer) return;
    exitTimer = setTimeout(() => {
      exitTimer = 0;
      if (!menu.open) return;
      if (reduce.matches) {
        closeMenu("pointer-exit");
        return;
      }
      setReceding(true);
      fadeTimer = setTimeout(() => closeMenu("pointer-exit"), exitFade + 34);
    }, exitGrace);
  }
  pane.addEventListener("transitionend", (event) => {
    if (event.target === pane && event.propertyName === "opacity" && menu.classList.contains("receding")) closeMenu("pointer-exit");
  });
  function positionMenu() {
    invalidateBounds();
    const b = triggerBox();
    const mx = b.left + b.width / 2, my = b.top + b.height / 2;
    const height = menu.offsetHeight, margin = innerHeight <= 220 ? 8 : 14;
    const left2 = Math.max(14, Math.min(innerWidth - menu.offsetWidth - 14, mx - 78));
    const bottom = Math.min(Math.max(margin, innerHeight - height - margin), Math.max(margin, innerHeight - my + 26));
    menu.style.setProperty("--left", left2 + "px");
    menu.style.setProperty("--bottom", bottom + "px");
    const x = Math.max(0, Math.min(innerWidth, mx)), y = Math.max(0, Math.min(innerHeight, my));
    menu.style.setProperty("--source-x", x - left2 + "px");
    menu.style.setProperty("--source-y", y - (innerHeight - bottom - height) + "px");
    return { x, y };
  }
  function handoffMouse() {
    const point = lastMenuMouse || priorSceneMouse;
    if (point) guide.resumeMouse(point);
    priorSceneMouse = null;
    document.documentElement.removeAttribute("data-daily-dive-open");
    stage.removeAttribute("data-daily-dive-open");
    onClose();
  }
  function closeMenu(reason) {
    const p = lastMenuMouse;
    hoverBlocked = !!p && contains(triggerBox(), p.x, p.y);
    clearHoverExitTimers();
    clearTimeout(gameCloseTimer);
    spray.clear();
    handoffMouse();
    const pointerClose = reason === "pointer-exit" || reason === "backdrop" || reason === "game-link" && guide.input() === "mouse";
    trigger.toggleAttribute("data-pointer-return", pointerClose);
    trigger.setAttribute("aria-expanded", "false");
    menu.close(reason);
  }
  function open(origin, request = {}) {
    if (menu.open) return;
    onOpenRequest("dailyDive", request.timestamp ?? null, request.mode ?? "unknown");
    priorSceneMouse = document.documentElement.classList.contains("realm-mouse") ? stage.playerMenuFacing?.location() : null;
    cancelHoverExit();
    lastMenuMouse = origin || null;
    clearTimeout(hoverTimer);
    clearTimeout(gameCloseTimer);
    hoverBlocked = true;
    enteredMenu = false;
    guide.hide();
    trigger.removeAttribute("data-pointer-return");
    trigger.setAttribute("aria-expanded", "true");
    menu.classList.remove("settled", "splash-live");
    menu.showModal();
    const source = positionMenu();
    guide.open(origin);
    spray.launch(source);
    menu.classList.add("splash-live");
    if (reduce.matches) menu.classList.add("settled");
    document.documentElement.classList.remove("realm-mouse");
    document.documentElement.setAttribute("data-daily-dive-open", "");
    stage.setAttribute("data-daily-dive-open", "");
    onOpen();
  }
  trigger.addEventListener("pointerenter", (event) => {
    trigger.removeAttribute("data-pointer-return");
    if (event.pointerType !== "mouse" || hoverBlocked) return;
    clearTimeout(hoverTimer);
    hoverPoint = { x: event.clientX, y: event.clientY };
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => {
      if (hoverPoint && !menu.open) guide.prepare();
    }, { timeout: 100 });
    const timestamp = event.timeStamp;
    hoverTimer = setTimeout(() => {
      if (hoverPoint && trigger.matches(":hover")) open(hoverPoint, { timestamp, mode: "hover" });
    }, 125);
  });
  trigger.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") hoverPoint = { x: event.clientX, y: event.clientY };
  });
  trigger.addEventListener("pointerleave", () => {
    clearTimeout(hoverTimer);
    hoverPoint = null;
    if (!menu.open) hoverBlocked = false;
  });
  function clickWater(event) {
    event.stopPropagation();
    const mouse = event.pointerType === "mouse" || !event.pointerType && event.detail > 0;
    open(mouse ? { x: event.clientX, y: event.clientY } : null, { timestamp: event.timeStamp, mode: mouse ? "mouse" : event.pointerType === "touch" ? "touch" : "keyboard" });
  }
  trigger.addEventListener("click", clickWater);
  shadow.querySelector(".tail").addEventListener("click", clickWater);
  menu.addEventListener("click", (event) => {
    event.stopPropagation();
    if (event.defaultPrevented) return;
    if (event.target.closest("a.game[href]")) {
      clearTimeout(gameCloseTimer);
      gameCloseTimer = setTimeout(() => {
        if (menu.open) closeMenu("game-link");
      }, 0);
      return;
    }
    if (event.target !== menu) return;
    const r = menuBox();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeMenu("backdrop");
  });
  menu.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeMenu("escape");
  });
  menu.addEventListener("close", () => {
    if (menu.open) return;
    trigger.setAttribute("aria-expanded", "false");
    cancelHoverExit();
    trigger.focus({ preventScroll: true });
    menu.classList.remove("splash-live");
    spray.clear();
    enteredMenu = false;
    if (stage.hasAttribute("data-daily-dive-open")) handoffMouse();
    guide.hide();
    lastMenuMouse = null;
    queueFrame(() => {
      if (!menu.open && !trigger.matches(":hover")) hoverBlocked = false;
    });
  });
  trigger.addEventListener("blur", () => trigger.removeAttribute("data-pointer-return"));
  trigger.addEventListener("keydown", (event) => {
    trigger.removeAttribute("data-pointer-return");
    if (event.key === "Escape") clearTimeout(hoverTimer);
  });
  window.addEventListener("resize", () => {
    invalidateBounds();
    if (menu.open) {
      positionMenu();
      guide.queue();
    }
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && menu.open) {
      guide.cancelIdle();
      guide.queue();
    }
  });
  return { host, shadow, trigger, menu };
}

// src/player/presentation/cursor-view.js
function createCursorView() {
  const cursor = document.createElement("span");
  cursor.id = "layered-player";
  cursor.hidden = true;
  cursor.setAttribute("aria-hidden", "true");
  cursor.dataset.drive = "flight";
  cursor.innerHTML = '<span class="bot-trail"></span><span class="bot-wheel bot-wheel-left"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-wheel bot-wheel-right"><span class="bot-tire"><span class="bot-hub"></span></span></span><span class="bot-thruster"></span>';
  cursor.insertAdjacentHTML("beforeend", `<svg class="pointer-pal" viewBox="0 0 35 36" width="35" height="36" style="position:absolute;left:0;top:0;overflow:visible;z-index:4" stroke="#241d31" stroke-linejoin="round" stroke-linecap="round" stroke-width="2">
 <g class="pointer-arrow" style="transform-origin:15px 14px;transform:rotate(var(--arrow-turn))">
  <path fill="#fffbed" d="M15 -5L30 23 19 20 19 30 11 30 11 20 0 23Z"/>
  <path fill="#86dcd4" stroke="none" d="M2 21L7 13 5 19 12 18 12 28 18 28 18 29 12 29 12 19Z M18 18L25 19 22 10 28 21Z"/>
 </g>
 <g transform="translate(4.5 0)">
  <path stroke="#ff9981" d="M4.7 17h1M16.3 16.7h1"/>
  <g class="pointer-gaze">
   <g class="pointer-eyes" fill="#232137" stroke="none">
    <rect x="5.6" y="11.2" width="3.1" height="5.1" rx="1.55"/>
    <rect x="12.4" y="11.2" width="3.1" height="5.1" rx="1.55"/>
    <circle fill="white" cx="6.7" cy="12.5" r=".65"/><circle fill="white" cx="13.5" cy="12.5" r=".65"/>
   </g>
   <path class="pointer-happy" opacity="0" d="M5.5 14.5Q7 10.5 9 14.5M12 14.5Q14 10.5 15.5 14.5" fill="none" stroke-width="1.7"/>
   <path d="M9.4 16.8Q10.8 18.6 12.1 16.7" fill="none" stroke-width="1.25"/>
  </g>
  <g style="transform:var(--cap-pose)"><g class="pointer-hat" stroke-width="1.45">
   <g transform="rotate(23 15 8)">
    <path d="M9 8L10 2Q14 -.8 20 2L21 8Z" fill="#d78949"/>
    <path d="M12 2.8L16 2" stroke="#ffdc8e"/>
    <path d="M10 5.5H20" stroke="#533348" stroke-width="2.4"/>
    <path fill="#ffce78" d="M6 7Q15 6 24 7L23 9Q14 10 7 9Z"/>
   </g>
  </g>
 </g>
 </g>
</svg>`);
  return cursor;
}

// labs/world/daily-dive.js
function mountWorldDailyDive({ heading: heading2, frameQueue: frameQueue2, location: location2, move, resume, geometry, onOpen, onClose, onOpenRequest, reduce, resolveAsset }) {
  const stage = document.createElement("div");
  stage.id = "world-ui-stage";
  stage.style.cssText = "position:absolute;pointer-events:none;z-index:2";
  document.body.append(stage);
  let previousTime = null;
  stage.playerMenuFacing = {
    steer(dx, dy) {
      heading2.steer(dx, dy);
    },
    step(now) {
      heading2.step(previousTime === null ? 0 : Math.max(0, now - previousTime) / 1e3, !reduce.matches);
      previousTime = now;
      const angle2 = heading2.angle;
      return { heading: angle2, turning: heading2.turning, lookX: Math.cos(angle2) * 0.85 + "px", lookY: Math.sin(angle2) * 0.55 + "px" };
    },
    rest() {
      heading2.rest();
    },
    location: location2,
    resumeMouse(x, y) {
      resume(x, y);
    }
  };
  function resize2() {
    const { left: left2, top: top2, unit: unit2 } = geometry();
    Object.assign(stage.style, { left: left2 + "px", top: top2 + "px", width: 1344 * unit2 + "px", height: 756 * unit2 + "px" });
  }
  resize2();
  const ui2 = initializeDailyDive({
    sceneStage: stage,
    resolveAsset,
    createAvatar: () => createCursorView().querySelector(".pointer-pal"),
    queueFrame: (fn) => frameQueue2.request(fn),
    cancelFrame: (id) => frameQueue2.cancel(id),
    onOpenRequest,
    onOpen() {
      previousTime = null;
      onOpen();
    },
    onClose() {
      previousTime = null;
      onClose();
    }
  });
  const style = document.createElement("style");
  style.textContent = '@font-face{font-family:DynaPuff;src:url("' + resolveAsset("fonts/dynapuff-latin.woff2") + '") format("woff2");font-weight:400 700;font-display:swap}.trigger,.tail{cursor:none!important}';
  ui2.shadow.append(style);
  stage.addEventListener("pointermove", (e) => {
    if (!ui2.menu.open) move(e);
  }, { capture: true });
  return { resize: resize2, contains: (element) => !!element && (stage === element || stage.contains(element)), ...ui2 };
}

// labs/world/pond-animals.js
function createPondAnimals() {
  let frogJump = null, frogDone = false;
  let turtle = { pose: 0, target: 0, velocity: 0, start: 0, duration: 0, from: 0, carry: 0 };
  const clamp8 = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  function frogAt(t) {
    if (frogJump === null) return { state: frogDone ? "water" : "perched", phase: null, active: false };
    const phase = Math.max(0, t - frogJump);
    if (phase >= 1.28) {
      frogDone = true;
      frogJump = null;
      return { state: "water", phase: null, active: false };
    }
    return { state: phase < 0.7 ? "jumping" : "water", phase, active: true };
  }
  function jump(t, still = false) {
    if (frogDone || frogJump !== null) return false;
    if (still) frogDone = true;
    else frogJump = t;
    return true;
  }
  function turtleAt(t) {
    if (!turtle.duration) return { pose: turtle.pose, target: turtle.target, state: turtle.target ? "posed" : "bank", active: false };
    const p = clamp8((t - turtle.start) / turtle.duration), q = 1 - p, distance = turtle.target - turtle.from;
    turtle.pose = clamp8(turtle.from + distance * p * p * (3 - 2 * p) + turtle.carry * p * q * q);
    turtle.velocity = (distance * 6 * p * q + turtle.carry * q * (1 - 3 * p)) / turtle.duration;
    if (p >= 1) {
      turtle.velocity = 0;
      turtle.duration = 0;
    }
    return { pose: turtle.pose, target: turtle.target, state: turtle.duration ? turtle.target ? "posing" : "resting" : turtle.target ? "posed" : "bank", active: !!turtle.duration };
  }
  function toggle(t, still = false) {
    turtleAt(t);
    turtle.target = 1 - turtle.target;
    const d = turtle.target - turtle.pose;
    if (still || Math.abs(d) < 1e-3) {
      turtle.pose = turtle.target;
      turtle.duration = 0;
      turtle.velocity = 0;
      return;
    }
    turtle.from = turtle.pose;
    turtle.start = t;
    turtle.duration = Math.max(0.18, 0.98 * Math.abs(d));
    turtle.carry = clamp8(turtle.velocity * turtle.duration, -0.23, 0.23);
  }
  return { jump, toggle, update(t) {
    return { frog: frogAt(t), turtle: turtleAt(t) };
  } };
}

// src/rooms/pond/frog.js
function drawPondFrog(g, grounded, { oval: oval2, path: path2, ramp }) {
  function facet(d, color) {
    g.fillStyle = color;
    g.fill(new Path2D(d));
  }
  if (grounded) oval2(20.3, 19.3, 8.2, 2.2, "#392e304f");
  facet(
    "M12 15.4L13.5 13.6 13.9 11 15.1 9.7 17.1 9.8 18.4 11.5 20.7 11.4 23.3 12.3 26.1 14.1 27.8 16.8 27.3 18.7 25.3 19.5 21.3 19.2 19.5 20.6 16.8 20.6 17.4 18.7 14.2 18 12.6 17.2Z",
    ramp(15, 10, 21, 20, "#6f7943", "#4c6840", "#394a38")
  );
  facet(
    "M12.3 15.7L14.2 13.7 14.6 11.1 15.8 10.3 17.1 10.6 17.8 12.4 20 12.4 22.8 13.2 23.7 14.1 20.7 15 16 15.2 14.5 16.5Z",
    ramp(14, 10, 20, 16, "#a4a865", "#81914e", "#68834c")
  );
  facet("M12.6 16L16 16.5 19.4 15.4 20.4 16.2 19.4 17.6 16.2 18 13.7 17.5Z", "#9a9460");
  facet("M22 14.4L24.9 14.9 26.6 16.6 25.4 18.1 22.5 18.5 21.3 17.6 21.4 16.1Z", "#6d7b49");
  facet("M18.2 17.5L19.4 17.1 19.2 18.7 18.3 20 16.9 20.2 17.2 19.4Z", "#777e4c");
  facet("M24 17.8L26.4 17.1 26.9 18 25.7 19 23.2 19Z", "#858955");
  g.fillStyle = "#4d603a";
  g.fillRect(19.3, 13, 1.35, 0.8);
  g.fillRect(21.8, 13.7, 1.2, 0.85);
  g.fillRect(24, 15.5, 0.8, 0.75);
  g.fillStyle = "#a1a365";
  g.fillRect(20.9, 13.2, 0.7, 0.58);
  g.fillRect(22.5, 15, 0.7, 0.65);
  oval2(15.5, 11.95, 1.45, 1.28, "#baa269");
  oval2(15.25, 12.1, 0.69, 0.89, "#2a342b");
  g.fillStyle = "#e4cb92";
  g.fillRect(14.9, 11.35, 0.52, 0.4);
  path2("#5e6344", 0.6, 12.7, 16.45, 14.3, 16.9, 16.3, 16.7);
}
var divePoint = [378, 572];
function drawShoreSplash(x, y, t, oval2) {
  if (t >= 1) return;
  for (let j = 0; j < 2; j++) {
    const f = Math.max(0, Math.min(1, t * 1.28 - j * 0.22));
    if (f > 0 && f < 1) oval2(x, y, 3 + 18 * f, 1.3 + 5.4 * f, null, "rgba(179,239,238," + 0.6 * (1 - f) + ")", 0.8);
  }
  for (let j = 0; j < 7; j++) {
    const life = Math.min(1, t * 1.65), dir2 = (j - 3) / 3, h = 3 + j * 3 % 8;
    if (life < 1) oval2(x + dir2 * (4 + 12 * life), y - 4 * h * life * (1 - life), 0.65, 0.8, "rgba(188,244,244," + 0.72 * (1 - life) + ")");
  }
}
function drawPondFrogFlight(g, phase, { oval: oval2, path: path2, ramp }) {
  const { sin: sin6, PI: PI6 } = Math;
  if (phase >= 1.28) return;
  g.save();
  g.translate(-349, -526);
  const [x, y] = divePoint;
  if (phase < 0.7) {
    const crouchEnd = 0.12, originX = 435, originY = 594;
    if (phase < crouchEnd) {
      const u = phase / crouchEnd, p = u * u * (3 - 2 * u);
      g.translate(originX, originY + 2 * p);
      g.scale(1 + 0.1 * p, 1 - 0.13 * p);
      g.translate(-20, -17);
    } else {
      const q = Math.max(0, Math.min(1, (phase - crouchEnd) / (0.7 - crouchEnd)));
      const pop = Math.min(1, q / 0.21), release = pop * pop * (3 - 2 * pop), arch = sin6(PI6 * q);
      const progress = q * (0.8 + 0.34 * q - 0.14 * q * q);
      const launchX = originX + (x - originX) * progress;
      const launchY = originY + 2 + (y - originY - 2) * q - 25 * 4 * q * (1 - q);
      g.translate(launchX, launchY);
      g.rotate(0.33 * arch - 0.35 * q * q * (3 - 2 * q));
      g.scale(1 + 0.1 * (1 - release) + 0.15 * arch, 1 - 0.13 * (1 - release) - 0.11 * arch);
      g.translate(-20, -17);
    }
    drawPondFrog(g, false, { oval: oval2, path: path2, ramp });
  } else {
    const t = Math.min(1, (phase - 0.7) / 0.58);
    if (t < 0.18) {
      const sink = t / 0.18;
      g.save();
      g.globalAlpha = (1 - sink) * 0.68;
      g.translate(x, y + 6 * sink);
      g.rotate(-0.35);
      g.scale(1, 1 - 0.25 * sink);
      g.translate(-20, -17);
      drawPondFrog(g, false, { oval: oval2, path: path2, ramp });
      g.restore();
    }
    drawShoreSplash(x, y, t, oval2);
  }
  g.restore();
}

// src/rooms/pond/turtle.js
function drawPondTurtle(g, turtlePose, { oval: oval2, ramp, path: path2 }) {
  const { sin: sin6, PI: PI6 } = Math;
  const p = turtlePose, mix2 = (a, b, t = p) => a + (b - a) * t;
  const rise = p * p * (3 - 2 * p), dip = 0.65 * sin6(p * PI6) * Math.max(0, 1 - p * 2);
  const fill = (d, c) => {
    g.fillStyle = c;
    g.fill(new Path2D(d));
  };
  g.save();
  g.translate(40, 0);
  g.scale(-1, 1);
  oval2(mix2(18, 17), mix2(21.6, 24.1), mix2(13.2, 10.6), 2.5, "#3b29395e");
  if (p > 0.12) {
    const lift = Math.min(1, (p - 0.12) / 0.72);
    g.save();
    g.globalAlpha *= Math.min(1, lift * 4);
    g.translate(mix2(27.2, 35.3, lift), 24.8);
    g.rotate(mix2(-1.16, -0.055, lift));
    g.scale(1, mix2(0.53, 1, lift));
    const curl = new Path2D("M.3 0Q-.9-6.6 .1-13.2Q.9-17.8 .2-20.3Q-.65-23.4-3.2-22.8Q-5-22.1-4.8-20.5");
    g.strokeStyle = "#4b302c";
    g.lineWidth = 2.6;
    g.stroke(curl);
    g.strokeStyle = "#b28750";
    g.lineWidth = 1.35;
    g.stroke(curl);
    path2("#d4b078", 0.55, 0.23, -18.6, 0.18, -16.2, 0.01, -14.5);
    g.restore();
  }
  const knee = mix2(9, 13, rise), heel = mix2(19, 22.4, rise), footY = mix2(19.7, 23, rise);
  fill("M" + (knee - 5) + " " + (footY - 1.5) + "L" + (knee - 2) + " " + (footY - 5.4) + " " + (knee + 4.4) + " " + (footY - 5.6) + " " + (knee + 5.2) + " " + (footY - 0.85) + " " + (knee + 1) + " " + (footY + 1.9) + " " + (knee - 4) + " " + (footY + 1.25) + "Z", "#626d46");
  fill("M" + (heel - 6) + " " + (footY - 3.2) + "L" + (heel - 0.8) + " " + (footY - 4.25) + " " + (heel + 4) + " " + (footY - 0.45) + " " + (heel + 2) + " " + (footY + 1.4) + " " + (heel - 4.5) + " " + (footY + 1.2) + "Z", "#788050");
  g.save();
  g.translate(17, 19 + dip);
  g.rotate(-0.79 * rise);
  g.scale(mix2(1, 0.9, rise), mix2(1, 1.13, rise));
  g.translate(-17, -19);
  fill("M6 17Q6 12 10 8 14.5 4.6 20.5 5.3 26 6.3 28.5 10.8 30.1 14.1 28 18.4 23.5 21.1 14 20.3 8.5 20 6 17Z", "#443b3e");
  fill(
    "M7.5 15.6Q8 11 12 8.3 16 5.8 20.6 6.1 26 7 28 12.1L28.1 16Q24.3 18.7 16 18.9 11 18.8 7.5 15.6Z",
    ramp(10, 7, 22, 19, "#b5a471", "#89794e", "#625642", "#514442")
  );
  fill("M8.1 15.3Q12 17.5 17 17.6 23.4 17.8 28 14.5L28.1 16.8 24.5 19 17 20 11 19.2 8.5 18Z", "#84714f");
  fill(
    "M12 11L15 8.8 20 8.3 23.8 10.5 22.1 14.3 18.2 16 14.1 14.3Z",
    ramp(13, 9, 21, 15, "#b5a46d", "#9a8657", "#79704d")
  );
  fill("M8.7 12.4L11.4 11.2 13.4 14.7 12 16.4 8.1 15.2Z", "#9c8a63");
  fill("M23.8 11.1L25.7 10.1 27.5 12.9 27.5 15.3 24.1 16.9 22.5 14.3Z", "#6d6546");
  fill("M14.6 15.1L18.2 16.3 19.6 18 16.8 18.5 12.8 17.6Z", "#92805b");
  path2("#65583c", 0.65, 10.6, 10.6, 13, 11, 14.7, 14.1, 18.2, 16, 22.2, 14.2, 23.8, 10.8, 26.1, 9.8);
  path2("#b3a774", 0.62, 13.5, 10.1, 16.2, 8.9, 20.2, 8.7, 21.9, 9.2);
  path2("#9a875d", 0.62, 9.5, 16.2, 13.1, 17.8, 18.2, 18.1, 24.7, 16.9);
  for (let k = 0; k < 20; k++) {
    g.fillStyle = k % 5 === 0 ? "#d9b98383" : "#5a4e3d6b";
    g.fillRect(11 + k * 7.37 % 14, 10 + k * 3.83 % 6, 0.48, k % 4 ? 0.55 : 0.75);
  }
  g.restore();
  const hx = mix2(31.4, 27.6, rise), hy = mix2(15.1, 7.25, rise) + dip;
  const shX = mix2(24.8, 20, rise), shY = mix2(17, 16.15, rise) + dip;
  g.beginPath();
  g.moveTo(shX, shY);
  g.quadraticCurveTo(mix2(29, 23.1, rise), mix2(15.1, 12.9, rise), hx - 1.6, hy + 0.6);
  g.lineCap = "round";
  g.strokeStyle = "#46543e";
  g.lineWidth = mix2(5.2, 5.7, rise);
  g.stroke();
  g.strokeStyle = "#85904f";
  g.lineWidth = mix2(3.85, 4.3, rise);
  g.stroke();
  if (p > 0.27) {
    g.save();
    g.globalAlpha *= Math.min(1, (p - 0.27) * 2.8);
    fill("M17.1 17.8Q19.25 14 23.05 13.7L27.4 17.6 26.5 22.8 19.1 24.05 16.4 21.75Z", "#6d6048");
    fill(
      "M18.1 18.0L21.8 15.4 25.9 17.9 25.5 21.6 21.2 22.8 17.6 21.1Z",
      ramp(19, 15, 24, 23, "#c3ac79", "#af9866", "#89714e")
    );
    path2("#6e6147", 0.65, 20, 17, 23, 18.25, 25.1, 18.4);
    path2("#8e7951", 0.55, 19.6, 19.7, 22, 20.75, 25, 20.2);
    g.restore();
  }
  const handX = mix2(27.3, 34.8, rise), handY = mix2(19.4, 15.9, rise);
  const arm = new Path2D("M" + (shX + 0.5) + " " + (shY - 1.4) + "Q" + mix2(24, 26.1, rise) + " " + mix2(19, 20, rise) + " " + handX + " " + handY);
  g.strokeStyle = "#47563c";
  g.lineWidth = 2.95;
  g.stroke(arm);
  g.strokeStyle = "#8f9a60";
  g.lineWidth = 1.95;
  g.stroke(arm);
  oval2(handX, handY, 1.2, 0.87, "#a2a870");
  g.save();
  g.translate(hx, hy);
  g.rotate(mix2(0.075, -0.14, rise) + 0.19 * rise * rise);
  fill("M-4.2 .7Q-4.9-2.4-2.35-3.65 0-4.75 2.3-3 4-1.85 5-.1L4.2 1.9 1.2 3.05-2.4 2.55Z", "#4b5a3c");
  fill(
    "M-3.3 .25Q-3.45-2.15-1.65-3.05.35-3.8 2.05-2.35L4.2-.12 3.68 1.42 1 2.25-1.85 1.74Z",
    ramp(0, -3, 0, 3, "#aeb271", "#949c5f", "#7e8b54")
  );
  if (p < 0.59) {
    oval2(1.55, -0.95, 1.02, mix2(0.93, 0.32, p / 0.59), "#c5b779");
    oval2(1.68, -0.98, 0.47, mix2(0.66, 0.19, p / 0.59), "#354135");
  } else {
    path2("#454e37", 0.72, 0.5, -0.84, 1.6, -0.43, 2.53, -0.82);
    path2("#d2c58b", 0.67, 0.45, -1.95, 1.6, -2.35, 2.52, -1.94);
  }
  path2("#636c45", 0.58, 1.75, 1.45, 2.55, 1.53, 3.23, 1.12);
  g.restore();
  g.restore();
}

// src/rooms/pond/koi-motion.js
var { sin: sin3, cos: cos3, PI: PI3 } = Math;
function pondRoute(t, i) {
  const phase = t * (i ? 0.217 : 0.188) + i * 1.4 + 0.55;
  const rx = i ? 50 : 64, ry = i ? 10 : 9;
  const x = (i ? 408 : 271) + rx * cos3(phase), y = (i ? 726 : 703) + ry * sin3(phase) + 0.053 * rx * cos3(phase);
  const dx = -rx * sin3(phase), dy = ry * cos3(phase) + 0.053 * dx;
  return { x, y, angle: Math.atan2(dy / 0.56, dx) };
}
function easedKoiTail(previous2, mode2, step) {
  const target = mode2 === "linger" ? 1.55 : 4.1;
  return (previous2 ?? 4.1) + (target - (previous2 ?? 4.1)) * (1 - Math.exp(-5.6 * step));
}
function koiPose(t, i, { x, y, angle: angle2, bite = -99 }, tailAmplitude = 4.1) {
  return { time: t, index: i, x, y, angle: angle2, chew: Math.max(0, 1 - (t - bite) * 4.8), tailAmplitude };
}
function paintKoi(g, fish, { time: t, index: i, x, y, angle: angle2, chew, tailAmplitude }) {
  g.save();
  g.translate(x, y);
  g.scale(1, 0.56);
  g.rotate(angle2 + PI3 + 0.3);
  const s = i ? 0.6 : 0.64;
  g.scale(s * (1 + 0.04 * chew), s * 1.48 * (1 - 0.06 * chew));
  g.shadowColor = "#042e52a0";
  g.shadowOffsetY = 3;
  g.shadowBlur = 3;
  const segments = i === 1 ? 15 : 14;
  for (let j = 0; j < segments; j++) {
    const q = j / (segments - 1), tail = q * q * tailAmplitude * sin3(t * 4.5 + 0.25 * sin3(t * 0.9 + i) - 4 * q + i);
    g.drawImage(fish, j * 6, 0, 6, 47, j * 6 - 41, tail - 23, 6.55, 47);
  }
  g.restore();
}

// src/rooms/pond/pond-art.js
function waterHitAt(mask, width, height, x, y) {
  x = Math.floor(x);
  y = Math.floor(y);
  return !!mask && x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
}
var waterVertices = Object.freeze([[76, 683], [202, 684], [242, 675], [391, 670], [508, 697], [516, 730], [477, 756], [414, 767], [354, 781], [292, 763]]);
function pondWaterUploadRegions(bands2 = 4) {
  const width = 470, height = 130, vertices = waterVertices.map(([x, y]) => [x - 75, y - 665]), regions = [];
  for (let i = 0; i < bands2; i++) {
    const l = Math.floor(i * width / bands2), r = Math.floor((i + 1) * width / bands2), lo = l - 2, hi = r + 2, ys = [];
    for (let j = 0; j < vertices.length; j++) {
      const [x, y] = vertices[j], [xx, yy] = vertices[(j + 1) % vertices.length];
      if (x >= lo && x <= hi) ys.push(y);
      if (xx !== x) for (const edge of [lo, hi]) {
        const f = (edge - x) / (xx - x);
        if (f >= 0 && f <= 1) ys.push(y + (yy - y) * f);
      }
    }
    if (!ys.length) continue;
    const t = Math.max(0, Math.floor(Math.min(...ys)) - 2), b = Math.min(height, Math.ceil(Math.max(...ys)) + 2);
    if (b > t) regions.push([l, t, r - l, b - t]);
  }
  return regions;
}
var pondSurfaceDirtyRegions = Object.freeze(pondWaterUploadRegions().map((r) => Object.freeze(r)));
var rimFootprint = [
  [[420, 554.5], [427, 551.6], 2.8],
  [[415.4, 562], [424.4, 559.4], 5.1],
  [[411.2, 569.8], [421.9, 567.2], 5],
  [[407.4, 577.8], [419.2, 575], 4.5],
  [[404.2, 584.2], [416.4, 582.5], 3.9],
  [[400.7, 590], [411, 589.7], 2.2]
];
var rimSpace = [15, 605, 560 / 448, 320 / 256, 12, 484];
var rimWaterFeet = rimFootprint.map(([[x, y], _, drop]) => [x - 0.65, y + drop]);
function pondWaterPath() {
  return new Path2D(waterVertices.map(([x, y], i) => (i ? "L" : "M") + x + " " + y).join("") + "Z");
}
function pondRimClip() {
  const gap = new Path2D();
  gap.rect(0, 0, 1670, 942);
  const rimLoop = [...rimWaterFeet, ...rimFootprint.map(([, land]) => land).reverse()];
  rimLoop.forEach(([x, y], i) => {
    const [u, v, sx, sy, rx, ry] = rimSpace;
    gap[i ? "lineTo" : "moveTo"](u + (x - rx) * sx, v + (y - ry) * sy);
  });
  gap.closePath();
  return gap;
}
function pondPointInPolygon(vertices, x, y) {
  let inside3 = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [a, b] = vertices[j], [c, d] = vertices[i], cross = (x - a) * (d - b) - (y - b) * (c - a);
    if (Math.abs(cross) < 1e-8 && x >= Math.min(a, c) && x <= Math.max(a, c) && y >= Math.min(b, d) && y <= Math.max(b, d)) return true;
    if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) inside3 = !inside3;
  }
  return inside3;
}
var pondFeedVertices = Object.freeze([[121, 694], [244, 689], [389, 682], [484, 703], [493, 723], [468, 744], [417, 756], [355, 766], [290, 746]]);

// labs/world/pond-simulation.js
var { sin: sin4, cos: cos4, PI: PI4 } = Math;
function createWorldPond(mask, bankBox) {
  const [mx, my, mw, mh] = bankBox;
  if (mask.length !== mw * mh) throw new Error("Invalid pond hit map");
  const inWater = (x, y) => pondPointInPolygon(waterVertices, x, y);
  const inFeedSpace = (x, y) => pondPointInPolygon(pondFeedVertices, x, y);
  const openPondWater = (x, y) => inWater(x, y) && waterHitAt(mask, mw, mh, x - 15 - mx, y - 605 - my);
  const pondPellets = [], pondNips = [], koiChase = [null, null], pondClaims = /* @__PURE__ */ new Set();
  const biteCount = [0, 0];
  const koiFeeding = { notice: 0.32, stagger: 0.36, topSpeed: 32, turn: 2.4, betweenBites: 0.72, rest: 1.9, foodLife: 28 };
  let pondToken = 0, pondStep = 0, pondQuietFeed = [], quietUntil = -1;
  function feed(x, y, now, { still = false, source = [x, y - 9] } = {}) {
    if (!openPondWater(x, y)) return false;
    if (still) {
      pondToken++;
      pondQuietFeed = [0, 1].map((i) => {
        const p = koiChase[i] || pondRoute(now, i);
        biteCount[i] += i ? 2 : 3;
        return [p.x + cos4(p.angle) * 18, p.y + sin4(p.angle) * 10];
      });
      quietUntil = now + 1.35;
      return true;
    }
    let dx = x, dy = y;
    for (let i = 0; i < 11 && (!inFeedSpace(dx, dy) || !openPondWater(dx, dy)); i++) {
      dx += (348 - dx) * 0.23;
      dy += (721 - dy) * 0.23;
    }
    if (!inFeedSpace(dx, dy) || !openPondWater(dx, dy)) return false;
    pondToken++;
    const [sx, sy] = source;
    const scatter2 = [[-12, -3], [9, 3], [0, -8], [17, -3], [-7, 8]];
    for (let i = 0; i < scatter2.length; i++) {
      let [ox, oy] = scatter2[i], fx = dx + ox, fy = dy + oy;
      if (!inFeedSpace(fx, fy) || !openPondWater(fx, fy)) {
        fx = dx + ox * 0.27;
        fy = dy + oy * 0.27;
      }
      if (!inFeedSpace(fx, fy) || !openPondWater(fx, fy)) {
        fx = dx;
        fy = dy;
      }
      pondPellets.push({ x: fx, y: fy, sx, sy, start: now + i * 0.033, land: now + 0.35 + i * 0.052, size: 1.6 + i % 3 * 0.19 });
    }
    if (pondPellets.length > 20) pondPellets.splice(0, pondPellets.length - 20);
    return true;
  }
  function nearbyKoiWaypoint(s, i) {
    const bend = (i ? 1 : -1) * (0.28 + 0.21 * sin4(++s.roamStep * 1.29 + i));
    for (const distance of [40, 30, 19]) {
      for (const turn of [bend, bend + 0.53, bend - 0.59, 1.08, -1.08, 1.74, -1.74, 2.38, -2.38, PI4]) {
        const a2 = s.angle + turn, x = s.x + cos4(a2) * distance, y = s.y + sin4(a2) * distance * 0.56;
        if (inFeedSpace(x, y)) return { x, y };
      }
    }
    const a = Math.atan2((721 - s.y) / 0.56, 348 - s.x);
    return { x: s.x + cos4(a) * 22, y: s.y + sin4(a) * 22 * 0.56 };
  }
  function steerKoi(t, i) {
    let s = koiChase[i];
    const noticed = (p) => t >= p.land + koiFeeding.notice + i * koiFeeding.stagger;
    if (!s && !pondPellets.some(noticed)) return pondRoute(t, i);
    if (!s) s = koiChase[i] = { ...pondRoute(t, i), goal: null, bite: -99, pace: 13, lingerUntil: t + koiFeeding.rest, roamStep: 0, roam: null, mode: "feeding" };
    const d2 = (p) => (p.x - s.x) ** 2 + ((p.y - s.y) / 0.56) ** 2;
    const available = (p) => pondPellets.includes(p) && !pondClaims.has(p) && noticed(p);
    if (!s.goal || !available(s.goal)) {
      s.goal = null;
      let best = Infinity;
      for (const p of pondPellets) if (!pondClaims.has(p) && noticed(p)) {
        const d3 = d2(p);
        if (d3 < best) {
          best = d3;
          s.goal = p;
        }
      }
    }
    if (s.goal) {
      s.roam = null;
      s.mode = "feeding";
    } else if (t < s.lingerUntil) {
      s.pace = 0;
      s.mode = "linger";
      return s;
    } else {
      if (!s.roam || d2(s.roam) < 19) s.roam = nearbyKoiWaypoint(s, i);
      s.mode = "cruise";
    }
    const target = s.goal || s.roam, dx = target.x - s.x, dy = (target.y - s.y) / 0.56, d = Math.hypot(dx, dy);
    const diff = Math.atan2(dy, dx) - s.angle, err = Math.atan2(sin4(diff), cos4(diff));
    const turnStep = (s.goal ? koiFeeding.turn : 1.9) * pondStep;
    s.angle += Math.max(-turnStep, Math.min(turnStep, err));
    const mouth = s.goal ? 18 : 0;
    const wanted = s.goal ? Math.max(0, Math.min(koiFeeding.topSpeed, (d - mouth) * 2.4)) : Math.min(17, d * 1.7);
    s.pace += (wanted - s.pace) * (1 - Math.exp(-3.4 * pondStep));
    const turn = Math.max(0.14, (1 + cos4(err)) * 0.5);
    if (d > 0.1) {
      const step = Math.min(d, s.pace * turn * pondStep);
      const nx = s.x + dx / d * step, ny = s.y + dy / d * step * 0.56;
      if (inWater(nx, ny)) {
        s.x = nx;
        s.y = ny;
      } else if (!s.goal) s.roam = null;
    }
    if (s.goal) {
      const pellet = s.goal;
      pondClaims.add(pellet);
      const headX = s.x + cos4(s.angle) * 18, headY = s.y + sin4(s.angle) * 10;
      if (t - s.bite >= koiFeeding.betweenBites && Math.hypot(pellet.x - headX, (pellet.y - headY) / 0.56) < 8.8) {
        pondPellets.splice(pondPellets.indexOf(pellet), 1);
        pondNips.push({ x: pellet.x, y: pellet.y, t });
        s.goal = null;
        s.bite = t;
        s.lingerUntil = t + koiFeeding.rest + i * 0.22;
        biteCount[i]++;
      }
    }
    return s;
  }
  function advanceKoi(t, i) {
    const state = steerKoi(t, i), chase = koiChase[i];
    if (chase) chase.tailAmplitude = easedKoiTail(chase.tailAmplitude, state.mode, pondStep);
    return koiPose(t, i, state, chase?.tailAmplitude ?? 4.1);
  }
  let lastPondFrame = null;
  function stepPond(t) {
    pondStep = lastPondFrame === null ? 0 : Math.max(0, Math.min(0.075, t - lastPondFrame));
    lastPondFrame = t;
    pondClaims.clear();
    for (let i = pondPellets.length - 1; i >= 0; i--) if (t - pondPellets[i].land > koiFeeding.foodLife) {
      pondPellets.splice(i, 1);
    }
    while (pondNips.length && t - pondNips[0].t > 0.62) pondNips.shift();
  }
  let lastPoses = null;
  function update(t, { still = false } = {}) {
    stepPond(t);
    if (t >= quietUntil) pondQuietFeed = [];
    if (still) return lastPoses ??= [0, 1].map((i) => koiPose(0, i, pondRoute(0, i)));
    return lastPoses = [0, 1].map((i) => advanceKoi(t, i));
  }
  function snapshot(t) {
    return {
      feeds: pondToken,
      bites: [...biteCount],
      pellets: pondPellets.map((p) => ({ ...p })),
      nips: pondNips.map((p) => ({ ...p })),
      quiet: pondQuietFeed.map((p) => [...p]),
      fish: koiChase.map((s, i) => s ? { x: s.x, y: s.y, angle: s.angle, mode: s.mode, restRemaining: Math.max(0, s.lingerUntil - t) } : { ...pondRoute(t, i), mode: "initial", restRemaining: 0 })
    };
  }
  const paintState = { pellets: pondPellets, nips: pondNips, get quiet() {
    return pondQuietFeed;
  } };
  return { feed, update, snapshot, paintState, canFeed: openPondWater };
}

// src/rooms/pond/pond-surface-motion.js
var { sin: sin5, PI: PI5 } = Math;
function forEachPondGlint(t, emit) {
  for (let j = 0; j < 76; j++) {
    const x = 94 + j * 73 % 423 + sin5(j + t) * 3, y = 675 + j * 37 % 101;
    emit(x, y, x + 3 + j % 6, y - 0.65, 0.15 + 0.135 * sin5(j + t * 1.65));
  }
}
var ringCenters = [[227, 708], [283, 720], [442, 691], [354, 747], [172, 684], [489, 730]];
function forEachPondRing(t, emit) {
  for (const [x, y] of ringCenters) {
    const f = (t * 0.18 + x * 0.3) % 1;
    emit(x, y, 12 + f * 22, 4 + f * 9, 0.43 * sin5(f * PI5));
  }
}
function pondPelletPose(p, t, flying) {
  if (flying !== t < p.land || t < p.start) return null;
  const q = Math.max(0, Math.min(1, (t - p.start) / (p.land - p.start))), s = 1 - q;
  const x = p.x + (p.sx - p.x) * s, y = p.y + (p.sy - p.y) * s - 15 * 4 * q * s + (flying ? 0 : sin5(t * 4 + p.x) * 0.6);
  return { x, y, q };
}
function union(a, b) {
  if (!a) return b;
  if (!b) return a;
  const l = Math.min(a[0], b[0]), t = Math.min(a[1], b[1]);
  return [l, t, Math.max(a[0] + a[2], b[0] + b[2]) - l, Math.max(a[1] + a[3], b[1] + b[3]) - t];
}
function pondFlightBounds(pellets, t, width = 560, height = 340) {
  let bounds3 = null;
  for (const p of pellets) {
    const pose = pondPelletPose(p, t, true);
    if (!pose) continue;
    const x = pose.x - 15, y = pose.y - 605, r = p.size + 3;
    const l = Math.max(0, Math.floor(x - r)), top2 = Math.max(0, Math.floor(y - r));
    const right = Math.min(width, Math.ceil(x + r)), bottom = Math.min(height, Math.ceil(y + r));
    if (right > l && bottom > top2) bounds3 = union(bounds3, [l, top2, right - l, bottom - top2]);
  }
  return bounds3;
}

// labs/world/pond-glint-batch.js
var LEVELS = 16;
var LOW = 0.015;
var SPAN = 0.27;
function glintOpacityBin(alpha) {
  return Math.max(0, Math.min(LEVELS - 1, Math.round((alpha - LOW) / SPAN * (LEVELS - 1))));
}
function glintOpacity(i) {
  return LOW + SPAN * i / (LEVELS - 1);
}
function createPondGlintBatch() {
  const buckets = Array.from({ length: LEVELS }, () => []);
  const colors = Array.from({ length: LEVELS }, (_, i) => "rgba(155,247,255," + glintOpacity(i) + ")");
  return (g, t) => {
    for (const b of buckets) b.length = 0;
    forEachPondGlint(t, (x, y, xx, yy, alpha) => {
      buckets[glintOpacityBin(alpha)].push(x, y, xx, yy);
    });
    g.lineWidth = 1;
    for (let i = 0; i < LEVELS; i++) {
      const b = buckets[i];
      if (!b.length) continue;
      g.beginPath();
      for (let j = 0; j < b.length; j += 4) {
        g.moveTo(b[j], b[j + 1]);
        g.lineTo(b[j + 2], b[j + 3]);
      }
      g.strokeStyle = colors[i];
      g.stroke();
    }
  };
}

// labs/world/koi-atlas.js
var KOI_ATLAS = Object.freeze({ width: 98, height: 60, originX: 44, originY: 29, columns: 16, phases: 32, amplitudes: [1.55, 2.4, 3.25, 4.1] });
var TAU4 = Math.PI * 2;
function tailPhase(t, i) {
  return t * 4.5 + 0.25 * Math.sin(t * 0.9 + i) + i;
}
function fishFrame(t, i, amplitude) {
  const a = KOI_ATLAS;
  const phase = Math.round((tailPhase(t, i) % TAU4 + TAU4) % TAU4 / TAU4 * a.phases) % a.phases;
  let band = 0;
  for (let k = 1; k < a.amplitudes.length; k++) if (Math.abs(amplitude - a.amplitudes[k]) < Math.abs(amplitude - a.amplitudes[band])) band = k;
  return band * a.phases + phase;
}
function fishCell(t, i, amplitude) {
  const a = KOI_ATLAS, index = fishFrame(t, i, amplitude);
  return [index % a.columns * a.width, Math.floor(index / a.columns) * a.height, a.width, a.height];
}
function drawKoiAtlas(g, atlas, { time: t, index: i, x, y, angle: angle2, chew, tailAmplitude }, compact = null) {
  const a = KOI_ATLAS;
  g.save();
  g.translate(x, y);
  g.scale(1, 0.56);
  g.rotate(angle2 + Math.PI + 0.3);
  const s = i ? 0.6 : 0.64;
  g.scale(s * (1 + 0.04 * chew), s * 1.48 * (1 - 0.06 * chew));
  g.shadowColor = "#042e52a0";
  g.shadowOffsetY = 3;
  g.shadowBlur = 3;
  drawTrimmed(g, atlas, compact?.entries[fishFrame(t, i, tailAmplitude)], fishCell(t, i, tailAmplitude), [-a.originX, -a.originY, a.width, a.height]);
  g.restore();
}

// labs/world/pond-painter.js
function createWorldPondPainter({ orange, blue, lilies, orangeAtlas, blueAtlas, koiCompact }) {
  const waterShape = pondWaterPath(), rim = pondRimClip(), fish = [orange, blue], paintGlints = createPondGlintBatch();
  function oval2(g, x, y, rx, ry, fill, stroke, width = 1) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.stroke();
    }
  }
  function feed(g, t, state, flying) {
    for (const p of state.pellets) {
      const pose = pondPelletPose(p, t, flying);
      if (!pose) continue;
      const { x, y } = pose;
      oval2(g, x, y, p.size, flying ? p.size * 0.94 : 1.1, "#cfaa6d", "#644c43", 0.58);
      g.fillStyle = "#f1d394";
      g.fillRect(x - 0.7, y - 0.68, 0.9, 0.7);
      if (!flying && t - p.land < 0.5) {
        const age = (t - p.land) * 2;
        oval2(g, x, y, 2 + 7 * age, 0.9 + 2.4 * age, null, "rgba(184,239,225," + 0.45 * (1 - age) + ")", 0.68);
      }
    }
    if (flying) return;
    for (const [x, y] of state.quiet) oval2(g, x, y, 7, 2.6, null, "#b0ebda80", 0.7);
    for (const { x, y, t: at } of state.nips) {
      const f = (t - at) / 0.62;
      oval2(g, x, y, 3 + 13 * f, 1.2 + 4 * f, null, "rgba(183,241,230," + 0.62 * (1 - f) + ")", 0.78);
      if (f < 0.6) oval2(g, x + 4 * f, y - 6 * f, 0.82, 1.05, "rgba(225,255,240," + 0.58 * (1 - f) + ")");
    }
  }
  function surface(g, t, poses, state, still = false) {
    g.save();
    g.translate(-75, -665);
    g.lineJoin = "round";
    g.lineCap = "round";
    g.clip(waterShape);
    g.clip(rim, "evenodd");
    paintGlints(g, still ? 0 : t);
    poses.forEach((pose, i) => {
      const atlas = i ? blueAtlas : orangeAtlas;
      if (atlas) drawKoiAtlas(g, atlas, pose, koiCompact?.[i ? "blue" : "orange"]);
      else paintKoi(g, fish[i], pose);
    });
    forEachPondRing(still ? 0 : t, (x, y, rx, ry, alpha) => oval2(g, x, y, rx, ry, null, "rgba(143,228,234," + alpha + ")", 1));
    feed(g, t, state, false);
    g.drawImage(lilies, 160, 666);
    g.restore();
  }
  function flight2(g, t, state) {
    g.save();
    g.translate(-15, -605);
    g.lineJoin = "round";
    g.lineCap = "round";
    feed(g, t, state, true);
    g.restore();
  }
  return { surface, flight: flight2 };
}

// src/engine/animation/room-clock.js
function createRoomClock() {
  const clock2 = {
    time: 0,
    last: -1,
    paused: false,
    advance(ms, freeze) {
      if (!freeze) clock2.time += Math.min(0.12, Math.max(0, (ms - clock2.last) / 1e3));
      clock2.last = ms;
      return clock2.time;
    },
    resetLast(ms) {
      clock2.last = ms;
    },
    invalidate() {
      clock2.paused = false;
    },
    settle(freeze) {
      clock2.paused = freeze;
    }
  };
  return clock2;
}

// labs/world/performance-profile.js
var SLOT_MS = 1e3 / 60;
function series(capacity) {
  const data = new Float64Array(capacity);
  let count = 0, next = 0;
  return {
    add(value) {
      if (!Number.isFinite(value) || value < 0) return;
      data[next] = value;
      next = (next + 1) % capacity;
      count++;
    },
    reset() {
      count = next = 0;
    },
    values() {
      const size = Math.min(count, capacity);
      return Array.from({ length: size }, (_, i) => data[(next - size + i + capacity) % capacity]);
    },
    count: () => count
  };
}
var round = (n) => Math.round(n * 1e3) / 1e3;
function summarize(samples) {
  if (!samples.length) return { count: 0, meanMs: null, p50Ms: null, p95Ms: null, p99Ms: null, worstMs: null };
  const sorted = [...samples].sort((a, b) => a - b);
  const percentile = (p) => round(sorted[Math.ceil(sorted.length * p) - 1]);
  return {
    count: sorted.length,
    meanMs: round(sorted.reduce((sum, value) => sum + value, 0) / sorted.length),
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
    worstMs: round(sorted.at(-1))
  };
}
function createFrameProfile({ now = () => performance.now(), hidden = false, capacity = 3600 } = {}) {
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 7200) throw new Error("Invalid profile sample capacity");
  const gaps = series(capacity), work = series(capacity), resumes = series(64);
  const stageSeries = { queue: series(capacity), render: series(capacity), cacheBuild: series(capacity) };
  const tails = [], interactions = [], pending = /* @__PURE__ */ new Map(), awaitingOpenFrame = /* @__PURE__ */ new Map();
  let priorValid = false, priorWork = 0, priorQueue = null, priorRender = null, priorCache = 0, priorAttempts = 0, cacheMs = 0, cacheAttempts = 0;
  const push = (a, v) => {
    if (a.length === 128) a.shift();
    a.push(v);
  };
  function beginFrame() {
    cacheMs = cacheAttempts = 0;
  }
  function cacheBuild(ms) {
    if (recording && !suspended && Number.isFinite(ms) && ms >= 0) {
      cacheMs += ms;
      cacheAttempts++;
    }
  }
  function openRequest(name, inputTimestamp, mode2) {
    if (!recording || suspended || !["dailyDive", "mailbox"].includes(name)) return;
    const at = now();
    pending.set(name, { name, mode: mode2, requestMs: at, inputMs: Number.isFinite(inputTimestamp) && inputTimestamp >= 0 && inputTimestamp <= at ? inputTimestamp : null });
  }
  function opened(name) {
    if (!recording || suspended || !["dailyDive", "mailbox"].includes(name)) return;
    const at = now(), r = pending.get(name) || { name, mode: "unattributed", requestMs: null, inputMs: null };
    pending.delete(name);
    awaitingOpenFrame.set(name, { ...r, openMs: at });
  }
  function clearTransient() {
    priorValid = false;
    pending.clear();
    awaitingOpenFrame.clear();
    beginFrame();
  }
  const startup = {};
  const moduleStart = now();
  startup.moduleStartMs = round(moduleStart);
  let recording = true, since = moduleStart, last = null, visible = hidden ? null : moduleStart, visibleTotal = 0, firstVisible = visible, awaitingRender = visible, suspended = hidden, callbackCount = 0, visibilityChanges = 0, firstRenderMs = null;
  function stopVisible(at) {
    if (visible !== null) visibleTotal += Math.max(0, at - visible);
    visible = null;
  }
  function visibility(isHidden, at = now()) {
    if (suspended === isHidden) return;
    suspended = isHidden;
    visibilityChanges++;
    last = null;
    clearTransient();
    if (isHidden) {
      stopVisible(at);
      awaitingRender = null;
    } else {
      if (firstVisible === null) firstVisible = at;
      awaitingRender = at;
      if (recording) visible = at;
    }
  }
  function mark(name, at = now()) {
    if (!(name in startup)) startup[name] = round(at);
  }
  function frame(timestamp, began, completed, stages = null) {
    if (!Number.isFinite(timestamp) || !Number.isFinite(began) || !Number.isFinite(completed) || completed < began || suspended) return;
    if (firstRenderMs === null) {
      firstRenderMs = completed;
      mark("firstRafRenderCompleteMs", completed);
    }
    if (awaitingRender !== null) {
      if (recording && firstVisible !== awaitingRender) resumes.add(completed - awaitingRender);
      awaitingRender = null;
    }
    if (!recording) return;
    const gap = last !== null && timestamp > last ? timestamp - last : null;
    if (gap !== null) {
      gaps.add(gap);
      if (gap > 25) push(tails, { callbackGapMs: round(gap), previousFrame: priorValid ? { workMs: round(priorWork), queueMs: priorQueue === null ? null : round(priorQueue), renderMs: priorRender === null ? null : round(priorRender), cacheBuildMs: round(priorCache), cacheBuildAttempts: priorAttempts } : null });
    }
    last = timestamp;
    work.add(completed - began);
    callbackCount++;
    if (stages) {
      stageSeries.queue.add(stages.queue);
      stageSeries.render.add(stages.render);
      stageSeries.cacheBuild.add(cacheMs);
    }
    priorValid = true;
    priorWork = completed - began;
    priorQueue = stages?.queue ?? null;
    priorRender = stages?.render ?? null;
    priorCache = cacheMs;
    priorAttempts = cacheAttempts;
    if (awaitingOpenFrame.size) for (const [name, r] of awaitingOpenFrame) {
      if (completed >= r.openMs) {
        push(interactions, { name, mode: r.mode, inputToOpenRequestMs: r.inputMs === null || r.requestMs === null ? null : round(r.requestMs - r.inputMs), openRequestToCompleteMs: r.requestMs === null ? null : round(r.openMs - r.requestMs), openCompleteToNextRenderMs: round(completed - r.openMs), inputToNextRenderMs: r.inputMs === null ? null : round(completed - r.inputMs) });
        awaitingOpenFrame.delete(name);
      }
    }
  }
  function pause(at = now()) {
    if (!recording) return;
    recording = false;
    stopVisible(at);
    last = null;
    clearTransient();
  }
  function resume(at = now()) {
    if (recording) return;
    recording = true;
    last = null;
    clearTransient();
    if (!suspended) visible = at;
  }
  function reset(at = now()) {
    gaps.reset();
    work.reset();
    resumes.reset();
    for (const values2 of Object.values(stageSeries)) values2.reset();
    tails.length = interactions.length = 0;
    clearTransient();
    last = null;
    callbackCount = visibilityChanges = visibleTotal = 0;
    since = at;
    visible = recording && !suspended ? at : null;
  }
  function report(at = now()) {
    const gapSamples = gaps.values(), workSamples = work.values(), resumeSamples = resumes.values();
    const gapStats = summarize(gapSamples);
    return {
      recording,
      hidden: suspended,
      visibilityChanges,
      sessionAgeMs: round(Math.max(0, at - since)),
      recordedVisibleMs: round(visibleTotal + (visible === null ? 0 : Math.max(0, at - visible))),
      sampleCapacity: capacity,
      callbackCount,
      attribution: { caveat: "Previous callback synchronous work is not proof of causation. Cache attempts are inclusive within render; next render is CPU completion, not visual presentation. Hover may include deliberate dwell.", stages: Object.fromEntries(Object.entries(stageSeries).map(([k, v]) => [k, summarize(v.values())])), longGaps: tails.slice(), interactions: interactions.slice() },
      callbackGap: {
        ...gapStats,
        totalCount: gaps.count(),
        droppedOldest: gaps.count() - gapSamples.length,
        meanCallbackHz: gapStats.meanMs > 0 ? round(1e3 / gapStats.meanMs) : null,
        medianCallbackHz: gapStats.p50Ms > 0 ? round(1e3 / gapStats.p50Ms) : null,
        gapsOver25Ms: gapSamples.filter((g) => g > SLOT_MS * 1.5).length,
        estimatedMissed60HzSlots: gapSamples.reduce((n, g) => n + Math.max(0, Math.round(g / SLOT_MS) - 1), 0)
      },
      frameWork: { ...summarize(workSamples), totalCount: work.count(), droppedOldest: work.count() - workSamples.length },
      returnToFirstRafRender: { ...summarize(resumeSamples), totalCount: resumes.count() },
      startup: {
        ...startup,
        firstVisibleMs: firstVisible === null ? null : round(firstVisible),
        firstVisibleToRafRenderMs: firstRenderMs === null || firstVisible === null ? null : round(firstRenderMs - firstVisible)
      },
      // Raw bounded samples in order for reproducible external calculations.
      raw: {
        callbackGapMs: gapSamples.map(round),
        frameWorkMs: workSamples.map(round),
        returnToFirstRafRenderMs: resumeSamples.map(round)
      }
    };
  }
  return { frame, mark, visibility, pause, resume, reset, report, beginFrame, cacheBuild, openRequest, opened, isRecording: () => recording };
}
function appendText(parent, tag, value) {
  const el = parent.ownerDocument.createElement(tag);
  el.textContent = value;
  parent.append(el);
  return el;
}
function metadata(doc, canvas2, getWorld) {
  const meta = (name) => doc.querySelector('meta[name="' + name + '"]')?.content || null;
  const view = doc.defaultView, world = getWorld() || {};
  return {
    build: meta("realm-build") || "unstamped",
    assetSet: meta("realm-asset-set") || "unstamped",
    urlPath: view.location.pathname,
    viewportCSS: [view.innerWidth, view.innerHeight],
    devicePixelRatio: view.devicePixelRatio,
    backing: [canvas2.width, canvas2.height],
    effectiveBackingScale: [canvas2.width / Math.max(1, view.innerWidth), canvas2.height / Math.max(1, view.innerHeight)],
    visibilityState: doc.visibilityState,
    parked: world.parked ?? null,
    sceneFrames: world.frames ?? null,
    trustedMoves: world.moves ?? null,
    suspendCount: world.suspends ?? null,
    userAgent: view.navigator.userAgent,
    reducedMotion: view.matchMedia("(prefers-reduced-motion: reduce)").matches
  };
}
var LABEL = "Callback cadence and synchronous frame work are browser-side proxies, not compositor presentation or physical display FPS.";
function mountWorldProfiler({ enabled, canvas: canvas2, doc = document, getWorld = () => globalThis.world } = {}) {
  if (!enabled) return null;
  const view = doc.defaultView;
  const profiler2 = createFrameProfile({ now: () => view.performance.now(), hidden: doc.hidden });
  doc.addEventListener("visibilitychange", () => profiler2.visibility(doc.hidden));
  const root = doc.createElement("details");
  root.id = "realm-performance";
  root.style.cssText = [
    "position:fixed",
    "z-index:2147483000",
    "right:12px",
    "bottom:12px",
    "max-width:min(480px,calc(100% - 24px))",
    "max-height:calc(100% - 24px)",
    "overflow:auto",
    "padding:8px 12px",
    "box-sizing:border-box",
    "background:#142333",
    "color:#f5f4e8",
    "border:1px solid #819aa9",
    "border-radius:8px",
    "font:13px/1.45 system-ui,sans-serif",
    "cursor:auto",
    "pointer-events:auto",
    "color-scheme:dark"
  ].join(";");
  root.addEventListener("keydown", (e) => e.stopPropagation());
  root.addEventListener("keyup", (e) => e.stopPropagation());
  appendText(root, "summary", "Performance capture \u2014 recording").style.cursor = "pointer";
  const blurb = appendText(root, "p", "Use the world normally, switch among your tabs, then pause and copy or download the report. " + LABEL + " Nothing is uploaded automatically.");
  blurb.style.maxWidth = "48ch";
  const out = appendText(root, "pre", "Select Refresh after using the world.");
  out.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0;max-height:30vh;overflow:auto";
  const controls = doc.createElement("div");
  controls.style.cssText = "display:flex;flex-wrap:wrap;gap:6px";
  root.append(controls);
  const status = appendText(root, "p", "");
  status.setAttribute("role", "status");
  status.style.margin = "6px 0 0";
  const button = (name, click) => {
    const b = appendText(controls, "button", name);
    b.type = "button";
    b.style.cssText = "font:inherit;padding:6px 8px;cursor:pointer";
    b.addEventListener("click", click);
    return b;
  };
  function snapshot() {
    return {
      schema: "personal-realm-world-profile/v1",
      caveat: LABEL,
      clock: "Raw RAF timestamps and synchronous performance.now() before/after update + render; excludes hidden periods, uses latest bounded samples. 60 Hz missed slots are estimates.",
      context: metadata(doc, canvas2, getWorld),
      ...profiler2.report()
    };
  }
  function refresh() {
    const s = snapshot(), g = s.callbackGap, w = s.frameWork, r = s.returnToFirstRafRender;
    const show = (value) => value === null ? "\u2014" : value;
    const timings = (v) => `p50 ${show(v.p50Ms)} \xB7 p95 ${show(v.p95Ms)} \xB7 p99 ${show(v.p99Ms)} \xB7 worst ${show(v.worstMs)} ms`;
    out.textContent = [
      `Callback cadence (mean): ${show(g.meanCallbackHz)} callbacks/s`,
      `Gap: ${timings(g)}`,
      `Frame work: ${timings(w)}`,
      `Missed 60 Hz slots (estimate): ${g.estimatedMissed60HzSlots}`,
      `Return to render: ${timings(r)}`,
      `First visible to render: ${show(s.startup.firstVisibleToRafRenderMs)} ms`,
      `Samples: ${g.count} / ${g.totalCount} gaps; ${s.recordedVisibleMs} ms visible capture`,
      `Backing: ${s.context.backing.join(" \xD7 ")}; DPR ${s.context.devicePixelRatio}`,
      `Build: ${s.context.build}`
    ].join("\n");
  }
  button("Refresh", refresh);
  const toggle = button("Pause", () => {
    if (profiler2.isRecording()) profiler2.pause();
    else profiler2.resume();
    toggle.textContent = profiler2.isRecording() ? "Pause" : "Resume";
    root.querySelector("summary").textContent = "Performance capture \u2014 " + (profiler2.isRecording() ? "recording" : "paused");
    refresh();
  });
  button("Reset", () => {
    profiler2.reset();
    refresh();
    status.textContent = "Samples cleared.";
  });
  button("Copy JSON", async () => {
    try {
      await view.navigator.clipboard.writeText(JSON.stringify(snapshot(), null, 2));
      status.textContent = "Report copied.";
    } catch {
      status.textContent = "Clipboard unavailable. Use Download JSON.";
    }
  });
  button("Download JSON", () => {
    const blob = new view.Blob([JSON.stringify(snapshot(), null, 2)], { type: "application/json" });
    const url = view.URL.createObjectURL(blob), a = doc.createElement("a");
    a.href = url;
    a.download = "realm-performance.json";
    root.append(a);
    a.click();
    a.remove();
    view.setTimeout(() => view.URL.revokeObjectURL(url), 1e3);
    status.textContent = "Report downloaded.";
  });
  root.addEventListener("toggle", () => {
    if (root.open) refresh();
  });
  doc.body.append(root);
  return profiler2;
}

// labs/world/world.js
var PURE_EFFECTS = /* @__PURE__ */ new Set(["sky-city", "windmill", "brass-scope", "orrery", "wall-clock", "desk-chair-model"]);
var pureEffect = (id) => PURE_EFFECTS.has(id) || id.startsWith("stool-");
var canvas = document.querySelector("canvas");
var params = new URLSearchParams(location.search);
var profiler = mountWorldProfiler({ enabled: params.get("measure") === "1", canvas });
canvas.dataset.boot = document.hidden ? "deferred" : "loading";
await waitUntilVisible(document);
profiler?.mark("visibleBootStartMs");
canvas.dataset.boot = "loading";
var ctx = canvas.getContext("2d", { alpha: false });
var viewportPlates = createViewportPlateCache({ enabled: !params.has("no-cache-plates"), profileBuild: profiler ? (ms) => profiler.cacheBuild(ms) : null });
var json = async (url) => {
  const response = await fetch(url);
  if (response.ok === false) throw Error("Missing world asset: " + url);
  return response.json();
};
var asset = "../assets/layered/";
var [map, branches] = await Promise.all([
  json("world.json"),
  json(asset + "blossom-motion.json")
]);
profiler?.mark("sceneManifestReadyMs");
var painter = painterSlots(map);
var changedPrinter = params.has("printer-changed-damage");
var recurringDamage = migratedEffectBounds(map, { changedPrinter });
var depthAssets = map.depthOcclusion && !params.has("no-extra-depth") ? fetch("world-depth-alpha.bin").then(async (response) => {
  if (!response.ok) throw Error("Missing authored depth alpha");
  return new Uint8Array(await response.arrayBuffer());
}) : null;
var sprites = {};
var rects = {};
var paths2 = {
  sky: asset + "sky.webp",
  branches: asset + "blossom-branches.png",
  veil: asset + "prepared-waterfall/waterfall-veil.png",
  streaks: asset + "prepared-waterfall/waterfall-streaks.png",
  headings: "player-headings.webp"
};
var loadHit = (name, size) => fetch(name + "-hit.bin").then(async (r) => {
  if (!r.ok) throw Error(name + " hit missing");
  const a = new Uint8Array(await r.arrayBuffer());
  if (a.length !== size[0] * size[1]) throw Error(name + " hit size");
  return a;
});
var cityMask = map.exterior ? loadHit("city", [333, 165]) : null;
var scopeMask = map.telescope ? loadHit("scope", [158, 203]) : null;
var orreryMask = map.orrery ? fetch("orrery-hit.bin").then(async (r) => {
  if (!r.ok) throw Error("Orrery hit missing");
  const a = new Uint8Array(await r.arrayBuffer());
  if (a.length !== 339 * 344) throw Error("Orrery mask");
  return a;
}) : null;
var deskMask = map.desk ? fetch("desk-hit.bin").then(async (r) => {
  if (!r.ok) throw Error("Desk hit mask unavailable");
  const a = new Uint8Array(await r.arrayBuffer());
  if (a.length !== 159 * 161) throw Error("Desk mask length");
  return a;
}) : null;
var printerMask = map.printer ? fetch("printer-hit.bin").then(async (r) => {
  if (!r.ok) throw Error("Printer hit mask unavailable");
  const a = new Uint8Array(await r.arrayBuffer());
  if (a.length !== map.printerMask.size[0] * map.printerMask.size[1]) throw Error("Printer hit mask size");
  return a;
}) : null;
var mailMask = map.mailbox ? Promise.all(Object.entries(map.mailMasks).map(async ([n, m]) => {
  const r = await fetch(n + "-hit.bin");
  if (!r.ok) throw Error("Mailbox mask unavailable");
  const a = new Uint8Array(await r.arrayBuffer());
  if (a.length !== m.size[0] * m.size[1]) throw Error("Mailbox mask size");
  return [n, a];
})) : null;
var mediaMask = map.media ? Promise.all(Object.entries(map.mediaMasks).map(async ([n, m]) => {
  const r = await fetch(n + "-hit.bin");
  if (!r.ok) throw Error("Media mask unavailable");
  const a = new Uint8Array(await r.arrayBuffer());
  if (a.length !== m.size[0] * m.size[1]) throw Error("Media mask size");
  return [n, a];
})) : null;
var catMask = map.cat ? fetch("cat-hit.bin").then((r) => {
  if (!r.ok) throw new Error("Cat alpha mask unavailable");
  return r.arrayBuffer();
}) : null;
var pondAssets = map.pond ? Promise.all([
  json("pond/pond.json"),
  fetch("pond/water-hit.bin").then((r) => {
    if (!r.ok) throw new Error("Pond hit mask unavailable");
    return r.arrayBuffer();
  })
]) : null;
if (map.cat) Object.assign(paths2, { cat: "cat.png", seated: "player-seated.webp" });
if (map.playerCompact) {
  delete paths2.headings;
  delete paths2.seated;
  paths2.playerCompact = "player-compact.webp";
}
if (map.exterior) paths2.exteriorAtlas = "exterior-atlas.png";
if (map.telescope) paths2.scopeAtlas = "scope-atlas.png";
if (map.orrery) paths2.orreryAtlas = "orrery-atlas.png";
if (map.clock) paths2.clockFace = "clock-face.png";
if (map.kitchenActors) {
  paths2.kitchenFridge = "fridge-atlas.png";
  for (const [i, id] of kitchenPanIds.entries()) paths2[id] = "pan-" + i + ".png";
}
if (map.stools) for (const s of map.stools) paths2["stool-" + s.i] = "stool-" + s.i + ".png";
if (map.loungeSeats) paths2.beanbag = "beanbag.png";
if (map.mugs) for (const n of ["coffee-table", "table-clean-left", "table-clean-right", "cup-left", "cup-right"]) paths2[n] = n + ".png";
if (map.deskCompact) paths2.deskCompact = "desk-compact.png";
else if (map.desk) Object.assign(paths2, { deskRear: "desk-rear.png", deskFront: "desk-front.png" });
if (map.shelves) Object.assign(paths2, { shelfSource: "shelf-source.png", shelfAtlas: "shelf-atlas.png" });
if (map.journal) paths2.journalAtlas = "journal-atlas.png";
if (map.mailbox) Object.assign(paths2, { mailbox: "mailbox.png", "mail-door": "mail-door.png" });
if (map.animals) Object.assign(paths2, { frogRock: "frog-rock.png", frogPerched: "frog-perched.png", turtleBank: "turtle-bank.png", turtlePosed: "turtle-posed.png" });
if (map.pond) {
  paths2.lilies = "pond/lilies.png";
  if (map.koiAtlas && !params.has("strip-koi")) Object.assign(paths2, { orangeAtlas: "pond/orange-atlas.png", blueAtlas: "pond/blue-atlas.png" });
  else Object.assign(paths2, { orange: "pond/orange.png", blue: "pond/blue.png" });
}
for (const [name, l, t, r, b] of map.layers) {
  paths2[name] = name + ".webp";
  rects[name] = [l / 1.5 - 28, t / 1.5 - 53, (r - l) / 1.5, (b - t) / 1.5];
}
async function bootVisible() {
  while (document.hidden) {
    canvas.dataset.boot = "deferred";
    await waitUntilVisible(document);
  }
  canvas.dataset.boot = "loading";
}
var decodeImages = async () => {
  await bootVisible();
  return Promise.all(Object.entries(paths2).map(async ([name, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    sprites[name] = image;
  }));
};
await Promise.all([
  cityMask,
  scopeMask,
  orreryMask,
  deskMask,
  printerMask,
  mailMask,
  mediaMask,
  catMask,
  pondAssets,
  depthAssets,
  decodeImages()
]);
await bootVisible();
profiler?.mark("imageDecodeCompleteMs");
if (map.playerCompact) {
  for (const k of ["headings", "seated"]) sprites[k] = { atlas: sprites.playerCompact, compactEntries: map.playerCompact.entries[k] };
}
var depthPainter = depthAssets ? createDepthPainter(prepareDepthOcclusion(map.depthOcclusion, await depthAssets)) : null;
var pond = null;
var pondPainter = null;
var pondPoses = null;
var flightDirty = null;
var priorFlightDirty = null;
if (pondAssets) {
  const [meta, mask] = await pondAssets;
  pond = createWorldPond(new Uint8Array(mask), meta.mask.bankBox);
  pondPainter = createWorldPondPainter({ ...sprites, koiCompact: map.koiCompact });
}
var animals = map.animals ? createPondAnimals() : null;
var actorPaint = map.animals ? worldPaintHelpers(ctx) : null;
var actorState = animals?.update(0);
var animalFlight = null;
var priorAnimalFlight = null;
var actorDamage = [];
var cat = map.cat ? createLoungeCat(map.boxes.cat) : null;
var catHit = cat ? new Uint8Array(await catMask) : null;
if (cat && catHit.length !== map.catSprite.size[0] * map.catSprite.size[1]) throw new Error("Invalid cat hit mask");
var petPose = null;
var previousPet = null;
var { depthGroups, railPaths } = createSceneGeometry(false);
var tree = map.boxes["blossom-sway"];
var flow = map.boxes["water-flow"];
var clock = createRoomClock();
var keys = /* @__PURE__ */ new Set();
var stats = window.world = {
  frames: 0,
  hits: 0,
  moves: 0,
  suspends: 0,
  draws: 0,
  time: 0,
  depth: "front",
  parked: false,
  backingPixels: canvas.width * canvas.height,
  pixels: [...new Set(Object.values(sprites).map((i) => i.atlas ?? i))].reduce((n, i) => n + i.width * i.height, 0)
};
if (depthPainter) stats.depthOcclusion = depthPainter.snapshot;
var depthProbeCounters = params.has("depth-probe-profile") ? { frames: 0, maskedFrames: 0, rollingMaskedFrames: 0, retainedFrames: 0, retainedMaskedFrames: 0 } : null;
if (depthProbeCounters) stats.depthProbe = depthProbeCounters;
var depthCompositeCache = !params.has("no-depth-composite-cache");
var avatarRetention = params.has("retain-avatar-damage") ? createAvatarRetention() : null;
if (avatarRetention) stats.avatarRetainedFrames = 0;
if (pond) stats.pondState = () => pond.snapshot(stats.time);
if (animals) stats.animalState = () => structuredClone(actorState);
if (cat) stats.catState = () => structuredClone(petPose);
var noop2 = () => {
};
var reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
var lamp;
var journal;
var journalAt = -100;
var previousJournal = false;
var journalButton = null;
var lit = -100;
var shelfPaint = /* @__PURE__ */ new Map();
var shelfPaths = /* @__PURE__ */ new Map();
var shelfButtons = [];
var priorShelves = /* @__PURE__ */ new Set();
var orrery = map.orrery ? createOrreryController() : null;
var orreryHit = orreryMask ? await orreryMask : null;
var orreryState = null;
var orreryButton = null;
var cityHit = cityMask ? await cityMask : null;
var scopeHit = scopeMask ? await scopeMask : null;
var cityAt = -100;
var scopeAt = -100;
var priorCity = -1;
var priorWind = -1;
var priorScope = -1;
var priorScopeAge = 100;
var cityButton = null;
var scopeButton = null;
var bumpCity = () => {
  if (!reducedMotion.matches) cityAt = clock.time;
};
var focusScope = () => {
  if (!reducedMotion.matches) scopeAt = clock.time;
};
var turnOrrery = () => orrery?.activate(clock.time, reducedMotion.matches);
var turnJournal = () => {
  if (map.journal && !reducedMotion.matches) journalAt = clock.time;
};
var library = registerLibrary({
  stage: new EventTarget(),
  registerSprite: noop2,
  registerArt(id, label, box, source, draw) {
    if (map.shelves && SHELF_IDS.includes(id)) {
      const shape = id === "library-east" ? "M674.2 248L730.5 234V339.4L679 353.7L674.2 352.3Z" : "M673 246.3L731.5 233.7V339.1L679 353.8L673 352Z";
      shelfPaint.set(id, { source, path: new Path2D(shape), paint: draw.authoredSplit.effect });
    }
  },
  getContext: () => ctx,
  getAccents: noop2,
  getTime: () => stats.time,
  ...worldPaintHelpers(ctx),
  cyan: "#a5fbff",
  cut(d) {
    let p = shelfPaths.get(d);
    if (!p) {
      p = new Path2D(d);
      shelfPaths.set(d, p);
    }
    ctx.save();
    ctx.clip(p);
    ctx.drawImage(sprites.shelfSource, SHELF_SOURCE[0], SHELF_SOURCE[1]);
    ctx.restore();
  },
  motion: { checked: true },
  reduce: reducedMotion,
  gold: "#ffe58a",
  journalAtlas: map.journal ? (key) => ({ image: sprites.journalAtlas, rect: journalCell(key), trim: map.journalCompact?.entries[key - 1] }) : null,
  star(x, y, r, c) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = c;
    ctx.beginPath();
    for (let j = 0; j < 8; j++) {
      const d = j % 2 ? r * 0.23 : r;
      ctx.lineTo(d * Math.cos(j * Math.PI / 4), d * Math.sin(j * Math.PI / 4) * 1.38);
    }
    ctx.fill();
    ctx.restore();
  },
  bakedGroundLight: noop2,
  halo: (...a) => paintRadialHalo(ctx, ...a),
  registerNook(id, label, box, source, path2, draw) {
    if (id === "reading-lamp")
      lamp = {
        source,
        path: new Path2D(path2),
        paint: draw.authoredSplit.effect
      };
    if (id === "open-journal" && map.journal) journal = { source, path: new Path2D(path2), paint: draw.authoredSplit.effect };
  }
});
var turnShelves = () => {
  if (map.shelves && !reducedMotion.matches) for (const id of SHELF_IDS) library.toggleShelf(id, clock.time);
};
function lantern(t) {
  const [x, y, w, h] = map.boxes["reading-lamp"], [u, v, b, d] = lamp.source;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(w / b, h / d);
  ctx.translate(-u, -v);
  lamp.paint(t, t - lit);
  ctx.restore();
}
var player = null;
var previous = null;
var burst = -100;
var full = true;
var raf = 0;
var unit;
var left;
var top;
var fixed = params.has("pose");
var legacyFlight = params.has("static-player");
var nativeMediaMasks = mediaMask ? Object.fromEntries(await mediaMask) : null;
var media = nativeMediaMasks ? createWorldLoungeMedia(ctx, map, nativeMediaMasks, reducedMotion, { fixed }) : null;
if (media) stats.mediaState = media.snapshot;
var printer = printerMask ? createWorldPrinter(ctx, map, await printerMask, reducedMotion, { fixed }) : null;
if (printer) stats.printerState = printer.snapshot;
var heading = createPlayerHeading();
var drive = createWorldDrive(map);
var driveFloorClip = createFloorClip(drive.surfaces);
var playerDriveEnabled = !!sprites.seated && !params.has("no-player-drive");
var priorDriveShadow = null;
var desk = map.desk ? createDeskMotion() : null;
var deskHit = deskMask ? await deskMask : null;
var deskPose = null;
var priorDeskPose = null;
var deskButton = null;
var priorDeskActive = false;
var lastDeskTravel = -100;
var sitDesk = (point, anchor = point) => {
  if (!desk) return false;
  if (!desk.start(point, heading.angle, clock.time, clock.time - lastDeskTravel < 0.14 ? heading.travel : [0, 0], reducedMotion.matches, anchor)) return false;
  cat?.leave();
  mugs2?.stop();
  return true;
};
var playWii = (point) => {
  desk?.detach(clock.time);
  if (cat.startWii(point, heading.angle, clock.time, reducedMotion.matches)) media.wakeWii();
};
var loungeSeats = map.loungeSeats && !fixed ? createLoungeSeatTargets(map, nativeMediaMasks, (place, point, before) => {
  desk?.detach(clock.time);
  return cat.sitAt(place, point, heading.angle, clock.time, reducedMotion.matches, false, before ?? point);
}, playWii) : null;
if (map.loungeSeats) stats.wiiState = () => ({ state: cat.wiiState(stats.time), shot: media.wiiShot() });
if (map.loungeSeats) stats.seatState = () => ({ pose: structuredClone(petPose), bagScale: cat.bagScale(stats.time) });
var prevBag = [1, 1];
var previousClock = -1;
var prevStools = [0, 0, 0];
var priorPetalFrame = null;
var kitchenActors = map.kitchenActors ? createKitchenActors(map.kitchenActors) : null;
var kitchenButtons = [];
var kitchenState = kitchenActors?.update(0, reducedMotion.matches);
var previousKitchen = kitchenState;
if (kitchenActors) stats.kitchenActors = () => structuredClone(kitchenState);
if (map.stools) stats.stoolState = () => ({ pose: structuredClone(petPose), pressure: cat.stoolPressure(stats.time, reducedMotion.matches) });
var sipPose = null;
var previousSip = null;
var mugs2 = map.mugs ? createWorldMugs(ctx, map, sprites, nativeMediaMasks["coffee-table"], reducedMotion, {
  fixed,
  clock: () => clock.time,
  begin: () => {
    desk?.detach(clock.time);
    cat?.leave();
    keys.clear();
  },
  finish: (point, a) => {
    player = point;
    heading.set(a);
  }
}) : null;
if (mugs2) stats.mugState = mugs2.snapshot;
var frameQueue = createWorldFrameQueue();
var ui = null;
var menuOpen = false;
var lastMouse = null;
var catButton = null;
var priorMailActive = false;
var mailbox = mailMask ? createWorldMailbox(ctx, map, sprites, Object.fromEntries(await mailMask), reducedMotion, { fixed, clock: () => clock.time, onOpenRequest: profiler ? (name, timestamp, mode2) => profiler.openRequest(name, timestamp, mode2) : void 0, open: () => {
  desk?.detach(clock.time);
  library.setBookPointer(-1, -1);
  mugs2?.stop();
  cat?.leave();
  keys.clear();
  profiler?.opened("mailbox");
} }) : null;
if (mailbox) stats.mailboxState = mailbox.snapshot;
var layoutKey;
function resize() {
  if (document.hidden) return false;
  const density = Math.min(
    devicePixelRatio,
    Math.sqrt(21e5 / Math.max(1, innerWidth * innerHeight))
  );
  const width = Math.max(1, Math.floor(innerWidth * density));
  const height = Math.max(1, Math.floor(innerHeight * density));
  const key = [innerWidth, innerHeight, width, height].join("/");
  if (layoutKey === key && canvas.width === width && canvas.height === height) return false;
  layoutKey = key;
  avatarRetention?.reset();
  viewportPlates.reset();
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  stats.backingPixels = width * height;
  unit = Math.min(
    (innerWidth - 2 * Math.min(26, Math.max(8, innerWidth * 0.012))) / 1344,
    innerHeight / 862
  );
  left = (innerWidth - 1344 * unit) / 2;
  top = (innerHeight - 756 * unit) / 2;
  full = true;
  for (const [id, b] of [...shelfButtons, ...kitchenButtons]) {
    const [x, y, w, h] = map.boxes[id];
    Object.assign(b.style, { left: left + x * unit + "px", top: top + y * unit + "px", width: w * unit + "px", height: h * unit + "px" });
  }
  for (const [button, id] of [[cityButton, "sky-city"], [scopeButton, "brass-scope"]]) if (button) {
    const [x, y, w, h] = map.boxes[id];
    Object.assign(button.style, { left: left + x * unit + "px", top: top + y * unit + "px", width: w * unit + "px", height: h * unit + "px" });
  }
  if (orreryButton) {
    const [x, y, w, h] = map.boxes.orrery;
    Object.assign(orreryButton.style, { left: left + x * unit + "px", top: top + y * unit + "px", width: w * unit + "px", height: h * unit + "px" });
  }
  if (deskButton) {
    const [x, y, w, h] = map.boxes["desk-chair-model"];
    Object.assign(deskButton.style, { left: left + x * unit + "px", top: top + y * unit + "px", width: w * unit + "px", height: h * unit + "px" });
  }
  if (journalButton) {
    const [x, y, w, h] = map.boxes["open-journal"];
    Object.assign(journalButton.style, { left: left + x * unit + "px", top: top + y * unit + "px", width: w * unit + "px", height: h * unit + "px" });
  }
  ui?.resize();
  media?.resize(left, top, unit);
  loungeSeats?.resize(left, top, unit);
  printer?.resize(left, top, unit);
  mugs2?.resize(left, top, unit);
  mailbox?.resize(left, top, unit);
  if (catButton) {
    const [x, y, w, h] = map.boxes.cat;
    Object.assign(catButton.style, { left: left + x * unit + "px", top: top + y * unit + "px", width: w * unit + "px", height: h * unit + "px" });
  }
  return true;
}
function pointer(e) {
  if (menuOpen || mailbox?.isOpen()) return;
  if (map.ui) {
    lastMouse = { x: e.clientX, y: e.clientY };
    if (e.pointerType === "mouse") document.documentElement.classList.add("realm-mouse");
  }
  const next = [(e.clientX - left) / unit, (e.clientY - top) / unit];
  if (e.isTrusted) stats.moves++;
  if (e.type === "pointermove" && mugs2?.keepsPointer(next[0], next[1], unit)) return;
  mugs2?.stop();
  if (player) {
    heading.steer(next[0] - player[0], next[1] - player[1]);
    if (Math.hypot(next[0] - player[0], next[1] - player[1]) > 0) lastDeskTravel = clock.time;
  }
  player = next;
  if (map.shelves) library.setBookPointer(...next);
  cat?.move(next, clock.time, reducedMotion.matches);
  desk?.move(next, clock.time, reducedMotion.matches);
}
canvas.onpointermove = pointer;
canvas.onpointerleave = (e) => {
  library.setBookPointer(-1, -1);
  if (!menuOpen && !mailbox?.isOpen() && !ui?.contains(e?.relatedTarget)) {
    if (!sipPose) player = null;
  }
};
stats.treePetalState = () => Array.from({ length: 20 }, (_, i) => petalPose(i, stats.time, stats.time - burst));
function scatter() {
  burst = clock.time;
  stats.hits++;
}
canvas.onpointerdown = (e) => {
  if (menuOpen || mailbox?.isOpen()) return;
  const before = deskPose?.point ?? sipPose?.point ?? petPose?.point ?? player;
  pointer(e);
  const [x, y] = player;
  if (desk && spriteHit(deskHit, [159, 161], map.boxes["desk-chair-model"], [x, y], unit)) {
    sitDesk(before ?? player, player);
    return;
  }
  if (media?.action(x, y, unit) || printer?.action(x, y, unit) || mailbox?.action(x, y, unit, e.timeStamp) || mugs2?.action(x, y, unit, before)) return;
  if (cat) {
    if (spriteHit(catHit, map.catSprite.size, map.boxes.cat, [x, y], unit)) {
      desk?.detach(clock.time);
      cat.sit(player, heading.angle, clock.time, reducedMotion.matches);
      return;
    }
  }
  if (loungeSeats?.action(x, y, unit, before)) {
    desk?.detach(clock.time);
    return;
  }
  if (kitchenActors?.action(x, y, clock.time, reducedMotion.matches)) return;
  if (animals) {
    const contains = ([l2, t, w2, h2]) => x >= l2 && x <= l2 + w2 && y >= t && y <= t + h2;
    if (contains(map.boxes["frog-hit"])) {
      animals.jump(clock.time, reducedMotion.matches);
      return;
    }
    if (contains(map.boxes["turtle-hit"])) {
      animals.toggle(clock.time, reducedMotion.matches);
      return;
    }
  }
  if (pond) {
    const [px, py, pw, ph] = map.boxes["pond-flight"];
    const sx = 15 + (x - px) * 560 / pw, sy = 605 + (y - py) * 340 / ph;
    if (pond.feed(sx, sy, clock.time, { still: reducedMotion.matches })) return;
  }
  if (scopeHit && spriteHit(scopeHit, [158, 203], map.boxes["brass-scope"], [x, y], unit)) {
    focusScope();
    return;
  }
  if (cityHit && spriteHit(cityHit, [333, 165], map.boxes["sky-city"], [x, y], unit)) {
    bumpCity();
    return;
  }
  if (orrery && orreryState) {
    const [l2, v2, w2, h2] = map.boxes.orrery;
    if (spriteHit(orreryHit, [339, 344], map.boxes.orrery, [x, y], unit) || orreryPlanetHit(orreryState.frame, (x - l2) * 226 / w2, (y - v2) * 229 / h2)) {
      turnOrrery();
      return;
    }
  }
  if (journal) {
    const [l2, v2, w2, h2] = map.boxes["open-journal"], [a2, b2, c2, d2] = journal.source;
    if (ctx.isPointInPath(journal.path, a2 + (x - l2) * c2 / w2, b2 + (y - v2) * d2 / h2)) {
      turnJournal();
      return;
    }
  }
  for (const [id, s] of shelfPaint) {
    const [l2, v2, w2, h2] = map.boxes[id], [a2, b2, c2, d2] = s.source;
    if (ctx.isPointInPath(s.path, a2 + (x - l2) * c2 / w2, b2 + (y - v2) * d2 / h2)) {
      turnShelves();
      return;
    }
  }
  const [l, v, w, h] = map.boxes["reading-lamp"], [a, b, c, d] = lamp.source;
  if (ctx.isPointInPath(lamp.path, a + (x - l) * c / w, b + (y - v) * d / h)) {
    lit = clock.time;
    stats.lights = (stats.lights || 0) + 1;
  }
  if (x >= tree[0] && x <= tree[0] + tree[2] && y >= tree[1] && y <= tree[1] + tree[3])
    scatter();
};
onkeydown = (e) => {
  if (menuOpen || mailbox?.isOpen()) return;
  mugs2?.stop();
  if (e.code === "Space" && !e.repeat) scatter();
  if (e.key === "Escape") {
    desk?.detach(clock.time);
    cat?.leave();
    return;
  }
  if (e.key.startsWith("Arrow")) {
    desk?.detach(clock.time);
    cat?.leave();
    keys.add(e.key);
    player ??= [672, 378];
  }
};
onkeyup = (e) => keys.delete(e.key);
onblur = () => keys.clear();
function behind([x, y]) {
  for (const [id, box, band] of [
    ["blossom-tree", tree, "tree"],
    ["sofa", map.boxes.sofa, "sofa"],
    ["coffee-table", map.boxes["coffee-table"], "table"]
  ]) {
    const [l, t, w, h] = box;
    if (x < l - 18 || x > l + w + 18 || y < t || y > t + h + 30) continue;
    if (frontGap(box, depthGroups.find((g) => g.ids[0] === id).front, x, y) > 0)
      return band;
  }
  for (const { id, paths: paths3 } of railPaths) {
    if (!id.startsWith("stair-rail")) continue;
    for (const path2 of paths3)
      for (let i = 1; i < path2.length; i++) {
        const [a, b] = path2[i - 1], [c, d] = path2[i], u = Math.max(0, Math.min(1, (x - a) / (c - a || 1)));
        const gap = b + (d - b) * u - y;
        if (Math.abs(a + (c - a) * u - x) < 17 && gap > 0 && gap < 60)
          return "rails";
      }
  }
  return "front";
}
function paintTree(t) {
  const [x, y, w, h] = tree;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 260, h / 241);
  ctx.beginPath();
  ctx.rect(0, 0, 260, 241);
  ctx.clip();
  for (let i = 0; i < 20; i++) {
    const p = petalPose(i, t, t - burst);
    if (!p.visible) break;
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = "#ffd4ec";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 3, 1.5, p.angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawTrimmed(ctx, sprites.branches, map.blossomCompact?.entries[0], [0, 0, 260, 241], [0, 0, 260, 241]);
  const step = (map.step + Math.floor(t * 15)) % 108;
  stats.step = step;
  branches.forEach(([px, py, angles], i) => {
    const [l, v, b, d] = branchBounds[i];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angles[step]);
    drawTrimmed(
      ctx,
      sprites.branches,
      map.blossomCompact?.entries[i + 1],
      [(i + 1) % 4 * 260 + l, Math.floor((i + 1) / 4) * 241 + v, b, d],
      [l - px, v - py, b, d]
    );
    ctx.restore();
  });
  stats.draws += 13;
  ctx.restore();
}
function waterfall(t) {
  const [x, y, w, h] = flow;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 225, w / 225);
  ctx.beginPath();
  ctx.moveTo(6, 80);
  for (const [a, b] of [
    [56, 98],
    [112.5, 119],
    [169, 140],
    [218, 160],
    [216, 225 * h / w],
    [6, 225 * h / w]
  ])
    ctx.lineTo(a, b);
  ctx.closePath();
  ctx.clip();
  for (const [image, period, delay, alpha] of [
    [sprites.veil, 2.84, 0, 0.72],
    [sprites.streaks, 1.64, 0.546, 0.86]
  ]) {
    ctx.globalAlpha = alpha;
    for (let v = ((t + delay) / period % 1 - 1) * image.height; v < 225 * h / w; v += image.height) {
      ctx.drawImage(image, 0, v);
      stats.draws++;
    }
  }
  ctx.restore();
}
function pondPetals(t) {
  ctx.save();
  ctx.translate(152, 393);
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 5; i++) {
    const p = pondPetalPose(i, t);
    if (p.wet > 0) {
      ctx.globalAlpha = 0.54 * Math.sin(Math.PI * p.wet) * (1 - 0.22 * p.wet);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius, p.radius * 0.37, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#fff0ff";
      ctx.stroke();
    }
    ctx.globalAlpha = p.opacity * (1 - 0.35 * p.wet);
    ctx.beginPath();
    ctx.ellipse(p.petalX, p.petalY, 2.6, 1.1, p.angle, 0, Math.PI * 2);
    ctx.fillStyle = "#ffb9d8";
    ctx.strokeStyle = "#cf5795";
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function render(t, dt) {
  if (player && keys.size) {
    const before = player;
    player = [
      Math.max(
        0,
        Math.min(
          1344,
          player[0] + dt * 300 * (keys.has("ArrowRight") - keys.has("ArrowLeft"))
        )
      ),
      Math.max(
        0,
        Math.min(
          756,
          player[1] + dt * 300 * (keys.has("ArrowDown") - keys.has("ArrowUp"))
        )
      )
    ];
    heading.steer(player[0] - before[0], player[1] - before[1]);
  }
  if (!menuOpen) heading.step(dt, !reducedMotion.matches);
  stats.heading = heading.angle;
  stats.draws = 0;
  stats.time = t;
  petPose = cat?.update(t) ?? null;
  sipPose = mugs2?.update(t) ?? null;
  deskPose = desk?.update(t) ?? null;
  if (desk) stats.desk = desk.snapshot();
  media?.updateWii(cat?.wiiState(t), t);
  const catLayer = petPose && petPose.seatKind === "sofa" && (petPose.kind === "petting" || petPose.kind === "seated" || petPose.kind === "landing" && petPose.seated);
  const bagLayer = map.loungeSeats && petPose?.seatKind === "beanbag" && petPose.seated;
  const priorOrreryFrame = orreryState?.frame;
  if (orrery) {
    orreryState = orrery.update(t, reducedMotion.matches);
    stats.orrery = { ...orreryState.frame, active: orreryState.active, serial: orreryState.serial };
  }
  const rest = reducedMotion.matches, cityAge = rest ? 100 : t - cityAt, scopeAge = rest ? 100 : t - scopeAt;
  const cityTime = rest ? 0 : cityAge < 3 ? t : Math.floor(t * 30) / 30, windTime = rest ? 0 : Math.floor(t * 30) / 30, scopeTime = rest ? 0 : scopeAge < 3.3 ? t : Math.floor(t * 20) / 20;
  if (map.exterior) stats.exterior = { cityTime, windTime, cityAge };
  if (map.telescope) stats.telescope = { time: scopeTime, age: scopeAge };
  const clockStep = reducedMotion.matches ? 1e3 : 50;
  const wallTime = map.clock ? Math.floor(Date.now() / clockStep) * clockStep : 0;
  const clockDate = map.clock ? new Date(wallTime) : null;
  if (map.clock) stats.wallClock = { time: wallTime, hands: clockHands(clockDate) };
  const stoolValues = map.stools ? cat.stoolPressure(t, reducedMotion.matches) : prevStools;
  const stoolDamage = map.stools ? map.stools.filter((s) => stoolValues[s.i] !== prevStools[s.i]).map((s) => map.boxes["stool-" + s.i]) : [];
  const kitchenDamage = [];
  if (kitchenActors) {
    kitchenState = kitchenActors.update(t, reducedMotion.matches);
    if (kitchenState.cell !== previousKitchen.cell) kitchenDamage.push(map.boxes["kitchen-fridge"]);
    for (const [i, id] of kitchenPanIds.entries()) if (kitchenState.angles[i] !== previousKitchen.angles[i])
      kitchenDamage.push(panMotionBounds(map.boxes[id], map.kitchenActors.pans[i].entries[0].pivot, previousKitchen.angles[i], kitchenState.angles[i]));
  }
  const bagScale = map.loungeSeats ? cat.bagScale(t) : [1, 1];
  const mailActive = mailbox?.active(t) ?? false;
  const liveJournal = !!journal && journalActive(t, t - journalAt, reducedMotion.matches);
  if (journal) stats.journal = { active: liveJournal, age: t - journalAt };
  const liveShelves = new Set(map.shelves && !reducedMotion.matches ? SHELF_IDS.filter((id) => !library.shelfAtRest(id)) : []);
  if (map.shelves) stats.shelves = {
    live: [...liveShelves],
    down: SHELF_IDS.map((id) => library.shelves.get(id).down),
    angles: SHELF_IDS.map((id) => library.shelves.get(id).rows.map((row) => row.angles.slice()))
  };
  const bagDamage = map.loungeSeats && (bagScale.some((v) => v !== 1) || prevBag.some((v) => v !== 1)) ? map.boxes.beanbag : null;
  const visiblePlayer = deskPose?.point ?? sipPose?.point ?? petPose?.point ?? player;
  if (deskPose || sipPose || petPose || menuOpen || !player || legacyFlight) depthPainter?.reset();
  stats.depth = visiblePlayer ? behind(visiblePlayer) : "front";
  const drivePose = drive.update(playerDriveEnabled && !deskPose && !sipPose && !petPose && !menuOpen && !legacyFlight ? player : null, t, unit, !reducedMotion.matches);
  const driveShadow = drivePose?.shadow ?? null;
  stats.drive = drivePose;
  stats.playerLocator = null;
  const hand = petGeometry(petPose, map.boxes.cat, reducedMotion.matches);
  if (animals) {
    const next = animals.update(t);
    actorDamage = [];
    if (next.frog.state !== actorState.frog.state) actorDamage.push(map.boxes.frog);
    if (next.turtle.pose !== actorState.turtle.pose) actorDamage.push(map.boxes.turtle);
    actorState = next;
    animalFlight = actorState.frog.active ? map.boxes["frog-flight"] : null;
  }
  if (pond) {
    pondPoses = pond.update(t, { still: reducedMotion.matches });
    const r = pondFlightBounds(pond.paintState.pellets, t);
    const [x, y, w, h] = map.boxes["pond-flight"];
    flightDirty = r ? [x + r[0] * w / 560, y + r[1] * h / 340, r[2] * w / 560, r[3] * h / 340] : null;
  }
  const sx = canvas.width / innerWidth, sy = canvas.height / innerHeight;
  const ordinaryAvatar = !!player && !deskPose && !sipPose && !petPose && !menuOpen && !legacyFlight;
  const skipDesk = !!desk?.active, skipBag = ordinaryAvatar && !!(depthPainter || avatarRetention) && bagScale.some((v) => v !== 1);
  const projection2 = ordinaryAvatar && (depthPainter || avatarRetention) ? { scaleX: sx * unit, scaleY: sy * unit, offsetX: sx * left, offsetY: sy * top, unit, skipDesk, skipBag } : null;
  const ordinaryPaintKey = ordinaryAvatar && (avatarRetention || depthPainter && depthCompositeCache) ? drivePaintKey(heading.angle, t, !reducedMotion.matches, drivePose) : void 0;
  const avatarVisual = avatarRetention && ordinaryAvatar ? {
    point: player,
    paintKey: ordinaryPaintKey,
    band: stats.depth,
    shadow: driveShadow,
    view: { left, top, unit, sx, sy },
    depthEnabled: !!depthPainter,
    depthEpoch: depthPainter?.epoch ?? 0,
    skipDesk,
    skipBag
  } : null;
  let dirtyWorld = null, keepAvatarPixels = false;
  const petalFrame = { time: t, burst, step: (map.step + Math.floor(t * 15)) % 108 };
  const flowerDamage = params.has("wide-petals") ? [tree, [152, 393, 123, 186]] : petalDamage(tree, priorPetalFrame, petalFrame);
  stats.petalDamageArea = flowerDamage.reduce((n, r) => n + r[2] * r[3], 0);
  ctx.save();
  if (!full && !params.has("full")) {
    dirtyWorld = [];
    ctx.beginPath();
    const damage = [
      // Native painters are clipped to these exact authored supports.
      ...flowerDamage,
      flow,
      map.boxes["reading-lamp"],
      ...recurringDamage,
      ...map.exterior && cityTime !== priorCity ? [map.boxes["sky-city"]] : [],
      ...map.exterior && windTime !== priorWind ? [windmillMotionBounds(priorWind < 0 ? windTime : priorWind, windTime, map.boxes.windmill)] : [],
      ...map.telescope && scopeTime !== priorScope ? [scopeMotionBounds([priorScope < 0 ? scopeTime : priorScope, priorScopeAge], [scopeTime, scopeAge], map.boxes["brass-scope"])] : [],
      ...orreryState?.changed ? [orreryMotionBounds(priorOrreryFrame, orreryState.frame, map.boxes.orrery)] : [],
      // The lamp overlaps the clock edge: repaint the entire tiny clock
      // support to avoid fractional damage clips through its alpha pixels.
      ...map.clock ? [map.boxes["wall-clock"]] : [],
      ...stoolDamage,
      ...kitchenDamage,
      ...sipPose || previousSip ? [[420, 365, 170, 160]] : [],
      ...actorDamage,
      ...mailActive || priorMailActive ? [map.mailDamage] : [],
      ...liveJournal || previousJournal ? [map.boxes["open-journal"]] : [],
      ...desk && (desk.active || priorDeskActive) ? [map.boxes["desk-chair-model"]] : [],
      ...[deskPose?.point, priorDeskPose?.point].filter(Boolean).map(playerBounds),
      ...[.../* @__PURE__ */ new Set([...liveShelves, ...priorShelves])].map((id) => map.boxes[id]),
      ...bagDamage ? [[bagDamage[0] - 9, bagDamage[1] - 6, bagDamage[2] + 18, bagDamage[3] + 12]] : [],
      ...[previousPet?.wii && previousPet.point, petPose?.wii && petPose.point].filter(Boolean).map(([x, y]) => [x - 45, y - 50, 90, 80]),
      ...[previousPet?.seatPoint, petPose?.seatPoint].filter(Boolean).map(([x, y]) => [x - 34, y - 25, 68, 42]),
      ...[priorFlightDirty, flightDirty, priorAnimalFlight, animalFlight].filter(Boolean),
      ...hand || previousPet?.kind === "petting" ? [[395, 337, 118, 98]] : []
    ];
    if (avatarRetention?.matches(avatarVisual)) {
      const avatarDamage = [driveDamage(priorDriveShadow), driveDamage(driveShadow)].filter(Boolean);
      if (previous) avatarDamage.push(playerBounds(previous));
      if (player) avatarDamage.push(playerBounds(player));
      const petDamage = [previousPet?.point, petPose?.point].filter(Boolean).map(playerBounds);
      const scratch = depthPainter ? depthScratchRect(player, projection2) : null;
      keepAvatarPixels = avatarRetention.canKeep(avatarVisual, [...damage, ...petDamage], avatarDamage, scratch);
      if (!keepAvatarPixels) damage.push(...avatarDamage);
      damage.push(...petDamage);
    } else {
      damage.push(
        ...[driveDamage(priorDriveShadow), driveDamage(driveShadow)].filter(Boolean),
        ...[previous, player, previousPet?.point, petPose?.point].filter(Boolean).map(playerBounds)
      );
    }
    for (const [x, y, w, h] of damage) {
      const px = Math.floor((left + x * unit) * sx), py = Math.floor((top + y * unit) * sy), pw = Math.ceil(w * unit * sx) + 2, ph = Math.ceil(h * unit * sy) + 2;
      ctx.rect(px, py, pw, ph);
      dirtyWorld.push([((px - 1) / sx - left) / unit, ((py - 1) / sy - top) / unit, (pw + 2) / (sx * unit), (ph + 2) / (sy * unit)]);
    }
    ctx.clip();
  }
  ctx.setTransform(sx * unit, 0, 0, sy * unit, sx * left, sy * top);
  let avatarMasked = false, ordinaryPainted = false;
  if (keepAvatarPixels) {
    const last = avatarRetention.previousResult();
    avatarMasked = last.masked;
    stats.playerLocator = last.locator;
    stats.avatarRetainedFrames++;
  }
  const drawPlayer = () => {
    if (!visiblePlayer || menuOpen || keepAvatarPixels) return;
    if (deskPose) {
      const [x, y] = deskPose.point;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(...deskPose.scale);
      ctx.translate(-x, -y);
      drawHeading(ctx, deskPose.seated ? sprites.seated : sprites.headings, deskPose.point, deskPose.heading, t, !reducedMotion.matches);
      ctx.restore();
    } else if (sipPose) {
      mugs2.paintPlayer(sipPose, t);
    } else if (petPose) {
      const [x, y] = petPose.point;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(...petPose.scale);
      ctx.translate(-x, -y);
      drawHeading(ctx, petPose.seated || petPose.wii ? sprites.seated : sprites.headings, visiblePlayer, petPose.heading, t, !reducedMotion.matches);
      paintWiiProps(ctx, petPose, t, reducedMotion.matches);
      ctx.restore();
    } else if (legacyFlight) ctx.drawImage(sprites.player, player[0] - 17, player[1] - 36, 38, 44.667);
    else {
      if (driveShadow) paintDriveShadow(ctx, driveShadow, driveFloorClip);
      const paint = (g) => paintDriveAvatar(g, sprites, player, heading.angle, t, !reducedMotion.matches, drivePose);
      if (depthPainter?.draw(ctx, player, projection2, paint, drivePose?.extension > 1e-3, depthCompositeCache ? ordinaryPaintKey : void 0)) {
        avatarMasked = true;
        stats.draws++;
      } else paint(ctx);
      ordinaryPainted = true;
    }
    stats.draws++;
  };
  const avatar = (band) => {
    if (!deskPose?.occlude && !sipPose && !catLayer && !bagLayer && stats.depth === band) drawPlayer();
  };
  const avatarLocator = (band) => {
    if (!drivePose || avatarMasked || keepAvatarPixels || stats.depth !== band) return;
    const id = band === "tree" ? "blossom-tree" : band === "sofa" ? "sofa" : band === "table" ? "coffee-table" : null;
    if (!id) return;
    if (id === "blossom-tree" ? !drive.onTreeFoot(player) : !avatarMaskOverlap(nativeMediaMasks?.[id], map.mediaMasks?.[id], player)) return;
    const box = id === "blossom-tree" ? tree : map.boxes[id];
    const group = depthGroups.find((g) => g.ids[0] === id);
    if (!box || !group) return;
    const gap = frontGap(box, group.front, ...player);
    if (gap <= 0) return;
    stats.playerLocator = id;
    ctx.save();
    ctx.globalAlpha = 1 - 0.62 * Math.min(1, gap * unit / 8);
    paintDriveAvatar(ctx, sprites, player, heading.angle, t, !reducedMotion.matches, drivePose);
    ctx.restore();
    stats.draws++;
  };
  stats.plateSourcePixels = 0;
  stats.plateFullPixels = 0;
  stats.plateDraws = 0;
  stats.skippedPureEffects = 0;
  stats.cacheDraws = 0;
  stats.cacheSourcePixels = 0;
  stats.sparsePlates = 0;
  const cropped = dirtyWorld && !params.has("no-crop");
  let cacheTouched = false;
  const plate = (image, rect2, support) => {
    const w = image.naturalWidth, h = image.naturalHeight;
    stats.plateFullPixels += w * h;
    const cached = viewportPlates.draw(ctx, image, rect2, [sx * unit, sy * unit, sx * left, sy * top], [canvas.width, canvas.height], cropped ? dirtyWorld : null, support);
    if (cached) {
      if (cached.sparse) stats.sparsePlates++;
      stats.cacheDraws += cached.draws;
      stats.cacheSourcePixels += cached.sourcePixels;
      stats.plateDraws += cached.draws;
      stats.draws += cached.draws;
      cacheTouched = true;
      return;
    }
    const crops = plateSubrects(rect2, w, h, cropped ? dirtyWorld : null);
    for (const crop of crops) {
      if (crop.full) ctx.drawImage(image, ...rect2);
      else ctx.drawImage(image, ...crop.source, ...crop.dest);
      stats.plateSourcePixels += crop.source[2] * crop.source[3];
      stats.plateDraws++;
      stats.draws++;
    }
  };
  const layer = (name) => plate(sprites[name], rects[name], params.has("no-sparse") ? void 0 : map.alphaSupport?.[name]);
  const paintDesk = (side) => {
    const box = map.boxes["desk-chair-model"];
    if (map.deskCompact) {
      const d = deskCompactDraw(map.deskCompact.entries[side][deskFrame(desk.angle)], box);
      ctx.drawImage(sprites.deskCompact, ...d.source, ...d.dest);
    } else ctx.drawImage(side === "rear" ? sprites.deskRear : sprites.deskFront, ...deskCell(desk.angle), ...box);
    stats.draws++;
  };
  const paintBand = (name) => {
    for (const slot of painter[name]) {
      if (slot.plate) layer(slot.plate);
      else if (cropped && pureEffect(slot.effect) && !dirtyIntersects(map.boxes[slot.effect], dirtyWorld)) {
        stats.skippedPureEffects++;
        continue;
      } else if (slot.effect === "water-crest") {
        paintInBox(ctx, map.boxes[slot.effect], 240, 140, () => paintWaterfallCrest(ctx, reducedMotion.matches ? 0 : t));
      } else if (slot.effect === "coffee-table") {
        if (sipPose && !menuOpen) mugs2.paintPlayer(sipPose, t);
        mugs2.paintTable(sipPose);
        if (sipPose && !menuOpen) mugs2.paintProps(sipPose);
      } else if (slot.effect === "sky-city") {
        paintInBox(ctx, map.boxes[slot.effect], 296, 154, () => paintCitadelAtlas(ctx, sprites.exteriorAtlas, map.exterior.tiles, cityTime, cityAge));
        stats.draws += 9;
      } else if (slot.effect === "windmill") {
        paintInBox(ctx, map.boxes[slot.effect], 110, 144, () => paintWindmillAtlas(ctx, sprites.exteriorAtlas, map.exterior.tiles, windTime));
        stats.draws += 3;
      } else if (slot.effect === "brass-scope") {
        paintInBox(ctx, map.boxes[slot.effect], 148, 178, () => paintScopeAtlas(ctx, sprites.scopeAtlas, map.telescope.tiles, scopeTime, scopeAge));
        stats.draws += 2;
      } else if (slot.effect === "orrery") {
        paintInBox(ctx, map.boxes.orrery, 226, 229, () => {
          stats.draws += paintOrreryAtlas(ctx, sprites.orreryAtlas, map.orrery.parts, orreryState.frame);
        });
      } else if (slot.effect === "wall-clock") {
        paintInBox(ctx, map.boxes[slot.effect], 34, 46, () => {
          ctx.drawImage(sprites.clockFace, 0, 0);
          paintClockHands(ctx, clockDate);
        });
        stats.draws++;
      } else if (kitchenActorIds.includes(slot.effect)) {
        stats.draws += paintKitchenActor(ctx, sprites, map.kitchenActors, slot.effect, kitchenState, map.boxes[slot.effect]);
      } else if (slot.effect.startsWith("stool-")) {
        const i = Number(slot.effect.slice(6));
        drawTrimmed(ctx, sprites[slot.effect], map.stoolCompact?.[i]?.entries[stoolValues[i] + 18], stoolCell(stoolValues[i], map.stools[i].rasterCell), map.boxes[slot.effect]);
        stats.draws++;
      } else if (slot.effect === "desk-chair-model") {
        paintDesk("rear");
        if (!deskPose?.occlude) paintDesk("front");
      } else if (shelfPaint.has(slot.effect)) {
        const id = slot.effect, box = map.boxes[id], s = shelfPaint.get(id);
        if (liveShelves.has(id)) {
          const [a, b, c, d] = s.source;
          paintInBox(ctx, box, c, d, () => {
            ctx.translate(-a, -b);
            ctx.lineCap = ctx.lineJoin = "round";
            s.paint(t, Infinity);
          });
        } else ctx.drawImage(sprites.shelfAtlas, ...shelfCell(id, library.shelves.get(id).down), ...box);
      } else if (slot.effect === "open-journal") {
        if (liveJournal) {
          const [x, y, w, h] = map.boxes[slot.effect], [a, b, c, d] = journal.source;
          paintInBox(ctx, [x, y, w, h], c, d, () => {
            ctx.translate(-a, -b);
            journal.paint(t, t - journalAt);
          });
        }
      } else if (slot.effect === "printer") {
        printer.paint(t);
      } else if (["mailbox", "mail-door", "mail-flag", "mail-letter"].includes(slot.effect)) {
        mailbox.paint(slot.effect, t);
      } else if (slot.effect === "mountain-screen") {
        media.paint(t);
      } else if (slot.effect === "beanbag") {
        const [x, y, w, h] = map.boxes.beanbag;
        ctx.save();
        ctx.translate(x + w * 0.54, y + h * 0.86);
        ctx.scale(...bagScale);
        ctx.translate(-x - w * 0.54, -y - h * 0.86);
        ctx.drawImage(sprites.beanbag, x, y, w, h);
        ctx.restore();
        if (bagLayer) drawPlayer();
      } else if (slot.effect === "cat") {
        if (map.loungeSeats) paintCushionContact(ctx, petPose, reducedMotion.matches);
        const right = catLayer && petPose.side === "right" && !menuOpen;
        const left2 = catLayer && !right && !menuOpen;
        if (right) {
          drawPlayer();
          paintPetArm(ctx, hand);
        }
        const petting = petPose?.kind === "petting";
        paintInBox(ctx, map.boxes.cat, 58, 30, () => {
          const still = reducedMotion.matches, breath = still ? 0 : sleepBreath(t), purr = petting && !still ? 0.012 * (1 + Math.sin(t * 7)) : 0;
          ctx.translate(29, 25.8);
          ctx.scale(1 + 8e-3 * breath, 1 + 0.034 * breath + purr);
          ctx.translate(-29, -25.8);
          ctx.drawImage(sprites.cat, 0, 0, 58, 30);
        });
        if (left2) {
          drawPlayer();
          paintPetArm(ctx, hand);
        }
        if (right || left2) paintPetGlove(ctx, hand);
      } else if (slot.effect === "cat-dreams") {
        paintInBox(ctx, map.boxes[slot.effect], 48, 55, () => drawCatSleepMarks(ctx, t, { still: reducedMotion.matches, petting: petPose?.kind === "petting" }));
      } else if (slot.effect === "pond-surface") {
        paintInBox(ctx, map.boxes[slot.effect], 470, 130, () => pondPainter.surface(ctx, t, pondPoses, pond.paintState, reducedMotion.matches));
      } else if (slot.effect === "pond-flight" && flightDirty) {
        paintInBox(ctx, map.boxes[slot.effect], 560, 340, () => pondPainter.flight(ctx, t, pond.paintState));
      } else if (slot.effect === "frog") {
        ctx.drawImage(actorState.frog.state === "perched" ? sprites.frogPerched : sprites.frogRock, ...map.boxes.frog);
      } else if (slot.effect === "turtle") {
        if (!actorState.turtle.active)
          ctx.drawImage(actorState.turtle.target ? sprites.turtlePosed : sprites.turtleBank, ...map.boxes.turtle);
        else paintInBox(ctx, map.boxes.turtle, 40, 29, () => {
          ctx.lineJoin = "round";
          ctx.lineCap = "round";
          drawPondTurtle(ctx, actorState.turtle.pose, actorPaint);
        });
      } else if ((slot.effect === "frog-flight" || slot.effect === "frog-splash") && actorState.frog.active) {
        const high = actorState.frog.phase < 0.7;
        if (slot.effect === "frog-flight" === high)
          paintInBox(ctx, map.boxes[slot.effect], 110, 85, () => drawPondFrogFlight(ctx, actorState.frog.phase, actorPaint));
      }
    }
  };
  const skyScale = Math.max(innerWidth / 1344, innerHeight / 756) / unit;
  ctx.fillStyle = "#101829";
  ctx.fillRect(
    -left / unit,
    -top / unit,
    innerWidth / unit,
    innerHeight / unit
  );
  plate(sprites.sky, [672 - 672 * skyScale, 378 - 378 * skyScale, 1344 * skyScale, 756 * skyScale]);
  paintBand("base");
  avatar("tree");
  paintTree(t);
  avatarLocator("tree");
  paintBand("pond");
  waterfall(t);
  paintBand("house");
  lantern(t);
  avatar("sofa");
  paintBand("sofa");
  avatarLocator("sofa");
  avatar("table");
  paintBand("table");
  avatarLocator("table");
  pondPetals(t);
  avatar("rails");
  paintBand("rails");
  avatar("front");
  if (deskPose?.occlude) {
    drawPlayer();
    paintDesk("front");
  }
  ctx.restore();
  if (cacheTouched) stats.cachedPlates = viewportPlates.snapshot();
  priorPetalFrame = petalFrame;
  previous = player;
  priorDriveShadow = driveShadow;
  avatarRetention?.remember(avatarVisual, ordinaryPainted || keepAvatarPixels ? { masked: avatarMasked, locator: stats.playerLocator } : null);
  previousPet = petPose ? { point: petPose.point, kind: petPose.kind, seatPoint: petPose.seatPoint, wii: !!petPose.wii } : null;
  priorCity = cityTime;
  priorWind = windTime;
  priorScope = scopeTime;
  priorScopeAge = scopeAge;
  prevBag = bagScale;
  previousClock = wallTime;
  prevStools = stoolValues;
  previousKitchen = kitchenState;
  previousSip = sipPose;
  priorMailActive = mailActive;
  previousJournal = liveJournal;
  priorDeskPose = deskPose;
  priorDeskActive = desk?.active ?? false;
  priorShelves = liveShelves;
  priorFlightDirty = flightDirty;
  priorAnimalFlight = animalFlight;
  if (depthProbeCounters) {
    depthProbeCounters.frames++;
    if (avatarMasked) {
      depthProbeCounters.maskedFrames++;
      if (drivePose?.extension > 1e-3) depthProbeCounters.rollingMaskedFrames++;
    }
    if (keepAvatarPixels) {
      depthProbeCounters.retainedFrames++;
      if (avatarMasked) depthProbeCounters.retainedMaskedFrames++;
    }
  }
  stats.frames++;
  full = false;
}
var drawingFailed = false;
function unready(state) {
  delete canvas.dataset.ready;
  canvas.dataset.boot = state;
}
function drawingError(error) {
  drawingFailed = true;
  cancelAnimationFrame(raf);
  unready("failed");
  canvas.dispatchEvent(new CustomEvent("world-failure", { detail: error }));
}
function present(t, dt) {
  render(t, dt);
  if (!document.hidden && !ctx.isContextLost?.() && canvas.dataset.boot !== "ready") {
    canvas.dataset.boot = "ready";
    canvas.dataset.ready = "";
  }
}
function tick(ms) {
  if (document.hidden || drawingFailed || ctx.isContextLost?.()) return;
  try {
    const profileStart = profiler ? performance.now() : 0;
    profiler?.beginFrame();
    const prev = clock.time, t = clock.advance(ms, false);
    const queueStart = profiler ? performance.now() : 0;
    frameQueue.flush(ms);
    const queueEnd = profiler ? performance.now() : 0;
    present(t, t - prev);
    if (profiler) {
      const end = performance.now();
      profiler.frame(ms, profileStart, end, { queue: queueEnd - queueStart, render: end - queueEnd });
    }
    raf = requestAnimationFrame(tick);
  } catch (error) {
    drawingError(error);
  }
}
function start() {
  if (drawingFailed) return;
  cancelAnimationFrame(raf);
  if (document.hidden) {
    if (stats.parked) return;
    stats.suspends++;
    stats.parked = true;
    unready("parked");
    viewportPlates.reset();
    stats.cachedPlates = viewportPlates.snapshot();
    depthPainter?.release();
    drive.reset();
    priorDriveShadow = null;
    avatarRetention?.reset();
    if (canvas.width !== 1) canvas.width = 1;
    if (canvas.height !== 1) canvas.height = 1;
    layoutKey = null;
    stats.backingPixels = 1;
    keys.clear();
    return;
  }
  try {
    stats.parked = false;
    resize();
    unready("rendering");
    clock.resetLast(performance.now());
    full = true;
    if (fixed) present(0, 0);
    else raf = requestAnimationFrame(tick);
  } catch (error) {
    drawingError(error);
  }
}
addEventListener("resize", () => {
  if (drawingFailed || document.hidden) return;
  try {
    if (resize()) start();
  } catch (error) {
    drawingError(error);
  }
});
document.addEventListener("visibilitychange", start);
canvas.addEventListener("contextlost", () => {
  avatarRetention?.reset();
  if (drawingFailed || stats.parked) return;
  cancelAnimationFrame(raf);
  unready("restoring");
});
canvas.addEventListener("contextrestored", start);
if (fixed)
  stats.pose = (point, t = 0, angle2 = -Math.PI * 0.75) => {
    player = point;
    drive.reset();
    heading.set(angle2);
    full = true;
    render(t, 0);
  };
if (cat && !fixed) {
  catButton = document.createElement("button");
  catButton.type = "button";
  catButton.className = "world-cat-action";
  catButton.setAttribute("aria-label", "Sit beside and pet the cat");
  catButton.addEventListener("click", () => {
    const [x, y, w, h] = map.boxes.cat;
    desk?.detach(clock.time);
    cat.sit([x + w * 0.22, y + h * 0.5], heading.angle, clock.time, reducedMotion.matches);
  });
  document.body.append(catButton);
}
if (desk && !fixed) {
  deskButton = document.createElement("button");
  deskButton.type = "button";
  deskButton.className = "world-cat-action";
  deskButton.setAttribute("aria-label", "Sit and swivel at the desk");
  deskButton.addEventListener("click", () => sitDesk([991, 427]));
  document.body.append(deskButton);
}
if (map.shelves && !fixed) for (const id of SHELF_IDS) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "world-cat-action";
  b.setAttribute("aria-label", "Tip books on the " + (id === "library-east" ? "east" : "west") + " shelf");
  b.addEventListener("click", turnShelves);
  document.body.append(b);
  shelfButtons.push([id, b]);
}
if (!fixed) {
  const add = (label, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "world-cat-action";
    b.setAttribute("aria-label", label);
    b.addEventListener("click", fn);
    document.body.append(b);
    return b;
  };
  if (kitchenActors) {
    kitchenButtons.push(["kitchen-fridge", add("Open or close the refrigerator", () => kitchenActors.toggle(clock.time, reducedMotion.matches))]);
    for (const [i, id] of kitchenPanIds.entries()) kitchenButtons.push([id, add("Swing hanging pan " + (i + 1), () => kitchenActors.swing(i, clock.time))]);
  }
  if (cityHit) cityButton = add("Nudge the floating citadel", bumpCity);
  if (scopeHit) scopeButton = add("Focus the brass telescope", focusScope);
}
if (orrery && !fixed) {
  orreryButton = document.createElement("button");
  orreryButton.type = "button";
  orreryButton.className = "world-cat-action";
  orreryButton.setAttribute("aria-label", "Turn the celestial orrery");
  orreryButton.addEventListener("click", turnOrrery);
  document.body.append(orreryButton);
}
if (journal && !fixed) {
  journalButton = document.createElement("button");
  journalButton.type = "button";
  journalButton.className = "world-cat-action";
  journalButton.setAttribute("aria-label", "Turn the journal pages");
  journalButton.addEventListener("click", turnJournal);
  document.body.append(journalButton);
}
resize();
if (map.ui && !fixed) {
  ui = mountWorldDailyDive({
    heading,
    frameQueue,
    location: () => lastMouse,
    move: pointer,
    resume(x, y) {
      lastMouse = { x, y };
      player = [(x - left) / unit, (y - top) / unit];
    },
    geometry: () => ({ left, top, unit }),
    reduce: reducedMotion,
    resolveAsset: (name) => new URL("../assets/" + name, location.href).href,
    onOpenRequest: profiler ? (name, timestamp, mode2) => profiler.openRequest(name, timestamp, mode2) : void 0,
    onOpen() {
      desk?.detach(clock.time);
      library.setBookPointer(-1, -1);
      mugs2?.stop();
      cat?.leave();
      menuOpen = true;
      stats.menuOpen = true;
      keys.clear();
      profiler?.opened("dailyDive");
    },
    onClose() {
      menuOpen = false;
      stats.menuOpen = false;
      if (lastMouse) document.documentElement.classList.add("realm-mouse");
      if (!document.hidden) render(clock.time, 0);
    }
  });
  stats.menuOpen = false;
}
start();

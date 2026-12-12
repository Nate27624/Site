export function inPolygon([x, y], polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[j];
    const [bx, by] = polygon[i];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export function pointSegmentDistance([x, y], [ax, ay], [bx, by]) {
  const lengthSquared = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / lengthSquared));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
}

export function interpolateProfile(x, profile) {
  if (!profile?.length) return 0;
  if (x <= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i += 1) {
    const [ax, ay] = profile[i - 1];
    const [bx, by] = profile[i];
    if (x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax || 1);
  }
  return profile.at(-1)[1];
}

export function routeGraph(points, edges, start, end) {
  if (!points[start] || !points[end]) return null;
  const queue = [[start]];
  const seen = new Set([start]);
  while (queue.length) {
    const path = queue.shift();
    const node = path.at(-1);
    if (node === end) return path.slice(1);
    for (const edge of edges) {
      const other = edge[0] === node ? edge[1] : edge[1] === node ? edge[0] : null;
      if (other && !seen.has(other)) {
        seen.add(other);
        queue.push([...path, other]);
      }
    }
  }
  return null;
}

export function clearSegment(a, b, walkable, samplesPerUnit = 2) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * samplesPerUnit));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    if (!walkable([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false;
  }
  return true;
}

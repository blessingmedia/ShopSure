// Small deterministic baseline, shared by catalog and query decoding.
// Color, foreground layout and edge texture; NOT semantic AI recognition.
export function describePixels(rgba, width, height) {
  const hist = Array(64).fill(0),
    grid = Array(48).fill(0),
    counts = Array(16).fill(0),
    edges = Array(8).fill(0),
    background = [0, 0, 0];
  for (const [x, y] of [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ])
    for (let c = 0; c < 3; c++)
      background[c] += rgba[(y * width + x) * 4 + c] / 4;
  let foreground = 0,
    energy = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4,
        r = rgba[i],
        g = rgba[i + 1],
        b = rgba[i + 2];
      if (
        rgba[i + 3] < 64 ||
        Math.hypot(r - background[0], g - background[1], b - background[2]) < 42
      )
        continue;
      foreground++;
      hist[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)]++;
      const cell =
        Math.min(3, Math.floor((y * 4) / height)) * 4 +
        Math.min(3, Math.floor((x * 4) / width));
      counts[cell]++;
      grid[cell * 3] += r / 255;
      grid[cell * 3 + 1] += g / 255;
      grid[cell * 3 + 2] += b / 255;
      if (x < width - 1 && y < height - 1) {
        const dx = (rgba[i + 4] + rgba[i + 5] + rgba[i + 6] - r - g - b) / 3,
          dy =
            (rgba[i + width * 4] +
              rgba[i + width * 4 + 1] +
              rgba[i + width * 4 + 2] -
              r -
              g -
              b) /
            3,
          magnitude = Math.hypot(dx, dy) / 360;
        const angle = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
        edges[Math.min(7, Math.floor(angle * 8))] += magnitude;
        energy += magnitude;
      }
    }
  for (let i = 0; i < 64; i++) hist[i] /= foreground || 1;
  for (let i = 0; i < 48; i++) grid[i] /= counts[Math.floor(i / 3)] || 1;
  return {
    hist,
    grid,
    occupancy: counts.map((n) => n / ((width * height) / 16)),
    edges: edges.map((n) => n / (energy || 1)),
    foreground: foreground / (width * height),
    energy: energy / (width * height),
  };
}
const difference = (a, b) =>
  a.reduce((s, v, i) => s + Math.abs(v - (b[i] || 0)), 0);
export function featureDistance(a, b) {
  return (
    (0.6 * difference(a.hist, b.hist)) / 2 +
    (0.2 * difference(a.grid, b.grid)) / 48 +
    (0.12 * difference(a.occupancy, b.occupancy)) / 16 +
    (0.08 * difference(a.edges, b.edges)) / 2
  );
}
export function rankVisualMatches(
  query,
  entries,
  { limit = 8, maxDistance = 0.4 } = {},
) {
  if (query.foreground < 0.015 || query.energy < 0.0001) return [];
  const byProduct = new Map();
  for (const entry of entries) {
    const distance = featureDistance(query, entry.descriptor);
    if (distance > maxDistance) continue;
    const prior = byProduct.get(entry.id);
    if (!prior || prior.distance > distance)
      byProduct.set(entry.id, { id: entry.id, distance, image: entry.image });
  }
  const ranked = [...byProduct.values()].sort(
    (a, b) => a.distance - b.distance,
  );
  return ranked
    .filter(
      (r) =>
        r.distance <= Math.min(maxDistance, (ranked[0]?.distance || 0) + 0.14),
    )
    .slice(0, limit);
}

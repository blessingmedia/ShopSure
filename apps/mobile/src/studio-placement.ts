export type Placement = { x: number; y: number; scale: number };
export const centre: Placement = { x: 0, y: 0, scale: 1 };
export function place(x: number, y: number, scale: number): Placement {
  const size = Math.min(2, Math.max(0.35, scale));
  const limit = Math.min(0.6, 0.5 + size / 2 - 0.2);
  const clamp = (v: number) => Math.min(limit, Math.max(-limit, v));
  return { x: clamp(x), y: clamp(y), scale: size };
}
export function toSource(x: number, y: number, p: Placement) {
  return [(x - 0.5 - p.x) / p.scale + 0.5, (y - 0.5 - p.y) / p.scale + 0.5];
}

type Touch = {
  pageX: number;
  pageY: number;
  locationX: number;
  locationY: number;
};
export function contact(touches: readonly Touch[]) {
  const [a, b = a] = touches;
  return {
    count: touches.length,
    x: (a.locationX + b.locationX) / 2,
    y: (a.locationY + b.locationY) / 2,
    span: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY),
  };
}

// Scale around the two-finger midpoint, in the fitted image's coordinates.
export function transformPhoto(
  p: Placement,
  start: ReturnType<typeof contact>,
  end: ReturnType<typeof contact>,
  width: number,
  height: number,
  crop = false,
) {
  if (start.count !== end.count || !width || !height) return p;
  const zoom = start.span > 4 ? end.span / start.span : 1;
  const scale = Math.max(crop ? 1 : 0.35, Math.min(2, p.scale * zoom));
  const limit = (scale - 1) / 2;
  function axis(offset: number, a: number, b: number, length: number) {
    const value =
      b - length / 2 - ((a - length / 2 - offset * length) * scale) / p.scale;
    if (Math.abs(value) <= 4) return 0;
    return crop
      ? Math.max(-limit, Math.min(limit, value / length))
      : value / length;
  }
  return place(
    axis(p.x, start.x, end.x, width),
    axis(p.y, start.y, end.y, height),
    scale,
  );
}

export function cropOrigin(
  width: number,
  height: number,
  w: number,
  h: number,
  p: Placement,
  rotation: number,
) {
  const [x, y] =
    rotation === 90
      ? [p.y, -p.x]
      : rotation === 180
        ? [-p.x, -p.y]
        : rotation === 270
          ? [-p.y, p.x]
          : [p.x, p.y];
  const origin = (full: number, part: number, offset: number) =>
    Math.max(
      0,
      Math.min(full - part, Math.round((full - part) / 2 - offset * part)),
    );
  return { originX: origin(width, w, x), originY: origin(height, h, y) };
}

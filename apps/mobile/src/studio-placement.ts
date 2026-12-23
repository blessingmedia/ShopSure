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

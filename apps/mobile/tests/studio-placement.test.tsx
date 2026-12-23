import { centre, place, toSource } from "../src/studio-placement";

it("keeps mask corrections under the finger after translation and scaling", () => {
  for (const p of [centre, place(0.15, -0.2, 1.4), place(-0.05, 0.1, 0.55)]) {
    const x = 0.31;
    const y = 0.62;
    const u = (x - 0.5) * p.scale + 0.5 + p.x;
    const v = (y - 0.5) * p.scale + 0.5 + p.y;
    const [a, b] = toSource(u, v, p);
    expect(a).toBeCloseTo(x);
    expect(b).toBeCloseTo(y);
  }
});

it("bounds drag and magnification without changing the original", () => {
  expect(place(1, -1, 3)).toEqual({ x: 0.6, y: -0.6, scale: 2 });
  const tiny = place(-2, 3, 0);
  expect(tiny.scale).toBe(0.35);
  expect(tiny.x).toBeCloseTo(-0.475);
  expect(tiny.y).toBeCloseTo(0.475);
  expect(centre).toEqual({ x: 0, y: 0, scale: 1 });
});

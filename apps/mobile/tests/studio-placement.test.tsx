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

import { transformPhoto, cropOrigin } from "../src/studio-placement";
const touch = { x: 150, y: 200, span: 100, count: 2 };
it("anchors an off-centre pinch while panning and snaps within four points", () => {
  expect(
    transformPhoto(
      centre,
      { ...touch, x: 100 },
      { ...touch, x: 120, span: 150 },
      300,
      400,
    ),
  ).toEqual({ x: 0.15, y: 0, scale: 1.5 });
  expect(
    transformPhoto(centre, touch, { ...touch, x: 154, y: 196 }, 300, 400),
  ).toEqual(centre);
  expect(transformPhoto(centre, touch, { ...touch, count: 1 }, 300, 400)).toBe(
    centre,
  );
});
it("prevents blank crop edges and maps rotated swipes to source pixels", () => {
  const p = transformPhoto(
    centre,
    touch,
    { ...touch, x: 900, span: 150 },
    300,
    400,
    true,
  );
  expect(p).toEqual({ x: 0.25, y: 0, scale: 1.5 });
  expect(cropOrigin(1200, 900, 800, 600, p, 90)).toEqual({
    originX: 200,
    originY: 300,
  });
  expect(cropOrigin(1200, 900, 800, 600, p, 180)).toEqual({
    originX: 400,
    originY: 150,
  });
  expect(
    transformPhoto(centre, touch, { ...touch, span: 20 }, 300, 400, true),
  ).toEqual(centre);
});

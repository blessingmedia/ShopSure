import { freshPage, discountLabel } from "../src/discovery-order";
it("changes the visible order without moving the next cursor or shuffling loaded pages", () => {
  const rows = Array.from({ length: 21 }, (_, i) => i);
  expect(freshPage(rows, 1).slice(0, 3)).toEqual([1, 2, 3]);
  expect(freshPage(rows, 1).slice(12)).toEqual(rows.slice(12));
  expect(freshPage(rows, 12)).toEqual(rows);
  expect(rows[0]).toBe(0);
});
it("reserves discount labels for genuine price reductions", () => {
  expect(discountLabel({ previous_minor: 1000, price_minor: 950 })).toBe(
    "5% off",
  );
  expect(discountLabel({ previous_minor: 1000, price_minor: 1000 })).toBe("");
  expect(discountLabel({ price_minor: 950 })).toBe("");
});

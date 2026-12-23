import {
  minorUnits,
  stockUnits,
  fromHex,
  hsvHex,
  shadeFill,
  suggestion,
} from "../src/studio-colour";
it("keeps exact neutral and custom shade values", () => {
  for (const hex of ["#80283B", "#000000", "#FFFFFF", "#808080", "#FF00AA"]) {
    const { h, s, v } = fromHex(hex);
    expect(hsvHex(h, s, v)).toEqual(hex);
    expect(shadeFill("Fabric " + hex)).toEqual(hex);
  }
  expect(suggestion("#80283B")).toEqual("Burgundy");
});
it("distinguishes blank quantities from zero and keeps prices in cents", () => {
  expect(minorUnits("25.50")).toBe(2550);
  expect(minorUnits("5.00")).toBe(500);
  expect(minorUnits("1.999")).toBeUndefined();
  expect(stockUnits("0")).toBe(0);
  for (const text of ["", "-1", "0.2", "100001", "abc"])
    expect(stockUnits(text)).toBeUndefined();
  expect(
    ["5", "10", "15", "20", "25"].reduce((n, v) => n + stockUnits(v)!, 0),
  ).toBe(75);
});

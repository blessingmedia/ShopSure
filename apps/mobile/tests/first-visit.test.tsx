import { firstRoute, rankPicks } from "../src/first-visit-state";

it("avoids repeat welcome on signed-in upgrades and keeps guest retailer intent public", () => {
  expect(firstRoute(true, null)).toBe("chooser");
  expect(firstRoute(false, null)).toBe("shop");
  expect(firstRoute(true, "shop")).toBe("shop");
  expect(firstRoute(true, "retailer")).toBe("seller");
  expect(firstRoute(false, "retailer")).toBe("shop");
  expect(firstRoute(true, "/pilot-studio")).toBe("chooser");
});
it("keeps nonpreferred products visible and preserves the order within each group", () => {
  const input = [
    { category: "Women" },
    { category: "Shoes" },
    { category: null },
    { category: "Bags" },
  ];
  expect(rankPicks(input, ["Bags", "Shoes"])).toEqual([
    input[1],
    input[3],
    input[0],
    input[2],
  ]);
  expect(rankPicks(input, [])).toBe(input);
});

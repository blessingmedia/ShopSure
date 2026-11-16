import { test, expect } from "./fixtures/shared-demo.js";

test("SmartHandoff storage serializes competing transactions and rolls back a failed change", async ({
  page,
}) => {
  await page.goto("/");
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const storage = await import("/src/studio/persistence.js");
        return (await storage.readStudioSnapshot())?.smartHandoffVersion;
      }),
    )
    .toBe(1);
  const result = await page.evaluate(async () => {
    const storage = await import("/src/studio/persistence.js");
    await Promise.all(
      [1, 2].map(() =>
        storage.updateStudioSnapshot((snapshot) => ({
          ...snapshot,
          transactionTestCount: (snapshot.transactionTestCount || 0) + 1,
        })),
      ),
    );
    let rejected = false;
    try {
      await storage.updateStudioSnapshot((snapshot) => {
        snapshot.transactionTestCount = 999;
        throw Error("simulated rejected operation");
      });
    } catch {
      rejected = true;
    }
    return {
      rejected,
      count: (await storage.readStudioSnapshot()).transactionTestCount,
    };
  });
  expect(result).toEqual({ rejected: true, count: 2 });
  await page.reload();
  expect(
    await page.evaluate(async () => {
      const storage = await import("/src/studio/persistence.js");
      return (await storage.readStudioSnapshot()).transactionTestCount;
    }),
  ).toBe(2);
});

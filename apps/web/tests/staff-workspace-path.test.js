import { test } from "node:test";
import assert from "node:assert/strict";
import { readWorkspaceSection } from "../src/live/workspace-section.js";

for (const [workspace, bookmark] of [
  ["operator", "/operations"],
  ["control", "/control"],
]) {
  test(`${workspace} overview accepts its legacy mobile bookmark`, () => {
    assert.equal(readWorkspaceSection("/", workspace), "");
    assert.equal(readWorkspaceSection(bookmark, workspace), "");
    assert.equal(readWorkspaceSection(bookmark + "/", workspace), "");
  });
}

test("regular and unsupported paths retain their own sections", () => {
  assert.equal(readWorkspaceSection("/orders/", "operator"), "orders");
  assert.equal(readWorkspaceSection("/roles", "control"), "roles");
  assert.equal(readWorkspaceSection("/control", "operator"), "control");
  assert.equal(readWorkspaceSection("/operations", "control"), "operations");
  assert.equal(
    readWorkspaceSection("/operations/orders", "operator"),
    "operations/orders",
  );
  assert.equal(readWorkspaceSection("/missing", "control"), "missing");
});

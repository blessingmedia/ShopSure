import assert from "node:assert/strict";
import test from "node:test";
import {
  editZimbabweId,
  formatZimbabweId,
  normalizeDocumentNumber,
} from "../domain/zimbabwe-id.js";

test("formats National IDs while entering an initial prefix, pasting or correcting a digit", () => {
  assert.equal(formatZimbabweId("12"), "12-");
  assert.deepEqual(editZimbabweId("12", "123"), {
    value: "12-3",
    caret: 4,
    reformatted: true,
  });
  assert.deepEqual(editZimbabweId("12-3", "123"), {
    value: "13-",
    caret: 1,
    reformatted: true,
  });
  assert.deepEqual(editZimbabweId("", "79 2010460-j-04"), {
    value: "79-2010460J04",
    caret: 13,
    reformatted: true,
  });
  assert.deepEqual(editZimbabweId("12-345678A90", "12545678A90"), {
    value: "12-545678A90",
    caret: 4,
    reformatted: true,
  });
  assert.equal(editZimbabweId("12-3", "12-3@"), null);
  assert.equal(formatZimbabweId("1234567890"), null);
});

test("validates the complete ID shape without a checksum, with independent passport validation", () => {
  assert.equal(
    normalizeDocumentNumber("national_id", "12 345678 a 90"),
    "12-345678A90",
  );
  assert.equal(
    normalizeDocumentNumber("national_id", "792010460j04"),
    "79-2010460J04",
  );
  assert.equal(normalizeDocumentNumber("national_id", "12-345678A9"), null);
  assert.equal(normalizeDocumentNumber("national_id", "12-345678AB90"), null);
  assert.equal(
    normalizeDocumentNumber("passport", " test-12345 "),
    "TEST-12345",
  );
  assert.equal(normalizeDocumentNumber("passport", "-12345"), null);
});

// Visual format only. The document itself is reviewed by Operations.
export function formatZimbabweId(value) {
  if (!/^[A-Za-z0-9 -]*$/.test(value)) return null;
  const compact = value.replace(/[ -]/g, "").toUpperCase();
  if (!/^(?:\d{0,9}|\d{8,9}[A-Z]\d{0,2})$/.test(compact)) return null;
  return compact.length >= 2
    ? compact.slice(0, 2) + "-" + compact.slice(2)
    : compact;
}

export function normalizeDocumentNumber(type, value) {
  if (type === "national_id") {
    const formatted = formatZimbabweId(value);
    return formatted && /^\d{2}-\d{6,7}[A-Z]\d{2}$/.test(formatted)
      ? formatted
      : null;
  }
  const passport = value.trim().toUpperCase();
  return type === "passport" &&
    /^[A-Z0-9]+(?:[ -][A-Z0-9]+)*$/.test(passport) &&
    passport.length >= 4 &&
    passport.length <= 40
    ? passport
    : null;
}

export function editZimbabweId(previous, input) {
  const original = input;
  let end = input.length;
  let oldEnd = previous.length;
  // Preserve the untouched suffix when editing in the middle.
  while (end && oldEnd && input[end - 1] === previous[oldEnd - 1]) {
    end--;
    oldEnd--;
  }
  // Backspacing the generated separator alone should delete the digit before it.
  if (
    previous[oldEnd - 1] === "-" &&
    oldEnd === end + 1 &&
    end === 2 &&
    previous.slice(0, end) === input.slice(0, end)
  ) {
    input = input.slice(0, 1) + input.slice(2);
    end = 1;
  }
  const value = formatZimbabweId(input);
  if (value === null) return null;
  const beforeCaret = input.slice(0, end).replace(/[ -]/g, "").length;
  const caret = Math.min(
    value.length,
    beforeCaret +
      (beforeCaret > 2 || (beforeCaret === 2 && value.length === 3) ? 1 : 0),
  );
  return { value, caret, reformatted: value !== original };
}

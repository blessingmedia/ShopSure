import { randomUUID } from "node:crypto";

export function nextShift(current, input) {
  if ((current?.on_shift ?? false) === input.on_shift) return null;
  if ((current?.revision ?? null) !== input.revision) return "conflict";
  return { on_shift: input.on_shift, revision: randomUUID() };
}

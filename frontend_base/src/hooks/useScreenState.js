import { useState } from "react";
const memory = new Map();
// Non-sensitive screen preferences survive stack/tab unmounts for this session.
export default function useScreenState(key, initial) {
  const [value, setValue] = useState(() =>
    memory.has(key)
      ? memory.get(key)
      : typeof initial === "function"
        ? initial()
        : initial,
  );
  const update = (next) =>
    setValue((previous) => {
      const value = typeof next === "function" ? next(previous) : next;
      memory.set(key, value);
      return value;
    });
  return [value, update];
}

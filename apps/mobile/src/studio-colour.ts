const colourFills = new Map(
  Object.entries({
    black: "#212121",
    blue: "#325cbd",
    brown: "#82553b",
    burgundy: "#72243c",
    charcoal: "#45474b",
    cream: "#f7e9cf",
    green: "#39784b",
    grey: "#797d84",
    gray: "#797d84",
    ivory: "#ffffe9",
    khaki: "#ae9f75",
    navy: "#203557",
    olive: "#657242",
    orange: "#d56b31",
    pink: "#d481a4",
    purple: "#794ca7",
    red: "#b62e3d",
    sage: "#9cae96",
    sand: "#d6b887",
    tan: "#bc9067",
    white: "#ffffff",
    wine: "#6a203e",
    yellow: "#e5be40",
    blush: "#edb9ba",
    "dusty rose": "#ba8189",
    emerald: "#19754b",
    "gold tone": "#c39a43",
    ochre: "#c98b32",
    onyx: "#29272b",
    "rose gold tone": "#c28c81",
    "royal blue": "#284faa",
    "silver tone": "#a8acb6",
    "sky blue": "#86badf",
    slate: "#626e81",
    tortoiseshell: "#765037",
  }),
);

export const validHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value);
export function shadeFill(value: string) {
  return (
    value.match(/#[a-f0-9]{6}$/i)?.[0] ??
    colourFills.get(value.trim().toLowerCase())
  );
}
export function hsvHex(h: number, s: number, v: number) {
  function channel(n: number) {
    const k = (n + h * 6) % 6;
    const level = v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
    return Math.round(255 * level)
      .toString(16)
      .padStart(2, "0");
  }
  return ("#" + channel(5) + channel(3) + channel(1)).toUpperCase();
}
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export function suggestion(hex: string) {
  const source = rgb(hex);
  let best = Infinity,
    name = "";
  for (const [label, fill] of colourFills) {
    const d = rgb(fill).reduce(
      (total, c, i) => total + (c - source[i]) ** 2,
      0,
    );
    if (d < best) {
      best = d;
      name = label[0].toUpperCase() + label.slice(1);
    }
  }
  return name;
}
export function fromHex(hex: string) {
  const [r, g, b] = rgb(hex).map((c) => c / 255);
  const v = Math.max(r, g, b),
    d = v - Math.min(r, g, b);
  const hue =
    d === 0
      ? 0
      : v === r
        ? (g - b) / d
        : v === g
          ? 2 + (b - r) / d
          : 4 + (r - g) / d;
  return { h: ((hue + 6) % 6) / 6, s: v ? d / v : 0, v };
}
export function stockUnits(value: string) {
  return /^[0-9]{1,6}$/.test(value) && Number(value) <= 100000
    ? Number(value)
    : undefined;
}
export function minorUnits(value: string) {
  if (!/^[0-9]{1,5}([.][0-9]{0,2})?$/.test(value)) return;
  const [whole, fraction = ""] = value.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return cents > 0 && cents <= 1000000 ? cents : undefined;
}

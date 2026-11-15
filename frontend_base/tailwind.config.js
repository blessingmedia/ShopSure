/** @type {import('tailwindcss').Config} */
import animate from "tailwindcss-animate";
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ...Object.fromEntries(
          [
            "background",
            "foreground",
            "card",
            "popover",
            "primary",
            "secondary",
            "muted",
            "accent",
            "success",
            "warning",
            "info",
            "destructive",
            "invert",
            "focus",
          ].map((name) => [
            name,
            {
              DEFAULT: `hsl(var(--${name}) / <alpha-value>)`,
              foreground: `hsl(var(--${name}-foreground) / <alpha-value>)`,
            },
          ]),
        ),
        border: "hsl(var(--border) / <alpha-value>)",
        input: "hsl(var(--input) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",
        brand: {
          50: "#effaf1",
          100: "#def5e3",
          200: "#b9e9c7",
          300: "#82d59c",
          400: "#40b96b",
          500: "#14924b",
          600: "#047a40",
          700: "#006536",
          800: "#00512e",
          900: "#063e28",
        },
        ink: "#141b23",
        subtle: "#717984",
        mist: "#f4f6f7",
      },
      spacing: {
        0.25: "0.0625rem",
        0.75: "0.1875rem",
        1.25: "0.3125rem",
        4.5: "1.125rem",
        5.5: "1.375rem",
      },
      fontFamily: { sans: ["Inter", "Roboto", "Segoe UI", "sans-serif"] },
      boxShadow: {
        card: "0 3px 13px rgba(18,42,28,.065)",
        float: "0 14px 35px rgba(8,40,25,.16)",
        device: "0 45px 110px rgba(1,17,12,.22), 0 10px 28px rgba(1,17,12,.16)",
      },
    },
  },
  plugins: [animate],
};

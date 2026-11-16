import React, { createContext, useContext, useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";
const Context = createContext(null);
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("shopsure-ui-theme") || "light";
    } catch {
      return "light";
    }
  });
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const resolvedTheme =
    theme === "system" ? (systemDark ? "dark" : "light") : theme;
  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    try {
      localStorage.setItem("shopsure-ui-theme", theme);
    } catch {}
  }, [theme, resolvedTheme]);
  useEffect(() => {
    const sync = (e) => {
      if (
        e.key === "shopsure-ui-theme" &&
        ["light", "dark", "system"].includes(e.newValue)
      )
        setTheme(e.newValue);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return (
    <Context.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        toggle: () => setTheme(resolvedTheme === "light" ? "dark" : "light"),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function ThemeToggle({ className = "" }) {
  const { resolvedTheme: theme, toggle } = useContext(Context);
  return (
    <button
      type="button"
      className={`ss-theme-toggle ${className}`}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      onClick={toggle}
    >
      {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}

export const useTheme = () => useContext(Context);

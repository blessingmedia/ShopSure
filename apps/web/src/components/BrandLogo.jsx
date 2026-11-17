import React from "react";
import { useTheme } from "../theme/ThemeProvider";

export const BRAND_ASSETS = {
  dark: "/assets/Glossy ShopSure Cart Logo.png",
  compact: "/assets/ShopSure Green Cart Icon.png",
  light: "/assets/shopsure_logo_transparent_background.png",
};

export default function BrandLogo({
  compact = false,
  lightSrc = BRAND_ASSETS.light,
  darkSrc = BRAND_ASSETS.dark,
  className = "",
  ...props
}) {
  const { resolvedTheme } = useTheme();
  return (
    <img
      {...props}
      alt="ShopSure"
      className={`ss-brand-logo ${className}`}
      src={
        compact
          ? BRAND_ASSETS.compact
          : resolvedTheme === "dark"
            ? darkSrc
            : lightSrc
      }
    />
  );
}

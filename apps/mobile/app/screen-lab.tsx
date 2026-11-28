import React from "react";
import { Platform } from "react-native";
import { Redirect } from "expo-router";

export default function ScreenLabRoute() {
  if (__DEV__ && Platform.OS === "web" &&
      process.env.EXPO_PUBLIC_SHOPSURE_SCREEN_LAB === "1" &&
      !process.env.EXPO_PUBLIC_API_URL) {
    const Lab = require("../dev/screen-lab").default;
    return <Lab />;
  }
  return <Redirect href="/" />;
}

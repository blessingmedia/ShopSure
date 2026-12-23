import React from "react";
import { Redirect } from "expo-router";
import { Welcome } from "../src/first-welcome";
import { useLiveShop } from "../src/live-shop";
export default function Help() {
  const shop = useLiveShop();
  return shop ? <Welcome review /> : <Redirect href="/" />;
}

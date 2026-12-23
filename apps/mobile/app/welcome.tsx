import React from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
import { Welcome } from "../src/first-welcome";
import { useLiveShop } from "../src/live-shop";
export default function Help() {
  const shop = useLiveShop();
  const {resume} = useLocalSearchParams<{resume?: string}>();
  return shop ? <Welcome review resume={resume === "seller"} /> : <Redirect href="/" />;
}

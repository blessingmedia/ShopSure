import { apiOrigin } from "../../src/live-api";
import { LiveBrowse } from "../../src/live-screens";
import React, { useCallback, useState, useEffect } from "react";
import { Browse } from "../../src/catalog";
import { useFocusEffect, Redirect } from "expo-router";
import { useLiveShop } from "../../src/live-shop";
import {
  ShoppingSettings,
  rememberVisit,
  visitMode,
  hasShoppingRequest,
  takeShoppingRequest,
} from "../../src/first-visit";
function ConnectedShop() {
  const shop = useLiveShop()!;
  const [entered, setEntered] = useState(
    () => !shop.guest || visitMode() === "shop" || hasShoppingRequest(),
  );
  const [show, setShow] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (!entered && !hasShoppingRequest()) return;
      if (takeShoppingRequest()) setShow(true);
      setEntered(true);
      rememberVisit("shop");
    }, [entered]),
  );
  useEffect(() => {
    if (!shop.guest && !shop.profile.value) void shop.profile.refresh();
  }, [shop.guest]);
  if (!entered) return <Redirect href="/welcome" />;
  return (
    <>
      <LiveBrowse mode="home" />
      {show && <ShoppingSettings close={() => setShow(false)} />}
    </>
  );
}
export default function Page() {
  return apiOrigin ? <ConnectedShop /> : <Browse mode="home" />;
}

import { apiOrigin } from "../../src/live-api";
import { LiveBrowse } from "../../src/live-screens";
import React, { useCallback, useState } from "react";
import { Browse } from "../../src/catalog";
import { useFocusEffect, Redirect } from "expo-router";
import { useLiveShop } from "../../src/live-shop";
import { useWorkspace } from "../../src/workspace-mode";
import { Skeleton } from "../../src/ui";
import {
  ShoppingSettings,
  rememberVisit,
  visitMode,
  hasShoppingRequest,
  takeShoppingRequest,
} from "../../src/first-visit";
function ConnectedShop() {
  const shop = useLiveShop()!;
  const [entered, setEntered] = useState(hasShoppingRequest);
  const [show, setShow] = useState(false);
  const {account, waiting} = useWorkspace(entered ? "shop" : null);
  const previous = visitMode(account);
  const resume = previous === "retailer" && (shop.guest || (account && shop.pilotRetailer));
  const welcome = shop.guest && previous !== "shop";
  useFocusEffect(
    useCallback(() => {
      if (takeShoppingRequest()) setShow(true);
      else if (!entered && (waiting || resume || welcome)) return;
      setEntered(true);
      if (shop.guest) rememberVisit("shop");
    }, [entered, waiting, resume, welcome, shop.guest]),
  );
  if (!entered && !hasShoppingRequest()) {
    if (waiting) return <Skeleton />;
    if (resume) return <Redirect href="/welcome?resume=seller" />;
    if (welcome) return <Redirect href="/welcome" />;
  }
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

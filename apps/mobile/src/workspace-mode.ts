import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { useLiveShop } from "./live-shop";
import { rememberVisit } from "./first-visit";

// This preference chooses a landing page only. Seller rechecks permissions
// with the current session before routing to either protected workspace.
export function useWorkspace(mode: "shop" | "retailer" | null) {
  const shop = useLiveShop();
  const account = !shop?.guest ? shop?.profile.value?.id : undefined;
  const waiting = !!shop && !shop.guest && !account && !shop.profile.error;
  useFocusEffect(
    useCallback(() => {
      if (waiting) void shop?.profile.refresh();
      if (mode && account) rememberVisit(mode, account);
    }, [waiting, mode, account]),
  );
  return { account, waiting };
}

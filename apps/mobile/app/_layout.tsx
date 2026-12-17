import React, { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { View, AccessibilityInfo, Alert, Platform } from "react-native";
import * as Font from "expo-font";
import { customerFonts } from "../src/fonts";
import { DemoProvider, repository } from "../src/state";
import { BrandLogo, Button, Notice, Screen, useTokens } from "../src/ui";
import { CurrencyRoot } from "../src/currency-root";
import { AppAppearance } from "../src/appearance";
import { apiOrigin } from "../src/live-api";
import { LiveCustomerGate } from "../src/live-shop";
import { LivePilotStaffWorkspace } from "../src/live-pilot-fulfilment";
import { useOptionalDemo } from "../src/state";
const demoRoutes = [

  "collect",
  "courier",
  "developer",
  "listing",
  "look",

  "store",
  "store-settings",
  "studio",
  "studio-collection",
  "studio-collections",
  "studio-order",
  "studio-pickup",


  "workspace",
];

function Routes({
  live = false,
  staff,
}: {
  live?: boolean;
  staff?: React.ComponentProps<typeof LivePilotStaffWorkspace>;
}) {
  const [fontsReady, setFontsReady] = useState(false),
    [fontError, setFontError] = useState("");
  const loadFonts = () => {
    setFontError("");
    void Font.loadAsync(customerFonts)
      .then(() => setFontsReady(true))
      .catch(() =>
        setFontError("Could not load ShopSure typography. Please retry."),
      );
  };
  useEffect(loadFonts, []);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => sub.remove();
  }, []);
  const demo = useOptionalDemo();
  const { state, error, reload } = demo ?? {};
  const t = useTokens();
  if ((!live && !state) || !fontsReady)
    return (
      <View style={{ flex: 1, backgroundColor: t.background, paddingTop: error || fontError ? 60 : 0 }}>
        {error || fontError ? (
          <>
            <Notice
              message={error || fontError}
              retry={() => (fontError ? loadFonts() : void reload?.())}
            />
            {__DEV__ && error && (
              <Button
                title="Reset incompatible demo data"
                variant="secondary"
                onPress={() =>
                  Alert.alert(
                    "Reset all device demo data?",
                    "This clears locally saved accounts, orders and settings.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Reset",
                        style: "destructive",
                        onPress: () =>
                          void repository
                            .reset()
                            .catch((e) =>
                              Alert.alert(
                                "Could not reset demo data",
                                e.message,
                              ),
                            ),
                      },
                    ],
                  )
                }
              />
            )}
          </>
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <BrandLogo style={{ width: 200, height: 72 }} />
          </View>
        )}
      </View>
    );
  return (
    <>
      <StatusBar style={t.scheme === "dark" ? "light" : "dark"} />
      {staff ? (
        <LivePilotStaffWorkspace key={staff.role} {...staff} />
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            animation: reduced ? "fade" : "default",
            contentStyle: { backgroundColor: t.background },
          }}
        >
          <Stack.Protected guard={!live && __DEV__ && Platform.OS === "web" && process.env.EXPO_PUBLIC_SHOPSURE_SCREEN_LAB === "1"}>
            <Stack.Screen name="screen-lab" />
          </Stack.Protected>
          <Stack.Protected guard={!live}>
            {demoRoutes.map((route) => (
              <Stack.Screen key={route} name={route} />
            ))}
          </Stack.Protected>
        </Stack>
      )}
    </>
  );
}
export function ErrorBoundary({
  error,
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return (
    <View style={{ flex: 1, padding: 24, paddingTop: 64 }}>
      <Notice
        message={"ShopSure could not display this screen. " + error.message}
        retry={retry}
      />
    </View>
  );
}
export default function Layout() {
  return <AppAppearance><CurrencyRoot><AppLayout /></CurrencyRoot></AppAppearance>;
}
function AppLayout() {
  if (apiOrigin) {
    return (
      <SafeAreaProvider>
        <LiveCustomerGate
          staffWorkspace={(staff) => <Routes live staff={staff} />}
        >
          <Routes live />
        </LiveCustomerGate>
      </SafeAreaProvider>
    );
  }
  if (!__DEV__ && process.env.EXPO_PUBLIC_SHOPSURE_DEMO !== "1") {
    return (
      <SafeAreaProvider>
        <Screen title="ShopSure" back={false}>
          <Notice message="The ShopSure API is unavailable in this build." />
        </Screen>
      </SafeAreaProvider>
    );
  }
  return (
    <SafeAreaProvider>
      <DemoProvider>
        <Routes />
      </DemoProvider>
    </SafeAreaProvider>
  );
}

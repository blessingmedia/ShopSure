import React, { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { View, AccessibilityInfo, Alert } from "react-native";
import { DemoProvider, useDemo, repository } from "../src/state";
import { Button, Notice, Skeleton, useTokens } from "../src/ui";
function Routes() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => sub.remove();
  }, []);
  const { state, error, reload } = useDemo(),
    t = useTokens();
  if (!state)
    return (
      <View style={{ flex: 1, backgroundColor: t.background, paddingTop: 60 }}>
        {error ? (
          <>
            <Notice message={error} retry={() => void reload()} />
            {__DEV__ && (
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
          <Skeleton />
        )}
      </View>
    );
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduced ? "fade" : "default",
        contentStyle: { backgroundColor: t.background },
      }}
    />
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
  return (
    <SafeAreaProvider>
      <DemoProvider>
        <StatusBar style="auto" />
        <Routes />
      </DemoProvider>
    </SafeAreaProvider>
  );
}

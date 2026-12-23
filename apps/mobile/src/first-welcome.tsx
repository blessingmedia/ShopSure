import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  BackHandler,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { router, Redirect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import {
  Button,
  BrandLogo,
  Label,
  Notice,
  StudioTheme,
  useTokens,
  Skeleton,
} from "./ui";
import { useLiveShop } from "./live-shop";
import { firstRoute } from "./first-visit-state";
import {
  visitMode,
  rememberVisit,
  requestShoppingSettings,
} from "./first-visit";
import { liveRequest } from "./live-api";

function Choice({
  seller = false,
  onPress,
}: {
  seller?: boolean;
  onPress: () => void;
}) {
  const t = useTokens();
  const title = seller ? "Sell as a retailer" : "Shop as a customer";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={
        seller ? "Apply or manage your shop" : "Explore products and outfits"
      }
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: 12,
        alignItems: "center",
        padding: 14,
        minHeight: 84,
        borderRadius: 14,
        borderColor: t.border,
        borderWidth: 1,
        backgroundColor: pressed ? t.accent : t.card,
      })}
    >
      <View
        style={{
          width: 56,
          height: 56,
          justifyContent: "center",
          alignItems: "center",
          borderRadius: 14,
          backgroundColor: t.accent,
        }}
      >
        <Ionicons
          name={seller ? "storefront-outline" : "bag-outline"}
          size={32}
          color={t.primary}
        />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text
          style={{
            color: t.foreground,
            fontFamily: "Inter-Bold",
            fontSize: 18,
          }}
        >
          {title}
        </Text>
        <Label meta>
          {seller
            ? "Apply or manage your shop"
            : "Explore products and outfits"}
        </Label>
      </View>
      <Ionicons name="chevron-forward" size={20} color={t.foreground} />
    </Pressable>
  );
}
const titleStyle = { fontFamily: "Inter-Bold", fontSize: 28, lineHeight: 34 };
function Seller({
  resume,
  shopping,
  back,
}: {
  resume: boolean;
  shopping: () => void;
  back: () => void;
}) {
  const t = useTokens(),
    shop = useLiveShop()!;
  const [retry, setRetry] = useState(0),
    [error, setError] = useState("");
  const [allowSignup, setAllowSignup] = useState(false),
    [registrationError, setRegistrationError] = useState(false);
  const access = useRef(shop.requestWithSession);
  access.current = shop.requestWithSession;
  const [continueSeller, setContinueSeller] = useState(shop.guest || resume);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  }, [back]);
  useEffect(() => {
    let active = true;
    setError("");
    setRegistrationError(false);
    if (shop.guest) {
      rememberVisit("retailer");
      void liveRequest<{ enabled?: boolean; emailCode?: boolean }>(
        "/api/auth/registration",
      )
        .then((result) => {
          if (active) setAllowSignup(!!(result?.enabled || result?.emailCode));
        })
        .catch(() => {
          if (active) setRegistrationError(true);
        });
    } else if (continueSeller && shop.pilotRetailer) {
      void access
        .current<{ catalogue?: boolean }>("/api/retailer/studio/access")
        .then((data) => {
          if (active)
            router.replace(
              data.catalogue === true ? "/pilot-studio" : "/pilot-retailer",
            );
        })
        .catch((err) => {
          if (!active) return;
          if (
            err instanceof ApiFailure &&
            err.code === "retailer_approval_required"
          )
            router.replace("/pilot-retailer");
          else setError("Could not check retailer access.");
        });
    }
    return () => {
      active = false;
    };
  }, [shop.guest, shop.pilotRetailer, continueSeller, retry]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.background }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 20,
          paddingVertical: 16,
          gap: 24,
        }}
      >
        <BrandLogo
          style={{ width: 174, height: 56, alignSelf: "center" }}
          contentFit="contain"
        />
        <View style={{ flex: 1, justifyContent: "center", gap: 24 }}>
          <Text
            accessibilityRole="header"
            style={[titleStyle, { color: t.foreground, textAlign: "center" }]}
          >
            Sell on ShopSure
          </Text>
          <View
            style={{
              width: 122,
              height: 114,
              borderRadius: 28,
              alignSelf: "center",
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: t.accent,
            }}
          >
            <Ionicons name="storefront-outline" size={72} color={t.primary} />
          </View>
          <View>
            {[
              "Create your account",
              "Tell us about your shop",
              "Submit for review",
            ].map((title, index) => (
              <View
                key={title}
                style={{
                  flexDirection: "row",
                  gap: 18,
                  alignItems: "center",
                  minHeight: 60,
                  paddingHorizontal: 12,
                  borderBottomWidth: index === 2 ? 0 : 1,
                  borderColor: t.border,
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: t.primary,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      color: t.onPrimary,
                      fontFamily: "Inter-Bold",
                    }}
                  >
                    {!shop.guest && !index ? "✓" : index + 1}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Label>{title}</Label>
                </View>
              </View>
            ))}
          </View>
        </View>
        <View style={{ gap: 12 }}>
          {shop.guest ? (
            <>
              {allowSignup && (
                <Button
                  title="Create an account"
                  onPress={() =>
                    shop.openSignIn(
                      "Create your account to sell on ShopSure.",
                      "signup",
                    )
                  }
                />
              )}
              {registrationError && (
                <Notice
                  message="Could not check registration availability."
                  retry={() => setRetry((n) => n + 1)}
                />
              )}
              <Button
                variant={allowSignup ? "outline" : "primary"}
                title="Sign in"
                onPress={() =>
                  shop.openSignIn("Sign in to manage your shop.", "seller")
                }
              />
            </>
          ) : !shop.pilotRetailer ? (
            <Label>
              Retailer applications are unavailable for this account.
            </Label>
          ) : !continueSeller ? (
            <Button
              title="Continue as retailer"
              onPress={() => setContinueSeller(true)}
            />
          ) : error ? (
            <Notice message={error} retry={() => setRetry((n) => n + 1)} />
          ) : (
            <Skeleton />
          )}
          <Pressable
            accessibilityRole="button"
            onPress={shopping}
            style={{
              alignItems: "center",
              justifyContent: "center",
              minHeight: 48,
            }}
          >
            <Text
              style={{
                color: t.primary,
                fontSize: 16,
                fontFamily: "Inter-SemiBold",
              }}
            >
              Continue shopping
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
export function Welcome({ review = false, resume = false }: { review?: boolean; resume?: boolean }) {
  const shop = useLiveShop()!,
    t = useTokens(),
    { width, height } = useWindowDimensions();
  const [role, setRole] = useState(() =>
    resume ? "seller" : review ? "chooser" : firstRoute(shop.guest, visitMode()),
  );
  const [generic, setGeneric] = useState(false);
  function shopping() {
    requestShoppingSettings();
    router.replace("/(tabs)");
  }
  if (role === "shop" || (!shop.guest && generic))
    return <Redirect href="/(tabs)" />;
  if (role === "seller")
    return (
      <StudioTheme>
        <Seller resume={resume} shopping={shopping} back={() => setRole("chooser")} />
      </StudioTheme>
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.background }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 18,
          paddingVertical: 12,
          gap: 14,
          justifyContent: "center",
        }}
      >
        <BrandLogo
          style={{ width: 172, height: 54, alignSelf: "center" }}
          contentFit="contain"
        />
        <Image
          source={require("../assets/first-welcome.webp")}
          contentFit="contain"
          accessibilityLabel="A shopper receiving her purchase from a retailer"
          style={{
            alignSelf: "center",
            width: Math.min(width - 36, height * 0.465, 500),
            aspectRatio: 1.5,
            borderRadius: 18,
          }}
        />
        <View style={{ gap: 5, paddingHorizontal: 8, paddingVertical: 6 }}>
          <Text
            accessibilityRole="header"
            style={[titleStyle, { color: t.foreground }]}
          >
            How would you like to use ShopSure?
          </Text>
          <Label>You can switch later in Me.</Label>
        </View>
        <Choice onPress={shopping} />
        <StudioTheme>
          <Choice seller onPress={() => {setGeneric(false); setRole("seller");}} />
        </StudioTheme>
        {shop.guest ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            onPress={() => {
              setGeneric(true);
              shop.openSignIn();
            }}
            style={{
              alignItems: "center",
              justifyContent: "center",
              minHeight: 48,
            }}
          >
            <Text style={{ fontSize: 16, color: t.foreground }}>
              Already have an account?{" "}
              <Text style={{ fontFamily: "Inter-Bold", color: t.primary }}>
                Sign in
              </Text>
            </Text>
          </Pressable>
        ) : (
          <Button
            variant="outline"
            title="Back"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)")
            }
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

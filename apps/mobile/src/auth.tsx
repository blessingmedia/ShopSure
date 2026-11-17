import React, { useState, useRef } from "react";
import { View, Pressable, Text, Switch, Modal } from "react-native";
import { Image } from "expo-image";
import * as Crypto from "expo-crypto";
import {
  genSalt,
  hash as bcryptHash,
  compare as bcryptCompare,
} from "bcryptjs";
import { router, useLocalSearchParams } from "expo-router";
import { localSignup, localSignin } from "@shopsure/core/demo/native.js";
import {
  requestDemoRecovery,
  validateCustomerForm,
} from "@shopsure/core/services/authMock.js";
import { useDemo } from "./state";
import {
  Screen,
  Heading,
  Label,
  Button,
  Field,
  Notice,
  Card,
  useTokens,
} from "./ui";
import { assets } from "./assets";
import { IconAction } from "./catalog";
import {
  CustomerIntent,
  completeCustomerIntent,
  customerDestination,
} from "./customer-access";
export const providerAdapters = {
  google: {
    configured: false,
    explain:
      "Google is not connected yet. Create a local demo account or sign in below.",
  },
  apple: {
    configured: false,
    explain:
      "Apple is not connected yet. Create a local demo account or sign in below.",
  },
};
// Older prototype accounts retain a verifier reader so an upgrade does not erase them.
// Production credentials go directly to the identity provider, never this adapter.
async function legacyVerifier(password: string, salt: string) {
  let hash = salt + ":" + password;
  for (let i = 0; i < 2048; i++)
    hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      hash,
    );
  return hash;
}
export function Auth() {
  const t = useTokens();
  const lock = useRef(false);
  const [showPassword, setShowPassword] = useState(false),
    [agreed, setAgreed] = useState(false),
    [terms, setTerms] = useState(false);
  const { state, mutate } = useDemo(),
    intent = useLocalSearchParams<CustomerIntent>(),
    [mode, setMode] = useState<"login" | "signup" | "reset">("login"),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  if (!state) return null;
  const submit = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      validateCustomerForm({ email, password, name }, mode);
      if (mode === "reset") {
        setNotice(requestDemoRecovery(email));
        return;
      }
      if (mode === "signup") {
        if (!agreed)
          throw Error(
            "Agree to the local demo terms before creating an account.",
          );
        const salt = await genSalt(10),
          hash = await bcryptHash(password, salt);
        await mutate((s) =>
          completeCustomerIntent(
            localSignup(
              s,
              { id: "local-" + Crypto.randomUUID(), name, email, password },
              { salt, hash, algorithm: "bcrypt" },
            ),
            intent,
          ),
        );
      } else {
        const account = state.accounts.find(
          (a) => a.contact === email.trim().toLowerCase(),
        );
        if (!account)
          throw Error(
            "No local demo account matches. Create one using Sign Up.",
          );
        const hash =
          account.credential.algorithm === "bcrypt"
            ? (await bcryptCompare(password, account.credential.hash))
              ? account.credential.hash
              : ""
            : await legacyVerifier(password, account.credential.salt);
        await mutate((s) =>
          completeCustomerIntent(localSignin(s, email, hash), intent),
        );
      }
      setPassword("");
      if (intent.next === "save-wishlist" && router.canGoBack()) router.back();
      else router.replace(customerDestination(intent));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Screen
      header={
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 12,
            gap: 8,
          }}
        >
          <IconAction
            name="arrow-back"
            label="Go back"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(tabs)")
            }
          />
          <Image
            source={assets["shopsure_logo_transparent_background.png"]}
            contentFit="contain"
            style={{ width: 140, height: 52 }}
          />
        </View>
      }
      title={
        mode === "signup"
          ? "Create your account"
          : mode === "reset"
            ? "Reset password"
            : "Sign in"
      }
    >
      <View style={{ gap: 8 }}>
        <Heading>
          {mode === "signup"
            ? "Find your next favourite."
            : mode === "reset"
              ? "Let’s get you back in."
              : "Welcome back."}
        </Heading>
        <Label meta>Your style. Closer to home.</Label>
      </View>
      {mode !== "reset" && (
        <View style={{ gap: 8 }}>
          <Button
            title="Continue with Google"
            variant="secondary"
            onPress={() => setNotice(providerAdapters.google.explain)}
          />
          <Button
            title="Continue with Apple"
            variant="secondary"
            onPress={() => setNotice(providerAdapters.apple.explain)}
          />
        </View>
      )}
      {notice && <Label>{notice}</Label>}
      <Card>
        <Label meta>
          {mode === "reset"
            ? "Password recovery is not connected in this demo. No email or SMS will be sent."
            : "Or continue with your local demo account"}
        </Label>
        {mode === "signup" && (
          <Field
            label="Your name"
            value={name}
            onChangeText={setName}
            autoComplete="name"
          />
        )}
        <Field
          label="Email or phone"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        {mode !== "reset" && (
          <Field
            label="Demo password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
            onSubmitEditing={() => void submit()}
          />
        )}
        {mode !== "reset" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              showPassword ? "Hide password" : "Show password"
            }
            onPress={() => setShowPassword(!showPassword)}
            style={{
              minHeight: 44,
              justifyContent: "center",
              alignSelf: "flex-end",
            }}
          >
            <Text style={{ fontSize: 14, color: t.primary }}>
              {showPassword ? "Hide password" : "Show password"}
            </Text>
          </Pressable>
        )}
        {mode === "signup" && (
          <View style={{ gap: 8 }}>
            <Label meta>
              Use at least 6 characters for your demo password.
            </Label>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Switch
                accessibilityLabel="Agree to local demo terms"
                value={agreed}
                onValueChange={setAgreed}
              />
              <View style={{ flex: 1 }}>
                <Label>I agree to the local demo terms.</Label>
              </View>
            </View>
            <Button
              title="Read demo terms & privacy"
              variant="secondary"
              onPress={() => setTerms(true)}
            />
          </View>
        )}
        {error && <Notice message={error} retry={() => void submit()} />}
        {mode !== "reset" && state.baskets.guest?.length > 0 && (
          <Label meta>
            {mode === "signup"
              ? "Your guest bag will stay with your new account."
              : "Your guest bag joins your saved bag. Matching variants combine quantities once; stock limits apply."}
          </Label>
        )}
        <Button
          title={
            busy
              ? "Please wait…"
              : mode === "signup"
                ? "Create local demo account"
                : mode === "reset"
                  ? "Show recovery guidance"
                  : "Sign in to demo"
          }
          disabled={busy}
          onPress={() => void submit()}
        />
      </Card>
      <View style={{ gap: 8 }}>
        <Button
          title={
            mode === "signup"
              ? "Already have an account? Sign in"
              : mode === "reset"
                ? "Back to sign in"
                : "New here? Sign Up"
          }
          variant="secondary"
          onPress={() => {
            setMode(mode === "login" ? "signup" : "login");
            setPassword("");
            setError("");
            setNotice("");
          }}
        />
        {mode === "login" && (
          <Button
            title="Forgot password?"
            variant="secondary"
            onPress={() => {
              setMode("reset");
              setPassword("");
              setShowPassword(false);
              setError("");
              setNotice("");
            }}
          />
        )}
      </View>
      <Label meta>
        Local demo identity · use fictional details and a demo-only password.
      </Label>
      <Modal visible={terms} onRequestClose={() => setTerms(false)}>
        <Screen title="Demo terms & privacy" back={false}>
          <Card>
            <Heading>Local demonstration only.</Heading>
            <Label>
              Use fictional contact details and a demo-only password. Accounts,
              bags and orders stay on this device. No real payment or delivery
              is arranged.
            </Label>
            <Label>
              Optional photo tools process pictures locally and do not upload
              them. Preview photos are not stored in your account.
            </Label>
            <Label>
              Production terms, identity verification and privacy services are
              not connected.
            </Label>
            <Button title="Done" onPress={() => setTerms(false)} />
          </Card>
        </Screen>
      </Modal>
    </Screen>
  );
}

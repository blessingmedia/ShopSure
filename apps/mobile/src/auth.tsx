import { AuthHeader, AuthLink, AuthSocialOptions } from "./auth-ui";
import React, { useState, useRef } from "react";
import { View, Switch, Modal } from "react-native";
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
} from "./ui";
import {
  CustomerIntent,
  completeCustomerIntent,
  customerDestination,
} from "./customer-access";
export const providerAdapters = {
  google: {
    configured: false,
    explain:
      "Google sign-in is not available in this build.",
  },
  apple: {
    configured: false,
    explain:
      "Apple sign-in is not available in this build.",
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
        requestDemoRecovery(email);
        setNotice("No email or SMS was sent. Recovery is not available for on-device accounts.");
        return;
      }
      if (mode === "signup") {
        if (!agreed)
          throw Error(
            "Agree to the practice-account terms before creating an account.",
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
            "No on-device account matches. Create one using Sign up.",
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
      density="compact"
      header={<AuthHeader disabled={busy} onBack={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")} />}
      title={
        mode === "signup"
          ? "Create your account"
          : mode === "reset"
            ? "Reset password"
            : "Sign in"
      }
    >
      <View style={{ width: "100%", maxWidth: 420, alignSelf: "center", gap: 12 }}>
      <View style={{ gap: 4 }}>
        <Heading>
          {mode === "signup"
            ? "Find your next favourite."
            : mode === "reset"
              ? "Let’s get you back in."
              : "Welcome back."}
        </Heading>
        <Label meta>Your style. Closer to home.</Label>
      </View>
      {mode !== "reset" && <AuthSocialOptions />}
      {!!notice && <Label>{notice}</Label>}
      <View style={{ gap: 10 }}>
        {mode === "reset" && <Label meta>Recovery is not connected for on-device accounts. No email or SMS will be sent.</Label>}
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
          placeholder="Enter your contact"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        {mode !== "reset" && (
          <Field
            label="Password"
            placeholder="Enter password"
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
          <View style={{ alignItems: "flex-end" }}>
            <AuthLink title={showPassword ? "Hide password" : "Show password"} onPress={() => setShowPassword(!showPassword)} />
          </View>
        )}
        {mode === "signup" && (
          <View style={{ gap: 8 }}>
            <Label meta>
              Use at least 6 characters for your password.
            </Label>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Switch
                accessibilityLabel="Agree to practice-account terms"
                value={agreed}
                onValueChange={setAgreed}
              />
              <View style={{ flex: 1 }}>
                <Label>I agree to the practice-account terms.</Label>
              </View>
            </View>
            <Button
              title="Read practice-account terms"
              variant="secondary"
              onPress={() => setTerms(true)}
            />
          </View>
        )}
        {!!error && <Notice message={error} retry={() => void submit()} />}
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
                ? "Create account"
                : mode === "reset"
                  ? "Show recovery guidance"
                  : "Sign in"
          }
          disabled={busy}
          onPress={() => void submit()}
        />
      </View>
      <View style={{ gap: 0 }}>
        <AuthLink
          title={
            mode === "signup"
              ? "Already have an account? Sign in"
              : mode === "reset"
                ? "Back to sign in"
                : "New here? Sign up"
          }
          disabled={busy}
          onPress={() => {
            setMode(mode === "login" ? "signup" : "login");
            setPassword("");
            setError("");
            setNotice("");
          }}
        />
        {mode === "login" && (
          <AuthLink
            title="Forgot password?"
            disabled={busy}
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
        Practice account only. Use fictional details and a unique password.
      </Label>
      </View>
      <Modal visible={terms} onRequestClose={() => setTerms(false)}>
        <Screen title="Practice-account terms" back={false}>
          <Card>
            <Heading>On-device accounts only.</Heading>
            <Label>
              Use fictional contact details and a unique password. Accounts,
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

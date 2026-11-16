import React, { useState } from "react";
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
import { Screen, Heading, Label, Button, Field, Notice, Card } from "./ui";
import { assets } from "./assets";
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
  const { state, mutate } = useDemo(),
    { next } = useLocalSearchParams<{ next: string }>(),
    [mode, setMode] = useState<"login" | "signup" | "reset">("login"),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  if (!state) return null;
  const submit = async () => {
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
        const salt = await genSalt(10),
          hash = await bcryptHash(password, salt);
        await mutate((s) =>
          localSignup(
            s,
            { id: "local-" + Crypto.randomUUID(), name, email, password },
            { salt, hash, algorithm: "bcrypt" },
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
        await mutate((s) => localSignin(s, email, hash));
      }
      setPassword("");
      router.replace(next === "checkout" ? "/checkout" : "/(tabs)/profile");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen
      title={
        mode === "signup"
          ? "Create your account"
          : mode === "reset"
            ? "Reset password"
            : "Welcome back"
      }
    >
      <Image
        source={assets["shopsure_logo_transparent_background.png"]}
        contentFit="contain"
        style={{ width: "100%", height: 90 }}
      />
      <Heading>Your next great find is waiting.</Heading>
      <Label meta>
        Local demo identity · use fictional details and a demo-only password.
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
          secureTextEntry
          autoCapitalize="none"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          onSubmitEditing={() => void submit()}
        />
      )}
      {error && <Notice message={error} retry={() => void submit()} />}
      {notice && <Label>{notice}</Label>}
      <Button
        title={
          busy
            ? "Please wait…"
            : mode === "signup"
              ? "Create local demo account"
              : mode === "reset"
                ? "Request recovery"
                : "Sign in to demo"
        }
        disabled={busy}
        onPress={() => void submit()}
      />
      <Button
        title={
          mode === "signup"
            ? "Already have an account? Sign in"
            : "New here? Sign Up"
        }
        variant="secondary"
        onPress={() => {
          setMode(mode === "signup" ? "login" : "signup");
          setError("");
          setNotice("");
        }}
      />
      {mode === "login" && (
        <Button
          title="Forgot password?"
          variant="secondary"
          onPress={() => setMode("reset")}
        />
      )}
      <Card>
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
      </Card>
    </Screen>
  );
}

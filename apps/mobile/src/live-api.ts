import {
  ApiFailure,
  requestJson,
} from "@shopsure/core/services/api-request.js";
import { expoClient, storageAdapter } from "@better-auth/expo/client";
import { createAuthClient } from "better-auth/client";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const traceNetwork =
  __DEV__ && process.env.EXPO_PUBLIC_SHOPSURE_HTTP_TRACE === "1";
export const apiOrigin = process.env.EXPO_PUBLIC_API_URL;
const appScheme = Constants.expoConfig?.scheme;
// The separate acceptance package uses the existing QA native origin for
// password and session requests. Google remains gated by the actual app scheme.
const samsungHttpsAcceptance =
  appScheme === "shopsure-acceptance" &&
  apiOrigin === "https://shopsure-shopsure-qa-api.54llhf.easypanel.host";
const authScheme =
  appScheme === "shopsure-pilotci" || samsungHttpsAcceptance
    ? "shopsure-pilotci"
    : "shopsure";
const authStoragePrefix = "shopsure-live";

export const googleSignInEnabled =
  !samsungHttpsAcceptance &&
  ((authScheme === "shopsure-pilotci" && Platform.OS === "android" &&
    process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA === "1") ||
    (authScheme === "shopsure" && (Platform.OS === "android" || Platform.OS === "ios") &&
      process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_LIVE === "1")) &&
  typeof apiOrigin === "string" &&
  apiOrigin.startsWith("https://");

// Expo WebBrowser binds the browser completion to the per-attempt return URL.
const googleReturn = () =>
  `${authScheme}://oauth?returnNonce=${Crypto.randomUUID()}`;
export const liveAuth = apiOrigin
  ? createAuthClient({
      baseURL: apiOrigin,
      plugins: [
        expoClient({
          scheme: authScheme,
          cookiePrefix: "shopsure",
          storagePrefix: authStoragePrefix,
          storage: SecureStore,
          disableCache: true,
        }),
      ],
    })
  : null;

export async function beginGoogleSignIn() {
  if (!googleSignInEnabled || !liveAuth) throw new Error("Google sign-in is unavailable.");
  const returnURL = googleReturn();
  const result = await liveAuth.signIn.social({
    provider: "google",
    callbackURL: returnURL,
    errorCallbackURL: returnURL,
    requestSignUp: false,
  });
  if (result.error) throw new Error("Google sign-in could not be confirmed.");
}

export async function readGoogleLink() {
  if (!googleSignInEnabled) return false;
  const status = await liveRequest<{ linked: boolean }>(
    "/api/auth/google-link",
    "GET",
    undefined,
    { headers: { "expo-origin": authScheme + "://" } },
  );
  return status.linked === true;
}

export async function beginGoogleLink() {
  if (!googleSignInEnabled || !liveAuth) throw new Error("Google linking is unavailable.");
  const returnURL = googleReturn();
  const result = await liveAuth.linkSocial(
    {
      provider: "google",
      callbackURL: returnURL,
      errorCallbackURL: returnURL,
    },
    { headers: { "x-shopsure-request": "1" } },
  );
  if (result.error) throw new Error("Google linking could not be confirmed.");
  return readGoogleLink();
}

export async function liveRequest<T>(
  path: string,
  method = "GET",
  body?: object,
  {
    signal,
    headers,
    upload,
    timeoutMs,
  }: {
    signal?: AbortSignal;
    timeoutMs?: number;
    headers?: Record<string, string>;
    upload?: { mime: string; bytes: ArrayBuffer };
  } = {},
): Promise<T> {
  if (!liveAuth || !apiOrigin)
    throw new Error("The ShopSure API is unavailable.");
  const publicRead = method === "GET" && (path === "/api/exchange-rate" || path === "/api/auth/registration" || /^\/api\/catalogue(?:\/stores\/[^/?]+|\/[^/?]+)?(?:\?|$)/.test(path));
  // Only the loopback Playwright lab uses intercepted HTTP without native SecureStore.
  const browserLab = __DEV__ && Platform.OS === "web" &&
    process.env.EXPO_PUBLIC_SHOPSURE_SCREEN_LAB === "1" &&
    apiOrigin === "http://127.0.0.1:8082";
  const cookie = publicRead || browserLab ? undefined : await liveAuth.getCookie();
  return requestJson<T>(new URL(path, apiOrigin).href, {
    method,
    signal,
    timeoutMs,
    ...(traceNetwork && {
      onResponse: ({ status, durationMs, contentLength }) => {
        const route = path
          .split("?")[0]
          .replace(/\/[0-9a-f-]{36}(?=\/|$)/gi, "/:id");
        console.info(
          "ShopSure HTTP",
          method,
          route,
          status,
          durationMs,
          contentLength,
        );
      },
    }),
    credentials: "omit",
    headers: {
      ...(!publicRead && Platform.OS !== "web" && (authScheme === "shopsure-pilotci" || path === "/api/staff/invitations/redeem") && {
        "expo-origin": `${authScheme}://`,
      }),
      ...headers,
      ...(cookie && { Cookie: cookie }),
      ...((body || upload) && {
        "Content-Type": upload?.mime ?? "application/json",
        "X-ShopSure-Request": "1",
      }),
    },
    body: upload?.bytes ?? (body && JSON.stringify(body)),
  });
}

export function submitEmailAccess(
  flow: "email-signup" | "email-recovery",
  step: "request" | "confirm",
  body: object,
) {
  return liveRequest<{ ok: boolean }>(`/api/auth/${flow}/${step}`, "POST", body, {
    headers: { "expo-origin": `${authScheme}://` },
  });
}

export async function signOutLiveSession() {
  if (Platform.OS === "web") {
    const result = await liveAuth?.signOut();
    if (!result || result.error) throw new Error("Sign-out was not confirmed.");
    return;
  }
  // Expo's sign-out hook clears its cookie before sending the request.
  // Keep it available for recovery until the server confirms revocation.
  const result = await liveRequest<{ success: boolean }>(
    "/api/auth/sign-out",
    "POST",
    { disableRedirect: true },
    { headers: { "expo-origin": `${authScheme}://` } },
  );
  if (result?.success !== true) throw new Error("Sign-out was not confirmed.");
  try {
    await liveRequest("/api/me");
    throw new Error("The server session is still active.");
  } catch (failure) {
    if (!(failure instanceof ApiFailure) || failure.status !== 401)
      throw failure;
  }
  await storageAdapter(SecureStore).setItemAsync(
    `${authStoragePrefix}_cookie`,
    "{}",
  );
  if (await liveAuth?.getCookie())
    throw new Error("The session cookie was not cleared.");
}

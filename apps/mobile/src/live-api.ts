import { requestJson } from "@shopsure/core/services/api-request.js";
import { expoClient } from "@better-auth/expo/client";
import { createAuthClient } from "better-auth/client";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const traceNetwork =
  __DEV__ && process.env.EXPO_PUBLIC_SHOPSURE_HTTP_TRACE === "1";

export const apiOrigin = process.env.EXPO_PUBLIC_API_URL;
export const liveAuth = apiOrigin
  ? createAuthClient({
      baseURL: apiOrigin,
      plugins: [
        expoClient({
          scheme: "shopsure",
          cookiePrefix: "shopsure",
          storagePrefix: "shopsure-live",
          storage: SecureStore,
          disableCache: true,
        }),
      ],
    })
  : null;

export async function liveRequest<T>(
  path: string,
  method = "GET",
  body?: object,
  {
    signal,
    headers,
    upload,
  }: {
    signal?: AbortSignal;
    headers?: Record<string, string>;
    upload?: { mime: string; bytes: ArrayBuffer };
  } = {},
): Promise<T> {
  if (!liveAuth || !apiOrigin)
    throw new Error("The ShopSure API is unavailable.");
  const publicRead = method === "GET" && (path === "/api/exchange-rate" || /^\/api\/catalogue(?:\/[^/?]+)?(?:\?|$)/.test(path));
  // Only the loopback Playwright lab uses intercepted HTTP without native SecureStore.
  const browserLab = __DEV__ && Platform.OS === "web" &&
    process.env.EXPO_PUBLIC_SHOPSURE_SCREEN_LAB === "1" &&
    apiOrigin === "http://127.0.0.1:8082";
  const cookie = publicRead || browserLab ? undefined : await liveAuth.getCookie();
  return requestJson<T>(new URL(path, apiOrigin).href, {
    method,
    signal,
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

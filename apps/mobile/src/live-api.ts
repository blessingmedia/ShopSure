import { requestJson } from "@shopsure/core/services/api-request.js";
import { expoClient } from "@better-auth/expo/client";
import { createAuthClient } from "better-auth/client";
import * as SecureStore from "expo-secure-store";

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
        }),
      ],
    })
  : null;

export async function liveRequest<T>(
  path: string,
  method = "GET",
  body?: object,
): Promise<T> {
  if (!liveAuth || !apiOrigin)
    throw new Error("The ShopSure API is unavailable.");
  const cookie = await liveAuth.getCookie();
  return requestJson<T>(new URL(path, apiOrigin).href, {
    method,
    credentials: "omit",
    headers: {
      ...(cookie && { Cookie: cookie }),
      ...(body && {
        "Content-Type": "application/json",
        "X-ShopSure-Request": "1",
      }),
    },
    body: body && JSON.stringify(body),
  });
}

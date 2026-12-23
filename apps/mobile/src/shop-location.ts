import { useEffect, useState } from "react";
import type { SignupLocation } from "./live-email-access";
import { liveRequest } from "./live-api";

export function countryName(country: string) {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(country) ?? country;
  } catch {
    return country;
  }
}

export function useShopLocation() {
  const [location, setLocation] = useState<SignupLocation>(),
    [failed, setFailed] = useState(false),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setFailed(false);
    void liveRequest<{ signupLocation?: SignupLocation }>(
      "/api/auth/registration", "GET", undefined, { signal: abort.signal },
    ).then(({ signupLocation }) => {
      if (abort.signal.aborted) return;
      if (!signupLocation || !/^[A-Z]{2}$/.test(signupLocation.country) ||
        !Array.isArray(signupLocation.cities)) throw Error("No city coverage");
      const cities = [...new Set(signupLocation.cities.map(name => name.trim()).filter(Boolean))];
      if (!cities.length) throw Error("No city coverage");
      setLocation({country: signupLocation.country, cities});
    }).catch(() => {
      if (!abort.signal.aborted) setFailed(true);
    });
    return () => abort.abort();
  }, [attempt]);
  return {location, failed, retry: () => setAttempt(n => n + 1)};
}

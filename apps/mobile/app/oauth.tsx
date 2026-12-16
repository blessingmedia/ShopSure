import { Redirect } from "expo-router";

/**
 * Expo's auth browser consumes the OAuth response. A cold native launch
 * still needs a safe route that neither reads nor forwards its parameters.
 */
export default function OAuthReturn() {
  return <Redirect href="/(tabs)/profile" />;
}

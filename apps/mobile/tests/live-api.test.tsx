import {
  ApiFailure,
  requestJson,
} from "@shopsure/core/services/api-request.js";

const nonceA = "11111111-1111-4111-8111-111111111111";
const nonceB = "22222222-2222-4222-8222-222222222222";
const returnURL = (nonce: string) => `shopsure-pilotci://oauth?returnNonce=${nonce}`;
const mockRandomUUID = jest.fn();
const mockGetCookie = jest.fn();
const mockGoogleSignIn = jest.fn();
const mockGoogleLink = jest.fn();
const mockSetItemAsync = jest.fn();
const mockExpoClient = jest.fn((_options: unknown) => ({}));

jest.mock("expo-crypto", () => ({ randomUUID: mockRandomUUID }));

let mockAppScheme = "shopsure-pilotci";
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { get scheme() { return mockAppScheme; } } },
}));

jest.mock("@shopsure/core/services/api-request.js", () => ({
  ...jest.requireActual("@shopsure/core/services/api-request.js"),
  requestJson: jest.fn(),
}));
jest.mock("react-native", () => ({ Platform: { OS: "android" } }));
// Storage is exercised through the adapter mock, not Expo native modules.
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("better-auth/client", () => ({
  createAuthClient: () => ({
    getCookie: mockGetCookie,
    signIn: { social: mockGoogleSignIn },
    linkSocial: mockGoogleLink,
  }),
}));
jest.mock("@better-auth/expo/client", () => ({
  expoClient: (options: unknown) => mockExpoClient(options),
  storageAdapter: () => ({ setItemAsync: mockSetItemAsync }),
}));

let signOutLiveSession: typeof import("../src/live-api").signOutLiveSession;
let beginGoogleSignIn: typeof import("../src/live-api").beginGoogleSignIn;
let beginGoogleLink: typeof import("../src/live-api").beginGoogleLink;

beforeAll(() => {
  const originalOrigin = process.env.EXPO_PUBLIC_API_URL;
  const originalGoogleFlag = process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA;
  process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA = "1";
  process.env.EXPO_PUBLIC_API_URL = "https://example.invalid";
  try {
    ({ signOutLiveSession, beginGoogleSignIn, beginGoogleLink } = require("../src/live-api"));
    expect(mockExpoClient).toHaveBeenCalledWith(
      expect.objectContaining({ scheme: "shopsure-pilotci" }),
    );
  } finally {
    if (originalOrigin === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = originalOrigin;
    if (originalGoogleFlag === undefined) delete process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA;
    else process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA = originalGoogleFlag;
  }
});

beforeEach(() => {
  jest.clearAllMocks();
  mockRandomUUID.mockReset().mockReturnValueOnce(nonceA).mockReturnValueOnce(nonceB);
  mockGetCookie.mockResolvedValue("shopsure.session_token=fixture");
});

it("uses the existing native QA auth origin for Samsung HTTPS acceptance and disables Google", async () => {
  const originalOrigin = process.env.EXPO_PUBLIC_API_URL;
  const originalGoogleFlag = process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA;
  const qaOrigin = "https://shopsure-shopsure-qa-api.54llhf.easypanel.host";
  mockAppScheme = "shopsure-acceptance";
  process.env.EXPO_PUBLIC_API_URL = qaOrigin;
  process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA = "1";
  try {
    await jest.isolateModulesAsync(async () => {
      const { googleSignInEnabled, liveRequest } = require("../src/live-api");
      const { requestJson: isolatedRequest } = require("@shopsure/core/services/api-request.js");
      expect(mockExpoClient).toHaveBeenCalledWith(
        expect.objectContaining({ scheme: "shopsure-pilotci" }),
      );
      expect(googleSignInEnabled).toBe(false);
      await liveRequest("/api/me");
      expect(isolatedRequest).toHaveBeenCalledWith(
        qaOrigin + "/api/me",
        expect.objectContaining({
          headers: expect.objectContaining({ "expo-origin": "shopsure-pilotci://" }),
        }),
      );
    });
  } finally {
    mockAppScheme = "shopsure-pilotci";
    if (originalOrigin === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = originalOrigin;
    if (originalGoogleFlag === undefined) delete process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA;
    else process.env.EXPO_PUBLIC_SHOPSURE_GOOGLE_QA = originalGoogleFlag;
  }
});

it("retains the native cookie if server sign-out cannot be confirmed", async () => {
  jest.mocked(requestJson).mockRejectedValueOnce(new Error("Network failed"));
  await expect(signOutLiveSession()).rejects.toThrow("Network failed");
  expect(mockSetItemAsync).not.toHaveBeenCalled();
});

it("keeps the cookie when the server still accepts the session", async () => {
  jest
    .mocked(requestJson)
    .mockResolvedValueOnce({ success: true })
    .mockResolvedValueOnce({ role: "customer" });
  await expect(signOutLiveSession()).rejects.toThrow(
    "The server session is still active.",
  );
  expect(mockSetItemAsync).not.toHaveBeenCalled();
});

it("revokes the authenticated session before clearing its native cookie", async () => {
  jest
    .mocked(requestJson)
    .mockResolvedValueOnce({ success: true })
    .mockImplementationOnce(async () => {
      expect(mockSetItemAsync).not.toHaveBeenCalled();
      throw new ApiFailure({ status: 401 });
    });
  mockSetItemAsync.mockImplementationOnce(async () =>
    mockGetCookie.mockResolvedValue(""),
  );
  await signOutLiveSession();

  expect(requestJson).toHaveBeenCalledWith(
    "https://example.invalid/api/auth/sign-out",
    expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({
        Cookie: "shopsure.session_token=fixture",
        "expo-origin": "shopsure-pilotci://",
      }),
    }),
  );
  expect(requestJson).toHaveBeenLastCalledWith(
    "https://example.invalid/api/me",
    expect.objectContaining({
      headers: {
        Cookie: "shopsure.session_token=fixture",
        "expo-origin": "shopsure-pilotci://",
      },
    }),
  );
  expect(mockSetItemAsync).toHaveBeenCalledWith("shopsure-live_cookie", "{}");
});

it("starts Google sign-in with the isolated callback and keeps enrollment closed", async () => {
  mockGoogleSignIn.mockResolvedValueOnce({ data: {} });
  await beginGoogleSignIn();
  expect(mockGoogleSignIn).toHaveBeenCalledWith({
    provider: "google",
    callbackURL: returnURL(nonceA),
    errorCallbackURL: returnURL(nonceA),
    requestSignUp: false,
  });
});

it("uses API state to confirm a link after the browser returns", async () => {
  mockGoogleLink.mockResolvedValue({ data: {} });
  jest.mocked(requestJson).mockResolvedValueOnce({ linked: false });
  await expect(beginGoogleLink()).resolves.toBe(false);
  jest.mocked(requestJson).mockResolvedValueOnce({ linked: true });
  await expect(beginGoogleLink()).resolves.toBe(true);
  expect(mockGoogleLink).toHaveBeenNthCalledWith(
    1,
    {
      provider: "google",
      callbackURL: returnURL(nonceA),
      errorCallbackURL: returnURL(nonceA),
    },
    { headers: { "x-shopsure-request": "1" } },
  );
});

it("uses a different browser return nonce for each authentication attempt", async () => {
  mockGoogleSignIn.mockResolvedValue({ data: {} });
  await beginGoogleSignIn();
  await beginGoogleSignIn();
  expect(mockGoogleSignIn).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({ callbackURL: returnURL(nonceA), errorCallbackURL: returnURL(nonceA) }),
  );
  expect(mockGoogleSignIn).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({ callbackURL: returnURL(nonceB), errorCallbackURL: returnURL(nonceB) }),
  );
});

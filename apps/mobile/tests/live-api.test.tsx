import {
  ApiFailure,
  requestJson,
} from "@shopsure/core/services/api-request.js";

const mockGetCookie = jest.fn();
const mockSetItemAsync = jest.fn();
const mockExpoClient = jest.fn((_options: unknown) => ({}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { scheme: "shopsure-pilotci" } },
}));

jest.mock("@shopsure/core/services/api-request.js", () => ({
  ...jest.requireActual("@shopsure/core/services/api-request.js"),
  requestJson: jest.fn(),
}));
jest.mock("better-auth/client", () => ({
  createAuthClient: () => ({ getCookie: mockGetCookie }),
}));
jest.mock("@better-auth/expo/client", () => ({
  expoClient: (options: unknown) => mockExpoClient(options),
  storageAdapter: () => ({ setItemAsync: mockSetItemAsync }),
}));

let signOutLiveSession: typeof import("../src/live-api").signOutLiveSession;

beforeAll(() => {
  const originalOrigin = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = "https://example.invalid";
  try {
    ({ signOutLiveSession } = require("../src/live-api"));
    expect(mockExpoClient).toHaveBeenCalledWith(
      expect.objectContaining({ scheme: "shopsure-pilotci" }),
    );
  } finally {
    if (originalOrigin === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = originalOrigin;
  }
});

beforeEach(() => {
  jest.clearAllMocks();
  mockGetCookie.mockResolvedValue("shopsure.session_token=fixture");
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
      headers: { Cookie: "shopsure.session_token=fixture" },
    }),
  );
  expect(mockSetItemAsync).toHaveBeenCalledWith("shopsure-live_cookie", "{}");
});

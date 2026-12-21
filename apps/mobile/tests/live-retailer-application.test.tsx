import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { requestJson } from "@shopsure/core/services/api-request.js";
import { LiveRetailerApplication } from "../src/live-retailer-application";

const mockRequest = jest.fn();
jest.mock("../src/live-shop", () => ({
  useLiveShop: () => ({ pilotRetailer: true, requestWithSession: mockRequest }),
}));
const mockPhoto = { mime: "image/jpeg", bytes: new ArrayBuffer(24) };
const mockChooseBusinessImage = jest.fn();
jest.mock("../src/customer-photo", () => ({
  chooseImageUpload: (...args: unknown[]) => mockChooseBusinessImage(...args),
}));
jest.mock("../src/retailer-document-camera", () => ({
  RetailerDocumentCamera: ({
    onConfirm,
    notice,
    uploading,
  }: {
    onConfirm: (photo: typeof mockPhoto) => Promise<void>;
    notice: string;
    uploading: boolean;
  }) => {
    const { Button, Text, View } = require("react-native");
    return (
      <View>
        {!!notice && <Text>{notice}</Text>}
        <Button
          title="Confirm fixture photo"
          disabled={uploading}
          onPress={() => onConfirm(mockPhoto)}
        />
      </View>
    );
  },
}));

const path = "/api/retailer/application";
const details = {
  first_name: "Moyo",
  surname: "Fixture",
  residential_address: "Sample Street, Harare",
  phone: "+263 772 000 000",
  document_type: "national_id",
  document_number: "12-345678A90",
};
const policy = {
  identity_details: true,
  selfie_required: false,
  synthetic_only: true,
  contact: details,
};
const draft = {
  id: "acbdef01-0000-4000-8000-000000000000",
  shop_name: "Fixture Studio",
  legal_name: "Moyo Fixture",
  status: "draft",
  revision: "fixture-revision",
  has_document: false,
};

beforeEach(() => {
  mockRequest.mockReset();
  mockChooseBusinessImage.mockReset();
});
afterEach(() => jest.restoreAllMocks());

function timeoutAtTransport(method: string, timeoutMs = 10) {
  jest.spyOn(global, "fetch").mockImplementationOnce(
    (_, options) =>
      new Promise((_, reject) => {
        options?.signal?.addEventListener("abort", () =>
          reject(new Error("fixture deadline")),
        );
      }),
  );
  return () =>
    requestJson("https://fixture.invalid" + path, { method, timeoutMs });
}

it("reconciles a persisted details save after timeout and opens the document step", async () => {
  mockRequest
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(policy)
    .mockImplementationOnce(timeoutAtTransport("PUT"))
    .mockResolvedValueOnce(draft)
    .mockResolvedValueOnce({ ...policy, draft: details });
  await render(<LiveRetailerApplication />);
  await fireEvent.changeText(
    await screen.findByLabelText("Shop name"),
    draft.shop_name,
  );
  const number = screen.getByLabelText("National ID number");
  expect(number.props.accessibilityHint).toMatch(/national ID/);
  await fireEvent.changeText(number, "12 345678 a 9");
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  await fireEvent.changeText(number, "12-345678-a-90");
  expect(screen.getByLabelText("National ID number").props.value).toBe(
    details.document_number,
  );
  await fireEvent.press(
    screen.getByRole("checkbox", { name: "I am 18 or older" }),
  );
  await fireEvent.press(
    screen.getByRole("checkbox", { name: "I agree to private staff review" }),
  );
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(
    await screen.findByRole("button", { name: "Open document camera" }),
  ).toBeTruthy();
  expect(screen.queryByText(/QA only|Choose ID photo/)).toBeNull();
  expect(
    mockRequest.mock.calls.filter((args) => args[1] === "PUT"),
  ).toHaveLength(1);
  expect(mockRequest).toHaveBeenCalledWith(
    path,
    "PUT",
    expect.objectContaining({ details }),
  );
});

it("resumes an attached document and confirms a submission after a lost response", async () => {
  mockRequest
    .mockResolvedValueOnce({ ...draft, has_document: true })
    .mockResolvedValueOnce({ ...policy, draft: details })
    .mockImplementationOnce(timeoutAtTransport("POST"))
    .mockResolvedValueOnce({
      ...draft,
      status: "submitted",
      has_document: true,
    });
  await render(<LiveRetailerApplication />);
  await fireEvent.press(
    await screen.findByRole("button", { name: "Submit application" }),
  );
  expect(await screen.findByText("Application submitted")).toBeTruthy();
  expect(screen.getByText("Reference ACBDEF01")).toBeTruthy();
  expect(
    mockRequest.mock.calls.filter((args) => args[1] === "POST"),
  ).toHaveLength(1);
});

it("keeps an unsaved passport form through a timed-out first write and allows one retry", async () => {
  const timeout = timeoutAtTransport("PUT", 250);
  let attempts = 0;
  mockRequest.mockImplementation(async (route, method) => {
    if (route === path + "/requirements") return policy;
    if (method !== "PUT") return null;
    return ++attempts === 1 ? timeout() : draft;
  });
  await render(<LiveRetailerApplication />);
  await fireEvent.changeText(
    await screen.findByLabelText("Shop name"),
    draft.shop_name,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Passport" }));
  await fireEvent.press(
    screen.getByRole("checkbox", { name: "I am 18 or older" }),
  );
  await fireEvent.press(
    screen.getByRole("checkbox", { name: "I agree to private staff review" }),
  );
  await fireEvent.changeText(screen.getByLabelText("Passport number"), "x");
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  await fireEvent.changeText(
    screen.getByLabelText("Passport number"),
    "test0001",
  );
  const advance = screen.getByRole("button", { name: "Continue" });
  await fireEvent.press(advance);
  const saving = screen.getByRole("button", { name: "Please wait" });
  expect(saving).toBeDisabled();
  await fireEvent.press(saving);
  expect(await screen.findByText(/could not confirm the save/i)).toBeTruthy();
  expect(
    mockRequest.mock.calls.filter((args) => args[1] === "PUT"),
  ).toHaveLength(1);
  await fireEvent.press(
    screen.getByRole("button", { name: "Refresh application" }),
  );
  expect(screen.getByLabelText("Passport number").props.value).toBe("TEST0001");
  expect(screen.getByLabelText("Shop name").props.value).toBe(draft.shop_name);
  const retry = await screen.findByRole("button", { name: "Continue" });
  expect(retry).toBeEnabled();
  await fireEvent.press(retry);
  expect(
    await screen.findByRole("button", { name: "Open document camera" }),
  ).toBeTruthy();
  const writes = mockRequest.mock.calls.filter((args) => args[1] === "PUT");
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual(writes[0]);
});

it("keeps the document preview available after an upload timeout and retries the same bytes", async () => {
  mockRequest
    .mockResolvedValueOnce(draft)
    .mockResolvedValueOnce({ ...policy, draft: details })
    .mockImplementationOnce(timeoutAtTransport("PUT"))
    .mockResolvedValueOnce({
      ...draft,
      has_document: true,
      revision: "uploaded-revision",
    });
  await render(<LiveRetailerApplication />);
  await fireEvent.press(
    await screen.findByRole("button", { name: "Open document camera" }),
  );
  await fireEvent.press(
    screen.getByRole("button", { name: "Confirm fixture photo" }),
  );
  expect(await screen.findByText(/could not confirm the save/i)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  await fireEvent.press(
    screen.getByRole("button", { name: "Confirm fixture photo" }),
  );
  expect(await screen.findByRole("button", { name: "Continue" })).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "Confirm fixture photo" }),
  ).toBeNull();
  const writes = mockRequest.mock.calls.filter((args) => args[1] === "PUT");
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual(writes[0]);
  expect(writes[1]?.[3].upload).toBe(mockPhoto);
});

it("requires both business documents and reviews the registered name before submission", async () => {
  const applicant = {
    ...draft,
    business_name: "Fixture Trading (Private) Limited",
    has_document: true,
  };
  const registration = {
    ...applicant,
    has_business_registration: true,
    revision: "registration-revision",
  };
  const operating = {
    ...registration,
    has_business_operating_document: true,
    revision: "operating-revision",
  };
  const operatingPhoto = { mime: "image/png", bytes: new ArrayBuffer(32) };
  mockChooseBusinessImage
    .mockResolvedValueOnce(mockPhoto)
    .mockResolvedValueOnce(operatingPhoto);
  mockRequest
    .mockResolvedValueOnce(applicant)
    .mockResolvedValueOnce({
      ...policy,
      draft: details,
      business_documents_required: true,
    })
    .mockResolvedValueOnce(registration)
    .mockResolvedValueOnce(operating)
    .mockResolvedValueOnce({ ...operating, status: "submitted" });

  await render(<LiveRetailerApplication />);
  const registrationButton = await screen.findByRole("button", {
    name: "Upload business registration",
  });
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  await fireEvent.press(registrationButton);
  expect(
    screen.getByRole("button", { name: "Replace business registration" }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  await fireEvent.press(
    screen.getByRole("button", { name: "Upload operating document" }),
  );
  await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByText("Registered business name")).toBeTruthy();
  expect(screen.getByText(applicant.business_name)).toBeTruthy();
  expect(
    screen.getByText("Business registration and operating document attached"),
  ).toBeTruthy();
  expect(mockChooseBusinessImage.mock.calls).toEqual([
    ["gallery"],
    ["gallery"],
  ]);
  expect(mockRequest).toHaveBeenCalledWith(
    path + "/business-registration/" + applicant.revision,
    "PUT",
    undefined,
    expect.objectContaining({ upload: mockPhoto }),
  );
  expect(mockRequest).toHaveBeenCalledWith(
    path + "/business-operating/" + registration.revision,
    "PUT",
    undefined,
    expect.objectContaining({ upload: operatingPhoto }),
  );
  await fireEvent.press(
    screen.getByRole("button", { name: "Submit application" }),
  );
  expect(await screen.findByText("Application submitted")).toBeTruthy();
  expect(mockRequest).toHaveBeenCalledWith(path + "/submit", "POST", {
    revision: operating.revision,
  });
});

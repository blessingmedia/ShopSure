import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { LiveRetailerApplication } from "../src/live-retailer-application";

const mockRequest = jest.fn();
jest.mock("../src/live-shop", () => ({
  useLiveShop: () => ({ pilotRetailer: true, requestWithSession: mockRequest }),
}));
jest.mock("../src/retailer-document-camera", () => ({
  RetailerDocumentCamera: () => null,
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

beforeEach(() => mockRequest.mockReset());

it("reconciles a persisted details save after timeout and opens the document step", async () => {
  mockRequest
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(policy)
    .mockRejectedValueOnce(new ApiFailure({ code: "timeout", mutation: true }))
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
    .mockRejectedValueOnce(
      new ApiFailure({ code: "connection_failed", mutation: true }),
    )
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

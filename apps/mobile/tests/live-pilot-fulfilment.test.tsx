import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { liveRequest } from "../src/live-api";
import { LivePilotStaffWorkspace } from "../src/live-pilot-fulfilment";

jest.mock("../src/live-api", () => ({ liveRequest: jest.fn() }));

const request = jest.mocked(liveRequest);

beforeEach(() => request.mockReset());

it("keeps the courier on shift when an assigned handoff blocks shift close", async () => {
  const shift = { on_shift: true, revision: "fixture-revision" };
  request.mockResolvedValueOnce({ orders: [], shift });
  request.mockRejectedValueOnce(new ApiFailure({ status: 409, code: "staff_courier_in_use" }));
  request.mockResolvedValueOnce({ orders: [], shift });
  await render(<LivePilotStaffWorkspace role="deliverer" signOut={async () => {}} onExpired={jest.fn()} />);
  await screen.findByText("On shift");
  await fireEvent.press(screen.getByRole("tab", { name: "Profile" }));
  await fireEvent.press(screen.getByRole("button", { name: "End shift" }));
  expect(request).toHaveBeenLastCalledWith("/api/pilot/shift", "POST", {
    on_shift: false,
    revision: shift.revision,
  });
  await screen.findByText("Complete your assigned handoffs before ending your shift.");
  await fireEvent.press(screen.getByRole("button", { name: "Refresh orders" }));
  await screen.findByText("On shift");
});

it("shows the assigned courier the next action and withdraws order data on session loss", async () => {
  const order = {
    id: "8b0d49aa-44ce-43d9-aadd-6b33ea52785d",
    status: "pilot_in_transit",
    method: "delivery",
    centre_id: null,
    destination: { street: "Fixture Street", area: "Test Area", town: "Harare" },
    items: [{ name: "Fixture jacket", quantity: 1 }],
  };
  request.mockResolvedValueOnce({ orders: [order] });
  request.mockRejectedValueOnce(new ApiFailure({ status: 401 }));
  const onExpired = jest.fn();
  await render(<LivePilotStaffWorkspace role="deliverer" signOut={async () => {}} onExpired={onExpired} />);
  await screen.findByText("Fixture Street, Test Area, Harare");
  const submit = screen.getByRole("button", { name: "Confirm delivery" });
  expect(submit).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText("Delivery code"), "0123456789abcdef");
  await fireEvent.press(submit);
  expect(request).toHaveBeenLastCalledWith(
    "/api/pilot/fulfilment/" + order.id,
    "POST",
    { action: "deliver", code: "0123456789ABCDEF" },
  );
  expect(onExpired).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Fixture Street/)).toBeNull();
  expect(screen.queryByText(/Fixture jacket/)).toBeNull();
});

it("uses the collection-specific empty state and returns to the queue on refresh", async () => {
  request.mockResolvedValueOnce({ orders: [] });
  request.mockResolvedValueOnce({ orders: [{
    id: "e12cc4d1-4a81-403d-9064-8085e142e4d1",
    status: "pilot_ready_for_pickup",
    method: "pickup",
    centre_id: "fixture-centre",
    centre_name: "Test centre",
    items: [],
  }] });
  await render(<LivePilotStaffWorkspace role="pickup_operator" signOut={async () => {}} onExpired={jest.fn()} />);
  await screen.findByText("No parcels at this centre");
  await fireEvent.press(screen.getByRole("button", { name: "Refresh orders" }));
  await screen.findByText("Test centre");
  expect(screen.getByLabelText("Pickup code")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Confirm delivery" })).toBeNull();
});

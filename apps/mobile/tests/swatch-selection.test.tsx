import React, { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ColourSwatches } from "../src/live-product-ui";

const names = ["Ivory", "Navy", "Sage", "Black", "White", "Burgundy", "Dusty rose", "Sky blue"];

function ProductColours() {
  const [selected, setSelected] = useState<string>();
  return <ColourSwatches colours={names} selected={selected} onSelect={setSelected} />;
}

test("eight swatches announce names and distinguish a long press from selection", async () => {
  await render(<ProductColours />);
  jest.useFakeTimers();
  try {
    expect(screen.getByTestId("product-colour-rail").props.horizontal).toBe(true);
    expect(screen.getAllByRole("button")).toHaveLength(8);
    expect(screen.queryByText("Sky blue")).toBeNull();
    await fireEvent(screen.getByRole("button", { name: "Sky blue" }), "longPress");
    expect(screen.getByText("Sky blue")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sky blue", selected: false })).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(2000); });
    expect(screen.queryByText("Sky blue")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Ivory" }));
    expect(screen.getByText("Ivory")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ivory", selected: true })).toBeTruthy();
  } finally {
    jest.useRealTimers();
  }
});

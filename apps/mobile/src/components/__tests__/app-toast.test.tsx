import React from "react";
import Toast from "react-native-toast-message";

import { AppToast } from "@/components/AppToast";
import { showInfoToast, showSuccessToast } from "@/lib/toast";
import { act, fireEvent, renderWithTheme, screen } from "@/test-utils";

it("renders passive alerts and dismisses an actionable toast on press", () => {
  renderWithTheme(<AppToast />);
  act(() => showSuccessToast("Saved"));
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();

  const action = jest.fn();
  const hide = jest.spyOn(Toast, "hide");
  act(() => showInfoToast("Records", "Open pregnancies", action));
  fireEvent.press(
    screen.getByRole("button", { name: "Records. Open pregnancies" }),
  );
  expect(hide).toHaveBeenCalledTimes(1);
  expect(action).toHaveBeenCalledTimes(1);
  hide.mockRestore();
});

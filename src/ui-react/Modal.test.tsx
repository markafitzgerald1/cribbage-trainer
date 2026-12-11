import "@testing-library/jest-dom";
import "@testing-library/jest-dom/jest-globals";
import { describe, expect, it, jest } from "@jest/globals";
import Modal from "./Modal";
import React from "react";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

describe("modal component", () => {
  const renderModal = (show: boolean, onClose: () => void = jest.fn()) =>
    render(
      <Modal
        label="Sample"
        onClose={onClose}
        show={show}
      >
        <div>Lorem, ipsum...</div>
      </Modal>,
    );

  it("is hidden when show is false", () => {
    const { queryByRole } = renderModal(false);

    expect(queryByRole("button")).toBeNull();
  });

  it("is shown when show is true", () => {
    const { getByRole } = renderModal(true);

    expect(getByRole("button")).toBeTruthy();
  });

  it("renders the close button with aria-label outside the scrolling body", () => {
    const { getByRole, getByText } = renderModal(true);

    const closeButton = getByRole("button", { name: "Close modal" });
    const content = getByText("Lorem, ipsum...");

    expect(closeButton).toBeInTheDocument();
    expect(content.parentElement).not.toContainElement(closeButton);
    expect(closeButton.parentElement).toContainElement(content.parentElement);
  });

  // The button after the dialog is where Tab would land if it could leave.
  const renderControls = (controls: React.ReactNode) => ({
    user: userEvent.setup(),
    ...render(
      <>
        <Modal
          label="Sample"
          onClose={jest.fn()}
          show
        >
          {controls}
        </Modal>
        <button type="button">Behind the dialog</button>
      </>,
    ),
  });

  it.each([
    {
      children: (
        <a
          aria-label="Last"
          href="https://example.com/"
        >
          Last
        </a>
      ),
      name: "a link",
    },
    {
      children: (
        <>
          <input
            aria-label="Last"
            defaultChecked
            name="choice"
            type="radio"
          />
          <input
            aria-label="Unchecked"
            name="choice"
            type="radio"
          />
        </>
      ),
      name: "a radio group at its checked option",
    },
    {
      children: (
        <>
          <button
            aria-label="Last"
            type="button"
          />
          <button
            aria-label="Unavailable"
            disabled
            type="button"
          />
        </>
      ),
      name: "a button followed by a disabled one",
    },
    {
      children: (
        <details>
          <summary aria-label="Last">Last</summary>
        </details>
      ),
      name: "a collapsed section",
    },
  ])("wraps from $name to the close button", async ({ children }) => {
    const { getByLabelText, user } = renderControls(children);

    getByLabelText("Last").focus();
    await user.tab();

    expect(getByLabelText("Close modal")).toHaveFocus();
  });

  it("tabs on from one control to the next", async () => {
    const { getByLabelText, user } = renderControls(
      <input aria-label="Only field" />,
    );

    getByLabelText("Close modal").focus();
    await user.tab();

    expect(getByLabelText("Only field")).toHaveFocus();
  });

  it("leaves keys other than Tab to the focused control", async () => {
    const handleClick = jest.fn();
    const { getByRole, user } = renderControls(
      <button
        onClick={handleClick}
        type="button"
      >
        Last
      </button>,
    );

    getByRole("button", { name: "Last" }).focus();
    await user.keyboard("{Enter}");

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  // The privacy policy keeps its dialog mounted and only flips `show`.
  it("takes, keeps and hands back focus when shown after mounting", async () => {
    const view = (show: boolean) => (
      <>
        <button type="button">Opener</button>
        <Modal
          label="Sample"
          onClose={jest.fn()}
          show={show}
        >
          <p>Sample content</p>
        </Modal>
      </>
    );
    const { getByLabelText, getByRole, rerender } = render(view(false));
    const opener = getByRole("button", { name: "Opener" });
    opener.focus();

    rerender(view(true));

    expect(getByRole("dialog")).toHaveFocus();
    expect(getByRole("dialog")).toHaveAttribute("aria-modal", "true");

    await userEvent.setup().tab({ shift: true });

    expect(getByLabelText("Close modal")).toHaveFocus();

    rerender(view(false));

    expect(opener).toHaveFocus();
  });

  it("calls onClose when the close button is clicked", () => {
    const onClose = jest.fn();
    const { getByLabelText } = renderModal(true, onClose);

    getByLabelText("Close modal").click();

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

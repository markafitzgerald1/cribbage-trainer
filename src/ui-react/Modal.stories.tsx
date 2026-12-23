import type { Meta, StoryObj } from "@storybook/react-vite";
import Modal, { type ModalProps } from "./Modal";
import { expect, fireEvent, userEvent } from "storybook/test";
import { PrivacyPolicy as PrivacyPolicyNode } from "./PrivacyPolicy";
import { useState } from "react";

const meta = {
  component: Modal,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
  title: "Modal",
} satisfies Meta<ModalProps>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    children: <p>Sample modal content.</p>,
    label: "Sample",
    onClose: () => null,
    show: true,
  },
  decorators: [
    (Story) => (
      <div style={{ minHeight: "300px", position: "relative" }}>
        <Story />
      </div>
    ),
  ],
};

const privacyPolicyArgs = {
  children: <PrivacyPolicyNode />,
  label: "Privacy policy",
  onClose: () => null,
  show: true,
};

export const ShownPrivacyPolicy: Story = {
  args: privacyPolicyArgs,
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent(
      "Privacy Policy for Cribbage Trainer",
    );
  },
};

export const KeyboardStaysInside: Story = {
  args: privacyPolicyArgs,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("dialog")).toHaveFocus();

    await userEvent.tab({ shift: true });

    await expect(canvas.getByText("Earlier updates")).toHaveFocus();

    await userEvent.tab();

    await expect(
      canvas.getByRole("button", { name: "Close modal" }),
    ).toHaveFocus();
  },
};

export const ClosedPrivacyPolicy: Story = {
  args: privacyPolicyArgs,
  play: async ({ canvasElement }) => {
    const closeButton = canvasElement.querySelector("button");

    await fireEvent.click(closeButton!);

    await expect(canvasElement).not.toHaveTextContent(
      "Privacy Policy for Cribbage Trainer",
    );
  },
  render: () => {
    const [show, setShow] = useState(true);
    return (
      <Modal
        label="Privacy policy"
        onClose={() => setShow(false)}
        show={show}
      >
        <PrivacyPolicyNode />
      </Modal>
    );
  },
};

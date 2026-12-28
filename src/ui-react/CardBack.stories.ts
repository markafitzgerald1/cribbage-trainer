import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { CardBack } from "./CardBack";
import { createElement } from "react";

const DECK_FONT_SIZE = "1.65rem";
const HAND_FONT_SIZE = "4.5rem";

const cardShape = (svg: SVGSVGElement | null) => {
  if (svg === null) {
    throw new Error("Expected CardBack SVG");
  }
  const { height, width } = svg.getBoundingClientRect();
  return {
    isFiveBySeven: Math.abs(width / height - 5 / 7) < 0.05,
    viewBox: svg.getAttribute("viewBox"),
  };
};

const meta = {
  args: {
    label: null,
  },
  component: CardBack,
  decorators: [
    (Story, context) =>
      createElement(
        "div",
        {
          style: {
            backgroundColor: "#14361b",
            display: "inline-flex",
            fontSize:
              (Reflect.get(context.parameters, "fontSize") as string | null) ??
              HAND_FONT_SIZE,
            padding: "1rem",
          },
        },
        createElement(Story),
      ),
  ],
  parameters: {
    fontSize: HAND_FONT_SIZE,
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "CardBack",
} satisfies Meta<typeof CardBack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DeckSize: Story = {
  parameters: {
    fontSize: DECK_FONT_SIZE,
  },
  play: async ({ canvasElement }) => {
    const svg = canvasElement.querySelector("svg");

    await expect(cardShape(svg)).toStrictEqual({
      isFiveBySeven: true,
      viewBox: "0 0 50 70",
    });
    await expect(svg).toHaveAttribute("aria-hidden", "true");
    await expect(within(canvasElement).queryByRole("img")).toBeNull();
  },
};

export const HandSize: Story = {
  play: async ({ canvasElement }) => {
    await expect(cardShape(canvasElement.querySelector("svg"))).toStrictEqual({
      isFiveBySeven: true,
      viewBox: "0 0 50 70",
    });
  },
};

export const WithAccessibleLabel: Story = {
  args: {
    label: "Bot face-down card",
  },
  play: async ({ canvasElement }) => {
    const image = within(canvasElement).getByRole("img", {
      name: "Bot face-down card",
    });

    await expect(cardShape(image as unknown as SVGSVGElement)).toStrictEqual({
      isFiveBySeven: true,
      viewBox: "0 0 50 70",
    });
    await expect(image).not.toHaveAttribute("aria-hidden");
  },
};

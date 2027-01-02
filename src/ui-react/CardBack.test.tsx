import { describe, expect, it } from "@jest/globals";
import { CardBack } from "./CardBack";
import { createElement } from "react";
import { render } from "@testing-library/react";

describe("card back component", () => {
  it("renders a 5:7 inline SVG hidden from screen readers by default", () => {
    const { container, queryByRole } = render(<CardBack />);
    const svg = container.querySelector("svg");

    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 50 70");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(queryByRole("img")).toBeNull();
    expect(container.textContent).toBe("");
  });

  it("supports createElement defaults and optional accessible label", () => {
    const defaultRendered = render(createElement(CardBack));
    const labeled = render(<CardBack label="Face-down card" />);

    expect(
      defaultRendered.container
        .querySelector("svg")
        ?.getAttribute("aria-hidden"),
    ).toBe("true");
    expect(labeled.getByRole("img", { name: "Face-down card" })).toBeTruthy();
  });
});

// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SafeImg } from "./SafeImg";

describe("SafeImg", () => {
  it("swaps a failed image for the fallback", () => {
    render(
      <SafeImg src="/x.jpg" alt="pic" fallback={<i data-testid="fb" />} />,
    );
    fireEvent.error(screen.getByAltText("pic"));
    expect(screen.queryByAltText("pic")).toBeNull();
    expect(screen.getByTestId("fb")).toBeTruthy();
  });
  it("renders nothing by default on failure", () => {
    const { container } = render(<SafeImg src="/x.jpg" alt="pic" />);
    fireEvent.error(screen.getByAltText("pic"));
    expect(container.innerHTML).toBe("");
  });
});

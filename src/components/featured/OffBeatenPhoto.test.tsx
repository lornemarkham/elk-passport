// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { OffBeatenPhoto } from "./OffBeatenPhoto";

describe("OffBeatenPhoto", () => {
  it("shows the picture, then a fallback instead of a broken glyph when it fails", () => {
    const { container } = render(<OffBeatenPhoto src="/x.jpg" alt="A jam" />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/x.jpg");
    fireEvent.error(img);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByTestId("obp-photo-fallback")).toBeTruthy();
  });
});

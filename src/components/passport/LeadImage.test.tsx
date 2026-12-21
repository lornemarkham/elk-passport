import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LeadImage } from "./LeadImage";

const DEAD = "https://publisher.example/taken-down.jpg";

describe("LeadImage", () => {
  it("shows the picture while it loads", () => {
    const { container } = render(<LeadImage src={DEAD} alt="Poster" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(DEAD);
  });

  it("drops a picture that fails after hydration, with nothing in its place", () => {
    const { container } = render(<LeadImage src={DEAD} />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
  });

  it("gives way to the fallback the page shows without a picture", () => {
    const { container } = render(
      <LeadImage src={DEAD} fallback={<p>No photograph yet</p>} />,
    );
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("No photograph yet")).toBeTruthy();
  });
});

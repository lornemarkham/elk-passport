import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PosterQr, posterPath } from "./PosterQr";

/**
 * A display's poster code is how a visitor who passes a house lands on its
 * page. It must point at that page's own route, on whichever host is serving
 * it, and draw only once a family opens it — nothing is drawn on every page.
 */

vi.mock("qrcode", () => ({
  default: {
    toDataURL: vi.fn(
      async (text: string) => `data:image/png;base64,${btoa(text)}`,
    ),
  },
}));

describe("PosterQr", () => {
  it("points at the display's own page route", () => {
    expect(posterPath("pin-42")).toBe("/christmas/lights/pin-42");
  });

  it("stays closed until a family asks, then draws the code for this page", async () => {
    render(<PosterQr id="pin-42" name="Maple Lane Lights" />);
    expect(screen.queryByRole("img")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: /make a poster code/i }),
    );

    const img = await screen.findByRole("img", {
      name: /QR code that opens Maple Lane Lights/,
    });
    const expected = `${window.location.origin}/christmas/lights/pin-42`;
    await waitFor(() =>
      expect(img.getAttribute("src")).toBe(
        `data:image/png;base64,${btoa(expected)}`,
      ),
    );
    expect(screen.getByText(/lands on/)).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /download for printing/i })
        .getAttribute("download"),
    ).toBe("pin-42-lights-poster-code.png");
  });

  it("closes again and removes the code", async () => {
    render(<PosterQr id="pin-42" name="Maple Lane Lights" />);
    fireEvent.click(
      screen.getByRole("button", { name: /make a poster code/i }),
    );
    await screen.findByRole("img");

    fireEvent.click(
      screen.getByRole("button", { name: /hide the poster code/i }),
    );

    expect(screen.queryByRole("img")).toBeNull();
  });
});

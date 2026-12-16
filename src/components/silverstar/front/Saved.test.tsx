import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Stop } from "@/domain/silverstar/stops";

/**
 * **Saved state is read once for the page, or not at all** (M1898).
 *
 * SilverStar's front page shows thirty-odd cards with a Save each. Signed in,
 * the boards are listed once and every card says "Saved" from that one read;
 * signed out, no board request is made on load or on Save (it could only be
 * refused), and Save offers the sign-in.
 */
const listBoards = vi.fn();
const listBoardItems = vi.fn();
const saveExperienceToBoard = vi.fn();
const createBoard = vi.fn();
const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));
vi.mock("@/lib/data/boards-repo", () => ({
  listBoards: () => listBoards(),
  listBoardItems: (id: string) => listBoardItems(id),
  createBoard: (name: string) => createBoard(name),
  saveExperienceToBoard: (b: string, e: string) => saveExperienceToBoard(b, e),
  removeExperienceFromBoard: async () => {},
  isSignedOut: () => false,
}));

import { SavedOnPage } from "./Saved";
import { StopActions } from "./StopActions";

const stop = (id: string): Stop =>
  ({ id, title: `Stop ${id}`, when: {}, type: "dining" }) as unknown as Stop;
const STOPS = ["a", "b", "c", "d", "e"].map(stop);

const board = {
  id: "board-1",
  ownerId: "ana",
  name: "My Places",
  role: "owner",
  createdAt: "2026-12-15T00:00:00Z",
  updatedAt: "2026-12-15T00:00:00Z",
};

const page = (signedIn: boolean) =>
  render(
    <SavedOnPage signedIn={signedIn}>
      {STOPS.map((s) => (
        <div key={s.id} data-testid={`card-${s.id}`}>
          <StopActions stop={s} today="2026-12-15" />
        </div>
      ))}
    </SavedOnPage>,
  );

const saveOn = (id: string) =>
  screen.getByTestId(`card-${id}`).querySelector('[data-testid="front-save"]')!;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  listBoards.mockResolvedValue([board]);
  listBoardItems.mockResolvedValue([
    { id: "i1", boardId: "board-1", experienceId: "b", addedAt: "" },
    { id: "i2", boardId: "board-1", experienceId: "d", addedAt: "" },
  ]);
  saveExperienceToBoard.mockImplementation(async (boardId, experienceId) => ({
    id: "new",
    boardId,
    experienceId,
    addedAt: "",
  }));
});

describe("SilverStar cards, signed in", () => {
  it("lists the boards once for five cards and marks what is already saved", async () => {
    page(true);
    await waitFor(() => expect(saveOn("b").textContent).toBe("✓ Saved"));
    expect(saveOn("d").textContent).toBe("✓ Saved");
    expect(saveOn("a").textContent).toBe("♡ Save");
    expect(listBoards).toHaveBeenCalledTimes(1);
    expect(listBoardItems).toHaveBeenCalledTimes(1);
  });

  it("saves to the same board without listing the boards again", async () => {
    page(true);
    await waitFor(() => expect(saveOn("b").textContent).toBe("✓ Saved"));
    fireEvent.click(saveOn("a"));
    await waitFor(() => expect(saveOn("a").textContent).toBe("✓ Saved"));
    expect(saveExperienceToBoard).toHaveBeenCalledWith("board-1", "a");
    expect(listBoards).toHaveBeenCalledTimes(1);
    expect(createBoard).not.toHaveBeenCalled();
  });
});

describe("SilverStar cards, signed out", () => {
  it("asks the boards nothing, on load or on Save, and offers the sign-in", async () => {
    page(false);
    fireEvent.click(saveOn("a"));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        "Sign in to keep this",
        expect.anything(),
      ),
    );
    expect(listBoards).not.toHaveBeenCalled();
    expect(saveExperienceToBoard).not.toHaveBeenCalled();
    expect(saveOn("a").textContent).toBe("♡ Save");
  });
});

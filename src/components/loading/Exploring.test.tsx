import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ExploringResults,
  SearchButton,
  SearchFailure,
  searchPacing,
  useSearchRun,
} from "./Exploring";

let work: (() => Promise<void>) | undefined;
const calls: string[] = [];

function Box({ waiting = false }: { waiting?: boolean }) {
  const search = useSearchRun({ waiting, timeoutMs: 5_000 });
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          search.begin("a quiet day by the lake", () => {
            calls.push("run");
            return work?.();
          });
        }}
      >
        <SearchButton
          data-testid="go"
          exploring={search.exploring}
          idle="Show me"
        />
      </form>
      {search.exploring && <ExploringResults request={search.request} />}
      {search.failure && !search.exploring && (
        <SearchFailure
          reason={search.failure}
          request={search.request}
          onRetry={search.retry}
        />
      )}
    </>
  );
}

describe("a search that says it is exploring", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    searchPacing.minVisibleMs = 450;
    calls.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
    searchPacing.minVisibleMs = 0;
  });

  it("changes the button, shows skeletons with the request, and takes no second press", async () => {
    let finish!: () => void;
    work = () => new Promise<void>((resolve) => (finish = resolve));
    render(<Box />);
    expect(screen.getByTestId("go")).toHaveTextContent("Show me");

    fireEvent.click(screen.getByTestId("go"));
    expect(screen.getByTestId("go")).toHaveTextContent("Exploring…");
    expect(screen.getByTestId("go")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getAllByTestId("exploring-card").length).toBeGreaterThan(1);
    expect(screen.getByTestId("exploring-request")).toHaveTextContent(
      "a quiet day by the lake",
    );
    expect(screen.queryByRole("progressbar")).toBeNull();

    fireEvent.click(screen.getByTestId("go"));
    expect(calls).toEqual(["run"]);

    await act(async () => {
      finish();
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByTestId("go")).toHaveTextContent("Show me");
    expect(screen.queryByTestId("exploring")).toBeNull();
  });

  it("stays up for a held navigation after the work itself has returned", async () => {
    work = () => Promise.resolve();
    const { rerender } = render(<Box waiting />);
    fireEvent.click(screen.getByTestId("go"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(screen.getByTestId("go")).toHaveTextContent("Exploring…");
    rerender(<Box waiting={false} />);
    expect(screen.getByTestId("go")).toHaveTextContent("Show me");
  });

  it("says so on a timeout, keeps the request, and can try again", async () => {
    work = () => new Promise<void>(() => {});
    render(<Box />);
    fireEvent.click(screen.getByTestId("go"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_100);
    });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("taking longer");
    expect(alert).toHaveTextContent("a quiet day by the lake");
    expect(screen.getByTestId("go")).toHaveTextContent("Show me");

    work = () => Promise.resolve();
    fireEvent.click(screen.getByTestId("search-retry"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(calls).toEqual(["run", "run"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so on an error", async () => {
    work = () => Promise.reject(new Error("no"));
    render(<Box />);
    fireEvent.click(screen.getByTestId("go"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(screen.getByRole("alert")).toHaveTextContent("did not work");
  });
});

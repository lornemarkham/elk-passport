import "server-only";
import { after } from "next/server";
// Internal to Next (16.4): the request's work store, where `unstable_cache`
// queues its Data Cache writes. A Next upgrade can move it; the tests of
// `sharedSlice` and the Christmas slice pin what it is used for.
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external";

const seconds = (since: number) =>
  `${((performance.now() - since) / 1000).toFixed(1)} s`;

/**
 * **Every Data Cache write this request has queued, settled** (M2039).
 * `unstable_cache` queues its write on the request's work store and returns
 * without awaiting it; Next awaits the queue at the shell and at the end of
 * `after()`, not in between. In an `after()` callback this is the same
 * store, so awaiting the whole queue here covers the writes neither
 * awaited. Outside a request there is no store and nothing to wait for.
 */
export async function writesQueued(): Promise<number> {
  const queued = Object.values(
    workAsyncStorage.getStore()?.pendingRevalidates ?? {},
  );
  await Promise.allSettled(queued);
  return queued.length;
}

/**
 * **Run `work` behind the answer, and hold the request open until it and
 * every cache write the request queued have landed** (M2039, shared with
 * Christmas in M2069). A page that streams behind `Suspense` or
 * `loading.tsx` queues its slice writes after the shell went out, where
 * nothing hands them to the platform's `waitUntil`: an instance frozen after
 * its answer loses them, and the next cold instance pays Atlas again. A
 * failure of `work` is said nowhere: it is somebody's ordinary cold read.
 */
export function behindWithWrites(work: () => unknown, label: string): void {
  try {
    after(async () => {
      try {
        await work();
      } catch {
        // Kept for the store, not for the answer.
      }
      const since = performance.now();
      const writes = await writesQueued();
      if (writes) {
        console.log(
          `[${label}] held ${writes} cache writes open behind the answer, ${seconds(since)}`,
        );
      }
    });
  } catch {
    // Outside a request (a script): nothing to keep.
  }
}

/** A read already under way: let it finish and its writes land behind the answer. */
export function keepWrites(read: Promise<unknown>, label: string): void {
  read.catch(() => undefined);
  behindWithWrites(() => read, label);
}

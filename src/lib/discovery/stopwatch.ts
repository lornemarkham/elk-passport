/**
 * **How long each of the body's waits took, in milliseconds** (M2020), as
 * one line: `corpus=4 scope=1 reader=310 weather=2 insiders=880 waits=881
 * shape=420 n=11435`. Each `wait` is measured from the body's start to that
 * promise settling, so the waits overlap and the largest is the one the page
 * stood on; each `mark` is time since the start. Nothing here changes what
 * is awaited or in what order.
 */
export function stopwatch(clock: () => number = () => performance.now()) {
  const start = clock();
  const parts: string[] = [];
  const since = () => Math.round(clock() - start);
  return {
    wait<T>(label: string, promise: Promise<T>): Promise<T> {
      return promise.finally(() => parts.push(`${label}=${since()}`));
    },
    mark(label: string) {
      parts.push(`${label}=${since()}`);
    },
    line(n: number) {
      return `${parts.join(" ")} n=${n}`;
    },
  };
}

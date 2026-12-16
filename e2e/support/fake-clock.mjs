// **A test server on a chosen day.** Preload this and the whole process starts
// "now" at $FAKE_NOW (an ISO instant) and runs on from there:
//
//   FAKE_NOW=2026-12-01T12:00:00-07:00 \
//   NODE_OPTIONS="--import $PWD/e2e/support/fake-clock.mjs" npx next start -p 3122
//
// For specs over a dated fixture on pages that read the real clock in many
// places (Christmas: the page, its corpus read, its itinerary), where one
// `*_TODAY` variable could not pin them all. Without it such a spec passes
// only while the fixture's dates are still ahead (silverstar-food-m1263 began
// failing in mid-December 2026, when its gingerbread nights had passed).
//
// A Proxy over Date, not a subclass: a subclass broke `Date.parse` (M1178).
// Never loaded by the app; with FAKE_NOW unset it does nothing.
const target = Date.parse(process.env.FAKE_NOW ?? "");
if (!Number.isNaN(target)) {
  const Real = Date;
  const offset = target - Real.now();
  const now = () => Real.now() + offset;
  globalThis.Date = new Proxy(Real, {
    construct: (t, a, nt) =>
      Reflect.construct(
        t,
        a.length ? a : [now()],
        nt === globalThis.Date ? t : nt,
      ),
    apply: () => new Real(now()).toString(),
    get: (t, p) => (p === "now" ? now : Reflect.get(t, p)),
  });
}

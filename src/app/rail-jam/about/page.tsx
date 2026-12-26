import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page, rjBase } from "@/components/railjam/kit";

export const metadata: Metadata = {
  title: "What the Rail Jam pilot is, and isn't yet",
  description:
    "For an event coordinator: what the Rail Jam pilot does today on one device, and what a shared event server would add.",
  robots: { index: false },
};

/**
 * **One page for the coordinator (M2283).** Honest about single-device
 * operation and what the shared tier (ADR 031, proposed) would add. Keep it
 * in step with `docs/product/snow/RAIL-JAM-PILOT.md` "Honest limits".
 */
export default function About() {
  return (
    <Page nav="hub">
      <div data-testid="rj-about" className="space-y-5">
        <div>
          <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
            For the event coordinator
          </p>
          <h1 className="text-3xl font-black tracking-tight">
            What this is, and what it isn&apos;t yet
          </h1>
        </div>
        <Card title="What it is">
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>
              Software to run a rail jam from a phone: registration with a
              waiver, check-in at the desk, heats and run order, judges scoring
              on a mobile sheet, a live leaderboard spectators open from a QR
              code, and official results you publish, print or download.
            </li>
            <li>
              A <strong>sample event</strong>, “SilverStar Rail Jam — demo”,
              with fictional riders, judges and placeholder sponsors. Its date
              is a placeholder. SilverStar has not agreed to host, sponsor or
              endorse it, and nothing here announces a real event.
            </li>
            <li>
              Organizer controls: edit or withdraw a rider, move a rider within
              or between heats, hold back anyone with an unsigned waiver or
              unpaid fee, a stated tie-break rule, and score corrections that
              never overwrite: a judge&apos;s correction is a new entry with a
              reason, and the organizer sees the whole history.
            </li>
            <li>
              Judging keeps working with no signal: scores wait on the phone and
              send exactly once when it reconnects. Pages you have opened once
              keep working offline.
            </li>
          </ul>
        </Card>
        <Card title="What it isn't yet" testId="rj-about-limits">
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>
              <strong>It runs on one device.</strong> Everything is stored in
              this browser. Tabs on the same phone or laptop stay in step, so a
              demo can run organizer, judge and leaderboard side by side — but a
              judge&apos;s own phone, or a spectator&apos;s, does not see the
              organizer&apos;s event.
            </li>
            <li>
              <strong>No accounts.</strong> There is no organizer sign-in, and a
              judge link is an address anyone could type, not a signed link.
            </li>
            <li>
              <strong>No money moves.</strong> The organizer collects entry fees
              their own way; the pilot records who has paid.
            </li>
            <li>
              <strong>No email or texts are sent.</strong> Reminders are drafted
              for the organizer to send from their own email.
            </li>
            <li>
              <strong>No video hosting.</strong> Highlights are placeholders or
              a link.
            </li>
            <li>
              Waiver and insurance wording, sponsors, prizes and the date are
              the resort&apos;s to provide. The sample waiver is not legal text.
            </li>
          </ul>
        </Card>
        <Card title="What a shared event server would add">
          <p className="text-sm">
            The scoring and sync code is already written to send through a
            server; today the “server” is this device. A shared tier would put
            one event on a server so that every judge&apos;s phone, the
            organizer&apos;s laptop and every spectator see the same event live,
            with organizer accounts, signed judge links, and a stated rule for
            how long riders&apos; details (especially minors&apos;) are kept.
            Those are decisions for Go Have a Day&apos;s owner and are not built
            yet.
          </p>
        </Card>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`${rjBase}/silverstar-demo/organize`}
            data-testid="rj-about-start"
            className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold text-white"
            style={{ background: "var(--rj-accent)" }}
          >
            Start the walk-through
          </Link>
          <Link
            href={rjBase}
            className="inline-flex min-h-11 items-center rounded-full border border-[#b9c4d3] bg-white px-5 text-sm font-bold"
          >
            Rail Jam home
          </Link>
        </div>
      </div>
    </Page>
  );
}

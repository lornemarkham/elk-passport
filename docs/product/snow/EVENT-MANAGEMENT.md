# Sesh Wars: complete event management (M2270)

**Brief:** grow the SilverStar Rail Jam pilot (M2269) into an event management
and promotion platform that cuts a mountain event coordinator's workload and
helps them fill the event. Keep the organizer in control. Fictional demo data
until a real pilot is approved. No live payments, nothing published without the
organizer's approval. Designed for other resorts.

Domain: `src/domain/railjam/manage.ts` (pure functions, one `Out` result,
same shape as `operations.ts`). Types: `Management`, `Waiver`, `Fee`,
`Volunteer`, `Payment`, `Guardian` in `types.ts`, all **optional**: a pilot-era
event has no `mgmt` and no gate applies to it. UI: `src/components/railjam/manage/`.

## Requirement map

| Brief                                    | Where                                                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reusable templates                       | pilot templates + `repeatEvent` (a past event is a template); "save as my template" remains                                                             |
| Public landing page                      | `/rail-jam/<id>/event`: divisions with places left, fee, refund words, schedule estimate, sponsors, register, spectate, calendar, QR                    |
| Online registration                      | `register()`: age, division rules, waiver, guardian, capacity, window                                                                                   |
| Participant management                   | Riders tab: waiver / paid / checked-in chips, filters, desk actions                                                                                     |
| Age and skill divisions                  | `Division.minAge/maxAge/skill`; the error names the division that fits                                                                                  |
| Capacity limits and waitlists            | per-division and whole-event caps; waitlist in order; the **organizer offers** a freed place (auto is a setting, default off)                           |
| Organizer-approved waivers               | `setWaiverText` → `approveWaiver`; template wording cannot be approved; editing clears approval; a signature names the version                          |
| Guardian consent for minors              | under `minorAge` (default 18) a guardian's name, contact and typed consent are required online; reminders go to the guardian                            |
| Entry fees and refunds                   | **records only**: `recordPayment`, `waiveFee`, `refundSuggestion` (from the stated policy), `refund` (never above what was paid)                        |
| Automated reminders                      | `reminderPlan`: nine reminders worked out from event state; **Passport sends nothing**, the organizer opens it in their mail or copies, then marks sent |
| Volunteers and judges                    | roles, shifts, needs vs confirmed coverage, confirmed judges seated on the panel                                                                        |
| Digital check-in                         | desk check-in gated on waiver and fee (organizer can let through, audited); self check-in with a 4-character code, day-of only                          |
| Heat scheduling                          | pilot heats and posted times, plus `planDay` estimate before heats exist                                                                                |
| Live scoring and results                 | pilot (unchanged)                                                                                                                                       |
| Sponsor management                       | pipeline stage, value, contact, deliverables and delivered; unconfirmed sponsors block listing                                                          |
| Post-event report                        | `eventReport` / `reportText`: funnel, divisions, money, sponsors, scoring, winners, feedback, "for next time"                                           |
| Participant feedback                     | `/rail-jam/<id>/feedback`, summary in the report                                                                                                        |
| Repeat, recurring, season                | `repeatEvent`, `recurringDates`, season table from the pilot                                                                                            |
| Organizer dashboard                      | `dashboard()`: registered, divisions filling, waivers, paid, checked in, and an ordered "what needs attention" list                                     |
| GHAD discovery, registration, spectators | `discoverable()` + EventsBand on SilverStar and the competitions hub; spectator "I'm coming" (counts people, no contact details)                        |

## Control and safety lines (code, not copy)

- **Nothing is public until the organizer approves it**: `approveListing` needs
  their name, the resort's permission reference, an approved waiver, and a
  refund policy and "how to pay" for a paid event. Since M2271 it also asks
  the same safety floor as an M2268 competition (one gate,
  `competitions/announce.ts`): a first-aid or ski-patrol contact (named in
  Setup → Safety, or a confirmed first-aid volunteer), feature inspection
  confirmed, insurance or the resort's sanction confirmed, and at least one
  judge. The demonstration can never be listed.
- **No payment is taken.** `Payment` is the organizer's ledger. The only
  processor decision (and PROTECTED payments handling) is the owner's.
- **Nothing is sent.** Reminders are prepared messages, Bcc'd via `mailto:`.
- **A withdrawal moves nobody** unless `autoPromote` is on.
- **Check-in is gated** but never stuck: the organizer can let someone through and it is written to the audit trail.
- Birth date, contact and guardian details are organizer-only and appear on no public page.
  The spectator page and season table read `publicEvent()`: a minor (under the
  guardian age, or in a division only for riders under it, such as Groms) is
  printed by first name only, without hometown (M2271, the M2268 rule).
- The post-event report counts **riders new to the series** (came to this
  event and to no earlier event of the same series on this device; matched by
  name, since events are separate records).

## Honest limits

1. **Still device-local.** Registrations, payments and waivers live in the
   organizer's browser (`localStorage`), as in M2269. A rider registering on
   their own phone does not reach the organizer's laptop. The shared tier
   (ADR 031: a server, accounts, signed links, retention for minors' data) is
   the owner's, and is **PROTECTED** (accounts, payments, personal data). Until
   then this is a rehearsal-grade demonstration, not an event you can run.
2. **Waiver wording is the resort's.** The shipped text is a labelled
   template and cannot be approved as is. Legal sufficiency of an online
   signature (typed name + timestamp + version) is for the resort's insurer.
3. **No email or SMS provider.** Reminders need one (and consent rules, CASL)
   before they can be automatic.
4. **No payment processor.** Fees are recorded by hand.
5. **GHAD discovery shows device-local events** until the shared tier exists;
   the demonstration appears labelled "Demonstration, not an announced event".
6. Recurrence creates **draft** events; nothing in a season is announced by creating it.

## Decisions (reversible)

- HYPOTHESIS: waitlist promotion is a one-tap offer by default (control over
  workload). Flip with `setPolicies({autoPromote: true})`.
- HYPOTHESIS: `minorAge` 18, adjustable 13 to 19 by the organizer (BC age of majority is 19).
- HYPOTHESIS: sponsors in the demo stay unconfirmed placeholders (existing test invariant).
- Open, not resolved here: doctrine §14 "elaborate social games" vs an organizer
  tool (named in the M2268 paragraph); payments and accounts (owner).

## Demonstration

`/rail-jam` → Reset: **before** shows registration at its busiest: Expert full
with three waitlisted, two waivers unsigned, one minor missing guardian consent,
unpaid riders, volunteer gaps, no first aid. **Finished** shows the report.

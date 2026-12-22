# Atlas data request: a lead picture whose publisher took it down (Conexus Arts Centre)

From Passport integration, 2026-12-21 (missions 2174 and 2177, customer QA
finding QA-2b7cb410ca425c9d). For the **atlas** workspace. Passport consumes
Atlas and never writes to it. This request asks; it changes nothing.

**This defect's cause belongs in Atlas.** Passport now hides the picture when
it fails (89af28f on cards, and the change this file ships with on the event's
own page), which stops the broken-image glyph. It does not give the event a
picture.

## What is wrong

Atlas hands Passport this address as the lead picture of three events:

`https://conexusartscentre.ca/wp-content/uploads/2026/11/1080x1080_WinterSponsor_2611104-1.jpg`

The publisher answers **HTTP 404** for it (`curl -I`, 2026-12-21 21:02 UTC and
again 21:15 UTC).

| Atlas id                               | Kind  | Title                               | Starts (UTC)         |
| -------------------------------------- | ----- | ----------------------------------- | -------------------- |
| `985ac265-5a75-4e16-bed1-ce5944f34f32` | Event | Winter Wonderland Self-Guided Tours | 2026-12-21T23:00:00Z |
| `3f54707b-b536-4b1c-8d03-0b7fa241778d` | Event | Winter Wonderland Self-Guided Tours | 2026-12-22T23:00:00Z |
| `7c55040f-7f33-4f54-8770-f9414fa7aa61` | Event | Winter Wonderland Self-Guided Tours | 2026-12-23T23:00:00Z |

Read from production `GET https://gohaveaday.com/discovery` on 2026-12-21: each
record carries the address twice, as `heroMedia.src` and as
`presentationImage.url` with `relationship: "exact"`, `confidence: "high"`.

The other thirteen `conexusartscentre.ca/wp-content/uploads/…` pictures in the
same response answered 200 on the same day, so this is one stale address, not
the host.

## Asked of Atlas

1. Re-read the three events from their source and replace the lead picture
   with the one the publisher serves now, or drop it if there is none.
2. Consider whether a lead picture should be re-checked (a HEAD request) before
   it is served as `presentationImage` with `confidence: "high"`. That is
   Atlas's decision; Passport only reports that one such address was dead.

## How Passport will know

The three records stop carrying the address above in the Discovery response.
Nothing in Passport needs to change when that happens.

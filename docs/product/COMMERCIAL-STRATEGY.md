# Go Have a Day — commercial strategy

**Status:** approved business direction (Lorne, 2026-12-07). **Not approved for
implementation.** Naming a direction here is not approval to build it
(CLAUDE.md; doctrine §13/§14 fencing applies in spirit). Nothing in the code
changes because of this file.

**Source:** Gold Bank, "GHAD Commercial Adventure Partnerships", filed
2026-12-07 with the brief below quoted verbatim. Priority: future
commercialization.

## The direction, as approved

> Go Have A Day will generate revenue by partnering with businesses that
> deliver real-world experiences.

Revenue streams:

- Sponsored listings and advertising.
- Recurring business partner subscriptions.
- Custom branded digital adventure experiences.
- Booking commissions and revenue sharing.
- Seasonal promotional campaigns.

Potential partners: adventure tour operators, pirate party companies, hotels,
restaurants, wineries, ski resorts, rental companies and local attractions.

## Division of labour

- **Atlas** supplies local intelligence.
- **Passport** delivers the digital experience.
- **Partners** deliver the real-world adventure.

This matches doctrine §17 ("Atlas understands; Passport inspires"). Partner and
commercial data is not Atlas's to own without an Atlas mission.

## Build approach

Build a **reusable custom adventure engine** rather than developing every
partner experience from scratch. Existing evidence to extend, not rebuild: the
shared adventures core (ADR 012), `compose.ts`, and the Experiences (Christmas,
Snow, Date Night, Hockey). Featured hosts are already "a list, ELK Lark the
first entry", labelled _Sponsored_ where paid (doctrine, Gold Bank
GB-2026-10-11-030).

## Rollout and validation

1. Start in **Vernon and the North Okanagan**.
2. Target **five paying pilot partners**.
3. **Validate pricing before expanding.**

## Non-negotiable constraint

Paid promotions must be **transparent** and must **not compromise the quality
of customer recommendations.** Consequences to hold when this is eventually
shaped:

- Paid placement is always labelled; it never silently changes organic ranking.
- A partner cannot buy a recommendation the product would not otherwise make
  for that traveller.
- Doctrine §Featured hosts and the rule against implying "partner, official or
  sponsored without the business's permission" (doctrine line ~1494) still
  apply.

## Not decided (do not resolve by implication)

Pricing, tiers, commission rates, contract terms, payment provider, partner
onboarding, privacy treatment of booking/referral data, how paid placement is
separated from ranking in code, and the doctrine edit that would make this
canonical. Each needs its own decision (and an ADR if architectural) before
implementation. Money, contracts and personal data go under NEEDS APPROVAL.

## Next step

None until Lorne starts a shaping mission. When a slice is chosen, update
`docs/PASSPORT-PRODUCT-DOCTRINE.md` in the same change.

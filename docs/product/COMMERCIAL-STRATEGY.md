# Go Have a Day — commercial strategy

**Status:** approved business direction (Lorne, 2026-12-07). **Not approved for
implementation.** Naming a direction here is not approval to build it
(CLAUDE.md; doctrine §13/§14 fencing applies in spirit). Nothing in the code
changes because of this file.

**Source:** Gold Bank GB-2026-12-07-001, "GHAD Commercial Adventure
Partnerships", filed 2026-12-07 with the brief below quoted verbatim. Priority:
future commercialization. The growth layer over it is GB-2026-12-07-002 (see
[Growth and revenue engine](#growth-and-revenue-engine-gb-2026-12-07-002)).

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

## Growth and revenue engine (GB-2026-12-07-002)

Approved by Lorne, 2026-12-07. This is the growth layer over
GB-2026-12-07-001 above: 001 says what is sold and to whom; 002 says how
traffic is built, converted and operated. It supersedes nothing in 001. The
Vernon / North Okanagan pilot, five paying partners, validate-pricing-first and
the transparent-promotion constraint all still stand. Wording is in the Gold
Bank entries; this section cites them rather than restating them.

- **Strategy, in order:** build sustainable consumer traffic; create genuinely
  valuable experiences; convert traffic into commercial partnerships; automate
  ongoing operations.
- **Build once, scale everywhere** (resorts, hockey teams, major sporting
  events, destinations, communities, seasonal celebrations) is the
  reusable-template principle of the Build approach above. It does **not**
  widen the pilot geography.
- **Revenue** is the same five streams as 001.
- **Agents** research markets, maintain Atlas intelligence, build reusable
  templates, improve organic search, monitor traffic and engagement, surface
  partnership opportunities, and keep data quality and production reliable.
  **Humans** hold strategic decisions, business relationships, product
  direction and quality oversight. An agent surfaces candidate partners; it
  never decides or approaches them.
- **Success metrics:** organic traffic, returning visitors, adventures created
  and shared, partner referrals, paying partners, recurring revenue, reduced
  manual operational workload. The measurable ones are tracked in
  [`growth-engine.md`](growth-engine.md) (Metrics); partner referrals, paying
  partners and recurring revenue have no instrumentation, by design, until a
  shaping mission.
- **Atlas side:** the Atlas-owned mapping is
  `docs/product/ghad-growth-revenue-engine.md` in the Atlas repository (commit
  527cb6c, unpushed at the time of writing).
- **Status:** a strategy record. Nothing is scheduled or queued, and it does
  not interrupt current development priorities. Pricing and the other items
  under "Not decided" stay undecided.

## Next step

None until Lorne starts a shaping mission. When a slice is chosen, update
`docs/PASSPORT-PRODUCT-DOCTRINE.md` in the same change.

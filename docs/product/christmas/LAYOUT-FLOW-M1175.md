# Christmas discovery — layout, flow and usability (M1175)

**Owner brief:** "Christmas Discovery — Layout, Flow and Usability Polish",
2026-11-28. Doctrine paragraph: _Christmas discovery is one row standard and
one filter state 2026-11-28_. Builds on [M1154](ONE-DISCOVERY-M1154.md) (the
page's order) and ADR 026 (answered once, filtered in the hand). No redesign:
the branding, featured showcases, moods, lights, event pages and saving are the
same components.

## What changed

| Brief                        | What the page does now                                                                                                                                                                                                                                                                                                                                                       | Code                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1. One event card            | `FindCard` is the standard: a 16:9 frame on every card (a plain panel when there is no picture), the description at two lines, and Save · Directions · View event on one line. Featured showcases and mood tiles are untouched.                                                                                                                                              | `FindCard.tsx`                                                 |
| 2. Horizontal discovery      | `DiscoveryRow`: three cards across the content width on a desktop, two on a tablet, one and the edge of the next on a phone; snap scrolling; quiet previous/next arrows when there is more; a lone card stays a third wide. Used by Happening today, Tomorrow, This weekend, the next two weeks, More Christmas around you, Seasonal favourites and A little further afield. | `DiscoveryRow.tsx`, `ComingUpRows.tsx`, `Finder.tsx` (`Shelf`) |
| 2. View all                  | Today/Tomorrow/This weekend/next two weeks → that day in Explore as the complete grid. More Christmas around you, Seasonal favourites, A little further afield → open in place as the grid; More Christmas around you then grows 12 at a time.                                                                                                                               | `viewAllHref` (`_parts/discovery.tsx`), `Finder.tsx`           |
| 3. Controls at the top       | Where · When · How far, then the categories (with counts), then Ages, free, time — all in the page's header.                                                                                                                                                                                                                                                                 | `FilterBar` → `Categories.tsx`, `MoreFilters tone="night"`     |
| 3. One discovery state       | The categories are `?theme=` in the page's address, changed in place (`useThemes`). Happening today, Coming up, Explore, Seasonal favourites and Further afield all read it. Where/when/how far/ages/free were already the address and answered by the server once.                                                                                                          | `discoveryState.ts`, `comingUp(data, today, themes)`           |
| 3. Said while scrolling      | Once a category is chosen, a slim bar under the Christmas bar says which, that featured events are always shown, and offers Show everything.                                                                                                                                                                                                                                 | `ActiveFilters.tsx`                                            |
| 3. Moods                     | A mood tile sets the same categories in place and brings the visitor to the filters (no reload). Without JavaScript it is still a link.                                                                                                                                                                                                                                      | `ThemeLinks` (`ActiveFilters.tsx`)                             |
| 3. No repeats                | Explore leaves out what Today and Coming up show **for the same categories**, and no longer has its own "this weekend" shelf when Coming up is on the page.                                                                                                                                                                                                                  | `Finder withComingUp`                                          |
| 4. Save, explore, save       | Unchanged one Save (`toggleKeep`: Saved board + this device's list). New: the count on **My Christmas** in the bar (with a screen-reader label), the tray's count links to My Christmas List, and a card streamed in after a reload shows its saved state without a hydration mismatch.                                                                                      | `ChristmasNav.tsx`, `Picks.tsx` (`useKept`, `PickTray`)        |
| 5. Unknown times             | A listing stamped 12:00 a.m. – 11:59 p.m. (or midnight with no end), and a date-only listing, reads "Thu, Dec 10 · Time not listed".                                                                                                                                                                                                                                         | `clockIsPlaceholder`, `clocklessLine` (`when.ts`)              |
| 5. "On now" before it starts | A listing with a stated start later today reads **Later today** until it starts.                                                                                                                                                                                                                                                                                             | `phaseAt` (`when.ts`)                                          |
| 5. Combined date ranges      | Where Atlas says a multi-day span was inferred ("N days, no fact says otherwise", 3+ days) the card adds: "Listed as one run of dates. It may not be on every day, or here on every day — check the organiser's dates for this venue." Passport cannot know the local date, so it does not choose one.                                                                       | `span` (`when.ts`), `FindCard`                                 |
| 5. Seasonal words/pictures   | A description that speaks only of summer (mountain biking, hiking, golf…) is left off a Christmas card; a picture whose own address says spring/summer/hiking is not shown. Nothing is written in their place.                                                                                                                                                               | `inseason.ts`, `pictures.ts`, `findsIn`                        |

## Built for intelligent discovery later

Every discovery action the conventional interface takes is a plain function
over structured state, so a spoken or typed request can call the same ones:

- **Search / filter**: the `Ask` (`readAsk`/`writeAsk`/`discoverHref`) is the
  whole server question; `useThemes().setThemes(ids)` changes categories in
  place. "Just markets and lights" → `setThemes(["markets","lights"])`.
- **Answer**: `finderData` (server, once) → `viewOf` / `comingUp(data, today,
themes)` / `hostFor` (pure, in the hand).
- **Save / remove**: `usePicks().toggleKeep(id, name)`.
- **Route**: `directionsOf(experience)`.
- **Plan**: the tray's `/christmas/plan?with=…` (`PicksProvider planHref`).

Nothing in this mission adds a conversational interface (brief §6: preparation
only).

## Decisions taken here (HYPOTHESIS, reversible)

- **Coming up is three across, not four.** The brief's standard supersedes
  M1170's "four across on a desktop". Reverse: `lg:[&>*]:w-…/3` in
  `DiscoveryRow`.
- **View all for dated rows navigates; for Explore's shelves it opens in
  place.** Dated rows need the server to answer those days; Explore's shelves
  are already in the hand.
- **A row says "View all" only past six cards.** Below that, the row is the
  whole list.
- **Rows hold 12 cards** (`COMING_ROW`, `ROW` in `Finder`). The rest is View
  all.
- **The mood tap brings the visitor to the filters** (top of the page), not to
  Explore, so the filtered Today and Coming up are seen first. Reverse: the
  `filters` id in `ThemeLinks`.
- **Featured events are not filtered.** They are the host's choice and say so
  in the filter bar.

## Passport issues left

- `christmas.spec.ts` :23 and :352 and `christmas-journeys.spec.ts` :51 fail
  on the base (d70f83c) as on this branch — fixture/date drift, not this work.
- The generic shell bar (Discover / My Stuff / Build a Day) still sits above
  Christmas's own (`proposals/shell-nav.patch`).
- "Clear picks" on the tray empties the list in one tap with no undo.
- The nav bar is `max-w-6xl`; the page is `max-w-7xl`.

## Atlas data-quality findings (for an Atlas mission)

Seen in the 2026-11-25 corpus and on production on 2026-11-28. Passport hides
or qualifies these on Christmas cards; the record itself is Atlas's to fix.

| Record                                                                    | What is wrong                                                                                                                                                                                        | What Passport does now                                                    |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Centennial Outdoor Rink (Place 575e8e59…)                                 | `presentationImage` is `hb-spring-kal-park_1920x928.jpg` (a spring park banner), marked `relationship: exact, confidence: high`.                                                                     | Picture not shown; plain frame.                                           |
| SilverStar Mountain Resort (Organization)                                 | Description is the bike park ("Provides mountain biking with trails…"); no winter description.                                                                                                       | Description left off Christmas cards.                                     |
| Songs of Christmas, Andrew Allen – All Hearts Come Home, Snowed In Comedy | Start 07:00Z, end 06:59:59Z next day with `timePrecision: "minute"`: a whole day stamped as times; the real start time is missing.                                                                   | "Time not listed".                                                        |
| The Nutcracker – Mission Dance Centre & Company                           | One event 2026-12-13 13:00 → 2026-12-22 18:00 at the Vernon venue; the organiser's poster says Dec 13 Vernon, Dec 17–19 Kelowna, Dec 21–22 Penticton. Should be three occurrences with their venues. | "Listed as one run of dates… check the organiser's dates for this venue." |
| A 1940s Radio Christmas Carol (Powerhouse Theatre)                        | Nov 19 – Nov 29 as one "occurrence" ("10 days, no fact says otherwise"); performances are particular evenings.                                                                                       | Same span note.                                                           |
| Coldstream Community Christmas Light-Up and others                        | Labelled licensed stand-ins (e.g. "Illustrative photo · US Capitol…") — honest per the 2026-11-28 owner decision, but not this event.                                                                | Shown with their label (owner decision).                                  |
| Tube Town at SilverStar                                                   | `presentationImage` is a resort webcam still (`webcam.jpg?1667407806247`, 2022).                                                                                                                     | Shown with Atlas's "representative" label.                                |

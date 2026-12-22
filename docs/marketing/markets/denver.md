# Denver launch kit

Snapshot 2026-12-21: Atlas holds **384 Denver events** (275 single-day and upcoming, plus 65 multi-day runs; 321 with
the event's own picture) across **127 venues**, dated through 2027-03-26. It
holds **no** Denver places, restaurants or trails. Live page:
`https://gohaveaday.com/markets/denver`.

## Launch announcement (draft)

> **Go Have a Day is now in Denver.**
> We're new here, so here's exactly what we do: we tell you what's on, today,
> this weekend and over the next month, from Ball Arena to the Paramount to
> a comedy night in a basement. Dates come from the venues' and the city's own
> listings; check the venue for the time.
> What we don't do yet: pick your restaurant or plan your whole day. We don't
> know Denver's places well enough, and we won't pretend. If we're missing
> something good, tell us; a person reads every suggestion.
> gohaveaday.com/markets/denver

## Social posts (refresh the events from the page on posting day)

1. **Launch.** "Denver, we're new here. Go Have a Day starts with the one thing
   we can do properly: what's actually on. Today, this weekend, the next 30
   days. gohaveaday.com/markets/denver"
2. **This weekend (as of 2026-12-21; Sat Dec 26 / Sun Dec 27: 12 listed).**
   "This weekend in Denver: Dillon Francis at The Church, comedy at Denver
   Comedy Lounge, a Very Motown Christmas at Dazzle, Denver Nuggets vs. Indiana
   Pacers at Ball Arena (Sunday). More: gohaveaday.com/markets/denver"
3. **Honest about the gap.** "We know Denver's calendar, not yet its
   restaurants. So that's all we'll show you. Missing a place we should know?
   Tell us."
4. **Holiday week.** "Still holiday in Denver: Holiday Lights, Bites & Drinks
   Tour at Denver Union Station (to Dec 30), McGregor Skate at McGregor Square
   (to Jan 3), Elitch Holidays (to Jan 3)."
5. **New Year's Eve.** "New Year's Eve in Denver, as listed: Carousel at Meow Wolf
   Denver, A Night in Vienna at Boettcher Concert Hall, the Clocktower Cabaret's
   burlesque bash. Check each venue for tickets and times."
6. **Venue thank-you** (use only after a venue agrees): "Thanks to <venue> for
   the great calendar — here's what's on there."

## Destination article (draft, ~400 words, dated)

**Title:** What's on in Denver this holiday week

The week after Christmas, Denver's calendar is dense. The Denver Broncos play
Buffalo at Empower Field at Mile High on Christmas Day. On Saturday the 26th
there is comedy across Denver Comedy Lounge's early and late shows and an
evening with Dillon Francis at The Church; on Sunday the Denver Nuggets host
the Indiana Pacers at Ball Arena, and Dazzle has a Motown Christmas session.
Through January 3 you can skate at McGregor Square or visit Elitch Holidays,
and until the 30th there is a lights, bites and drinks tour from Union Station.
For New Year's Eve, listings include Meow Wolf Denver and Boettcher Concert Hall.

_Facts: every item above is an Atlas event as of 2026-12-21; none has an hour
stated here because Atlas states dates only. Add the Wikipedia-sourced line
"Denver is the capital of Colorado and its biggest city, about 715,000 people
(2020 census)" if a scene-setter is wanted._ Refresh before publishing.

## Tourism partnership opportunities

Atlas already reads **Visit Denver**'s structured event listings (Atlas mission
1237), so the first conversation is a thank-you and a data-quality one, not a cold
pitch.

| Opportunity                                                           | The ask                                                                    | What we offer                                             |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------- |
| Visit Denver                                                          | Permission to show listing pictures; a feed with venue addresses and hours | Free, attributed, shareable "what's on" pages             |
| Venue groups (Ball Arena, Paramount, Mission Ballroom, Newman Center) | Hours and ticket links; confirmation of the picture rights                 | An event page per show that links the venue's own tickets |
| Denver Performing Arts Complex                                        | Same                                                                       | Same                                                      |
| Neighbourhood associations                                            | Their own event calendars                                                  | A page that sends people to a street, not a database      |

Not claimed: any existing relationship with any of them.

## Local business prospect list (from Atlas's event data)

Top venues by upcoming events Atlas holds, with the number carrying the event's
own picture. These are venues Atlas read from public listings. Contact only via
each venue's own public channels. Full list (127): run
`node scripts/markets/prospects.mjs corpus.json Denver`.

| Venue                                                        | Upcoming events in Atlas | With own picture | Next date  |
| ------------------------------------------------------------ | -----------------------: | ---------------: | ---------- |
| Ball Arena                                                   |                       49 |               31 | 2026-12-27 |
| Newman Center for the Performing Arts                        |                       33 |               31 | 2027-01-13 |
| Paramount Theatre                                            |                       28 |               28 | 2026-12-28 |
| AEG Presents - The Mission Ballroom                          |                       18 |               18 | 2026-12-31 |
| National Western Complex                                     |                       16 |               15 | 2026-12-21 |
| Trinity United Methodist Church                              |                       11 |               11 | 2026-12-21 |
| Comedy Works Downtown in Larimer Square                      |                        8 |                8 | 2026-12-21 |
| Swallow Hill Music                                           |                        7 |                7 | 2027-01-16 |
| Dazzle                                                       |                        6 |                6 | 2026-12-21 |
| Denver Museum of Nature & Science                            |                        6 |                3 | 2026-12-21 |
| Historic Denver Coliseum                                     |                        6 |                5 | 2027-01-09 |
| Kirk of Highland                                             |                        6 |                5 | 2027-01-08 |
| Magness Arena                                                |                        6 |                0 | 2027-01-16 |
| The Ogden Theatre                                            |                        6 |                6 | 2027-01-07 |
| The Gallery and Bar                                          |                        5 |                5 | 2026-12-21 |
| The Ritz-Carlton                                             |                        5 |                5 | 2026-12-27 |
| Bellco Theatre                                               |                        4 |                4 | 2027-01-29 |
| Boettcher Concert Hall in the Denver Performing Arts Complex |                        4 |                1 | 2026-12-22 |
| Buell Theatre in the Denver Performing Arts Complex          |                        4 |                4 | 2027-01-05 |
| Denver Comedy Lounge                                         |                        4 |                4 | 2026-12-23 |
| Lakewood Cultural Center                                     |                        4 |                2 | 2026-12-21 |
| ReelWorks and Tracks Denver                                  |                        4 |                4 | 2027-01-23 |
| The Bluebird Theater                                         |                        4 |                4 | 2027-01-23 |
| The Clocktower Cabaret                                       |                        4 |                1 | 2026-12-21 |
| Cervantes Masterpiece Ballroom                               |                        3 |                2 | 2027-01-15 |

**Not on this list, and why:** restaurants, bars and cafés (Atlas holds none in
Denver, so there is nothing to feature them _in_). The honest first outreach to a
restaurant is "tell us you exist"; it can wait for Atlas places.

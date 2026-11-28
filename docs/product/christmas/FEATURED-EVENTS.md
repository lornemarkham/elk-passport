# Featured events — Christmas in Vernon (M1152)

`src/domain/christmas/featured.ts` is a short, hand-checked list of events
that must be visible on the day, decided purely by the clock (Pacific).
Ended events leave Tonight on their own. Atlas remains the home of events:
the ordinary feed drops its own copy of a featured event (`matchesFeatured`)
so nobody sees a card twice. Delete an entry once Atlas carries it properly.

Checked 2026-11-27 against: Downtown Vernon Association / Summerland Review
(Frostival, Nov 27, 4–8 PM, 30th Ave 29th–34th St, free); Vernon Morning Star
(NOHS Light-Up, Nov 27, 4:30–6 PM, Hospice House, free); emmanuelvernon.ca and
the church's 2026 poster (Bethlehem Star, Dec 4–6); SilverStar Stays listing
(Light Up, Sat Dec 5; times from the owner's brief); City of Vernon listing
(NONA Lights for Kids, Dec 1–31; map at johnchristmaseveryday.com).

Decision (owner, 2026-11-28): the John Christmas Light Tour / NONA Lights
entry is retired from the homepage. `NONA_LIGHTS` stays in `featured.ts` with
its source, but is no longer in `FEATURED`, so it is not shown as a showcase.
The Atlas event it describes is untouched. A direct community partnership with
the organiser may follow later. The independent Lights Map and community
contributions are unaffected.

Open: Bethlehem Star hours differ between the poster (Fri 5:30–7:30, Sat 2–7,
Sun 3–7) and the church calendar (5:30–7 PM); the poster is used and the
difference is said on the page. SilverStar's 2026 times and cost, and the
NONA light-tour hours, were not on an official 2026 page. Pictures are
hot-linked from Tourism Vernon (Frostival) and the church (poster), credited.

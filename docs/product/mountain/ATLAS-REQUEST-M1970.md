<!-- Sent to Atlas as Lodge mission 1972 on 2026-12-16 (lodge-enqueue --workspace atlas). -->

ATLAS REQUEST FROM PASSPORT M1970 (follows M1965 §6): SILVERSTAR "MAKE IT A DAY"

From Passport (Go Have A Day), mission 1970, 2026-12-16. Passport consumes Atlas and
never writes to it; this asks Atlas to fill specific, measured gaps. Owner brief: a
couple visiting SilverStar this Saturday must be able to decide where to stay, find an
early coffee, see which lifts and runs are open, find a late lunch, meet friends at
Long John's and find a legal Christmas tree. Passport now has a page for each of those
decisions (/snow/silverstar, date-driven) and shows exactly where Atlas is silent.
Evidence: production Discovery corpus read 2026-12-15 (11,187 records), 135 SilverStar
village stops (circle 3.5 km of 50.359, -119.061), and `mountain/1` fixtures.

Do the work you can; report what you cannot acquire and why. Do not invent. Every
fact needs its source and read date, as Atlas already does.

1. INDIVIDUAL LIFTS AND RUNS (mountain/1, additive) — highest value.
   Today `GET /mountains/silverstar` -> `live.counts` carries `lifts {open,of}`,
   `trails {open,of}` and `byArea[]` only. Passport now shows byArea. Please add, from
   the resort's own lift/trail status page (the same source as the counts):
   `live.counts.lifts.items[]` = `{ name, status: "open"|"closed"|"hold"|"scheduled", area? }`
   and `live.counts.trails.items[]` = `{ name, status (same set), difficulty:
"green"|"blue"|"black"|"double-black", grooming? (the resort's own word), area? }`.
   A run with no reading is omitted or status unknown, never closed (your rule 2).
   Same live head (readAt/state). Passport already reads exactly these field names
   (src/domain/snow/mountainRead.ts `LiveItem`) and will list open lifts and runs the
   moment they appear; nothing else is needed on our side. Same for `big-white`
   (/mountains/big-white is still not served on production).

2. PHOTOGRAPHS OF THE THING ITSELF (own, exact-basis pictures only; no stand-ins).
   SilverStar records with no picture: Francuccino's Gelato and Frank's Fries; Lord
   Aberdeen Hotel; Out of Bounds Bistro; Pizza Gratta; The Goody Box; Brewer's Pond
   Base; Bugaboos Bakery Café; Elevate Spa; Firelight Lodge; La Stella; SilverStar
   Ticket Office; The Red Antler; Vance Creek Hotel; Brewer's Pond; Des Schumann
   Summit Express Gondola; Snowbird Lodge; Village Campground; Tube Town Café & Bar;
   Ravenwood Cabin; Shuswap Lookout; Silver Star Resort; Mountain View Cabin; Vernon
   Lookout; Captíkʷɬ Cabin; Paradise Camp; Paradise Lodge; Sovereign Lake; Sovereign
   Lake Nordic Centre. Also: 84 SilverStar events carry ONE Wikimedia Commons photo of
   Main Street (Silver_star_village_(420837006).jpg); give each event its own picture
   from its organiser or leave it empty. And the record "Silver Star Mountain Resort"
   serves a picture credited "inlandnwroutes.com ... Not verified to show Silver Star
   Mountain Resort" that fails to load; verify or drop it.

3. STRUCTURED, CURRENT HOURS for the village food and drink venues: Francuccino's,
   Long Johns Pub, Out of Bounds Bistro, Pizza Gratta, Black Pine Social, Bugaboos
   Bakery Café, Bulldog Grand Cafe, La Stella, The Red Antler, Tube Town Café & Bar,
   Paradise Camp, Paradise Lodge (none carries parsed hours in the corpus today), as
   weekday schedule statements with source and read date. Passport quotes the
   weekday that matches the visitor's date and says "No hours in Atlas" otherwise.
   Name check: the pub is "Long John's Pub" on the resort's site; Atlas has "Long Johns
   Pub". Please add the alias so a search for Long John's finds it.

4. CHRISTMAS TREE CUTTING (no record exists near SilverStar or Vernon; the corpus has
   only tree-chipping and tree-lot events elsewhere). Please acquire, with sources:
   the BC Free Use Permit for a Christmas tree (Natural Resource District: Okanagan
   Shuswap; https://www2.gov.bc.ca/gov/content/industry/natural-resource-use/natural-resource-permits/christmas-tree-permits),
   the areas where cutting is allowed (rights-of-way, district maps), tree limits and
   eligibility as currently published, and the Vernon-area tree farms and lots that
   sell cut-your-own. Provincial parks (Silver Star Provincial Park) should be recorded
   as what they are; do not state cutting is allowed anywhere the source does not say.
   Passport shows the official permit link and "Atlas doesn't hold where cutting is
   allowed" until these exist.

5. BOOKING PAGES ON STAYS. Places to stay (Bulldog Hotel, Lord Aberdeen, Firelight
   Lodge, Vance Creek, Snowbird Lodge, Village Campground) carry their official
   website only on the detail record. Please include the operator's website and, where
   it exists, its booking URL on the `candidates` feed so a card can link out without a
   second read. No rates, no availability: those stay the operator's. Also: "Silver Star
   Resort" (a Vernon bike-park resort, 1.4 km from the village) is filed as a place to
   stay in the village; recheck its subtype and place.

6. STILL OPEN FROM M1965 §6 (unchanged): the five missing SilverStar restaurants (The
   Den, d'argento, Town Hall, Bear Bites, La Plata); lessons, ski school and
   programmes as records; pond hockey; fat biking; live music; Big White's four expired
   events and the duplicate "Big White Ski Resort"; `/mountains/silverstar/village`
   timing.

Acceptance: re-read the live page /snow/silverstar after Atlas serves each item; the
page needs no Passport change for 1, 2, 3 and 5. Report which of the six you did and
which you could not, with the source for each gap.

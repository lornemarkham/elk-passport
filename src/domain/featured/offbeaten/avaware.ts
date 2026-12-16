import type { Course, FeaturedExperience, MediaManifest } from "./model";
import manifest from "./avaware.media.json";

const SITE = "https://www.avaware.ca/";
const CAL = "https://www.avaware.ca/event-list";
const CONTACT = "https://www.avaware.ca/contact";
const CHECKED = "2026-12-15";

const c = (
  id: string,
  title: string,
  kind: Course["kind"],
  start: string,
  where: string,
  bookable = true,
): Course => ({ id, title, kind, start, where, bookable });

/**
 * Avaware, read from avaware.ca on 2026-12-15. The calendar prints "Sat, Dec
 * 19" with no year; December is read as 2026 and January–March as 2027,
 * because the calendar runs forward from the day it was read.
 */
export const AVAWARE: FeaturedExperience = {
  slug: "avaware",
  name: "Avaware",
  tagline: "Avalanche training and backcountry guiding, from the BC Interior.",
  website: SITE,
  person: {
    name: "Bradley Atkins",
    role: "Owner · instructor · guide",
    bio: {
      value:
        "Brad founded Avaware in 2011 after making BC's Interior home and building his life around the mountains. Today, Avaware provides practical avalanche training and CMBGA-certified backcountry guiding for people who want to get out there — and make better decisions when they do.",
      source: SITE,
      checked: CHECKED,
    },
  },
  contact: {
    email: { value: "brad@avaware.ca", source: CONTACT, checked: CHECKED },
    phone: { value: "250-540-6496", source: CONTACT, checked: CHECKED },
  },
  place: "Vernon and SilverStar, BC Interior",
  at: { latitude: 50.3589, longitude: -119.0642 },
  offers: [
    {
      label: "AST 1 · Ski / board",
      price: { value: "$325.00 / person", source: SITE, checked: CHECKED },
      line: "2-day Avalanche Skills Training for skiers, snowboarders and backcountry travellers.",
      href: CAL,
    },
    {
      label: "AST 1 · Sled",
      price: { value: "$375.00 / person", source: SITE, checked: CHECKED },
      line: "2-day Avalanche Skills Training for snowmobilers and motorized backcountry users.",
      href: CAL,
    },
    {
      label: "Sled guiding",
      price: {
        value: "$495 / day (first two riders, $50 each additional)",
        source: SITE,
        checked: CHECKED,
      },
      line: "Guided with a CMBGA Level 3 guide: local knowledge, a day built around your group.",
      href: CONTACT,
    },
  ],
  learn: [
    "Avalanche conditions",
    "Terrain assessment",
    "Trip planning",
    "Companion rescue",
    "Snow and weather",
    "Decision making",
  ],
  steps: {
    value: [
      "Choose Ski/Board or Sled AST 1.",
      "Pick a weekend from Avaware's calendar.",
      "Complete Avaware's liability waiver — every participant, before registration is finalized.",
      "Pay to secure your spot, by credit card or e-transfer (Avaware's page says $367.50).",
    ],
    source: SITE,
    checked: CHECKED,
  },
  unpublished: [
    "Avaware's pages do not list a kit or equipment list. Ask Brad before the course: brad@avaware.ca or 250-540-6496.",
    "No age or fitness prerequisite is stated for AST 1. For newer sledders Avaware suggests its 2-Day Intro to Sledding workshop first.",
    "The page lists $325 / $375 per person but its booking steps say $367.50 — confirm the total you will pay with Avaware.",
  ],
  courses: {
    value: [
      c(
        "2026-12-05-ski",
        "AST 1 Backcountry 2-Day (Ski/Snowboard)",
        "ski-board",
        "2026-12-05",
        "Vernon",
        false,
      ),
      c(
        "2026-12-12-ss",
        "AST 1 SilverStar 2-Day (Ski/Snowboard)",
        "ski-board",
        "2026-12-12",
        "SilverStar, Vernon",
        false,
      ),
      c(
        "2026-12-19-sled",
        "AST 1 2-Day (Sled)",
        "sled",
        "2026-12-19",
        "Vernon",
      ),
      c(
        "2027-01-03-rescue",
        "Companion Rescue Skills (1 Day)",
        "skills",
        "2027-01-03",
        "Vernon",
      ),
      c(
        "2027-01-23-sled",
        "AST 1 2-Day (Sled)",
        "sled",
        "2027-01-23",
        "Salmon Arm",
      ),
      c(
        "2027-02-13-ski",
        "AST 1 Backcountry 2-Day (Ski/Snowboard)",
        "ski-board",
        "2027-02-13",
        "Vernon",
      ),
      c(
        "2027-02-20-sled",
        "AST 1 2-Day (Sled)",
        "sled",
        "2027-02-20",
        "Vernon",
      ),
      c(
        "2027-02-27-ski",
        "AST 1 Backcountry 2-Day (Ski/Snowboard)",
        "ski-board",
        "2027-02-27",
        "Vernon",
      ),
      c(
        "2027-03-13-sled",
        "AST 1 2-Day (Sled)",
        "sled",
        "2027-03-13",
        "Vernon",
      ),
    ],
    source: CAL,
    checked: CHECKED,
  },
  yearNote:
    "Avaware's calendar prints no year; December dates are read as 2026 and January–March as 2027.",
  bookingLinks: [
    { label: "Course calendar & tickets", url: CAL },
    { label: "Liability waiver (required)", url: SITE },
    { label: "Request a guided day or industry training", url: CONTACT },
    { label: "Avaware.ca", url: SITE },
  ],
  in: ["go-have-a-day", "snow", "silverstar"],
  manifest: manifest as MediaManifest,
};

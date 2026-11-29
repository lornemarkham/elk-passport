import { describe, expect, it } from "vitest";
import { distinctWhere, tidyWhere, unshout } from "./tidy";

describe("tidyWhere", () => {
  it("keeps the organiser's address and drops the geocoder's notes", () => {
    expect(
      tidyWhere(
        "2901 35th Avenue, Vernon, BC → 2901 35 Ave, Vernon, BC (bc-address-geocoder: CIVIC_NUMBER, score 100, parcelPoint; from stated-location) · Vernon · Under 1 km away",
      ),
    ).toBe("2901 35th Avenue, Vernon · Vernon · Under 1 km away");
  });
  it("leaves a plain venue alone", () => {
    expect(
      tidyWhere("Okanagan Regional Library - Kelowna Branch · Kelowna"),
    ).toBe("Okanagan Regional Library - Kelowna Branch · Kelowna");
  });
  it("drops a bare provenance bracket with no arrow", () => {
    expect(tidyWhere("12 Main St (bc-address-geocoder: score 90)")).toBe(
      "12 Main St",
    );
  });
});

describe("distinctWhere", () => {
  it("says a town once", () => {
    expect(distinctWhere("Okanagan Park · Vernon · 2901 35 Ave, Vernon")).toBe(
      "Okanagan Park · 2901 35 Ave, Vernon",
    );
    expect(distinctWhere("SilverStar Village · Vernon")).toBe(
      "SilverStar Village · Vernon",
    );
    expect(distinctWhere("Vernon · Vernon")).toBe("Vernon");
    expect(distinctWhere("")).toBe("");
  });
});

describe("unshout (M1225)", () => {
  it("sets a locality written in capitals in title case", () => {
    expect(tidyWhere("SPALLUMCHEEN")).toBe("Spallumcheen");
    expect(unshout("9380 HWY 97 SPALLUMCHEEN")).toBe(
      "9380 Hwy 97 Spallumcheen",
    );
    expect(tidyWhere("O'KEEFE RANCH · SPALLUMCHEEN, BC")).toBe(
      "O'Keefe Ranch · Spallumcheen",
    );
  });
  it("leaves mixed case and short capitals alone", () => {
    expect(unshout("Powerhouse Theatre")).toBe("Powerhouse Theatre");
    expect(unshout("OGC")).toBe("OGC");
    expect(unshout("YMCA of the Okanagan")).toBe("YMCA of the Okanagan");
  });
});

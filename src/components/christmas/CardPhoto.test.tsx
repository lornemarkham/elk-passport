// @vitest-environment jsdom
import { render, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { CardPhoto } from "./CardPhoto";

afterEach(cleanup);

const event = (id: string, relationship: string): Experience =>
  ({
    id,
    kind: "Event",
    title: id,
    presentationImage: {
      url: "https://example.org/village.jpg",
      relationship,
      depictsEntity: true,
      confidence: "high",
      attribution: "The village.",
    },
  }) as unknown as Experience;

const page = (relationship: string) =>
  render(
    <>
      {["a", "b", "c"].map((id) => (
        <article key={id} data-find={id}>
          <CardPhoto experience={event(id, relationship)} />
        </article>
      ))}
    </>,
  );

describe("QA-ee557e4c: one stand-in picture is not repeated across listings", () => {
  it("shows a labelled stand-in on the first card only", () => {
    page("representative");
    expect(document.querySelectorAll("img")).toHaveLength(1);
    expect(
      document.querySelector("[data-find=a] img[data-stand-in]"),
    ).not.toBeNull();
  });

  it("lets a picture of the thing itself repeat", () => {
    page("exact");
    expect(document.querySelectorAll("img")).toHaveLength(3);
  });
});

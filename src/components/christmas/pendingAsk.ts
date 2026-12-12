/**
 * The address a Discover control has asked for and the page has not yet
 * shown. `DiscoverControls` sets it while a When / How far answer loads; the
 * More filters form reads it, because it is rendered from the *old* answer
 * and would otherwise submit the old When and drop the one just chosen — or
 * be overtaken by it (QA-e17a9bf39e8ebb2e: weekend, then Apply with ages and
 * free, ended at `?when=weekend` and showed priced events as "free").
 */
let asked: string | null = null;

export function setPendingAsk(query: string | null): void {
  asked = query;
}

export function pendingAsk(): string | null {
  return asked;
}

/** The answers the control owns; the form carries them forward. */
export const CARRIED = ["at", "km", "when", "from", "to"] as const;

/**
 * Make `form` submit the pending address's carried answers instead of the
 * ones it was rendered with. Returns a function that puts the form back.
 */
export function carryPending(form: HTMLFormElement): () => void {
  const query = pendingAsk();
  if (query === null) return () => {};
  const pending = new URLSearchParams(query);
  const stale = Array.from(
    form.querySelectorAll<HTMLInputElement>("input[data-carry]"),
  );
  for (const input of stale) input.disabled = true;
  const added: HTMLInputElement[] = [];
  for (const key of CARRIED) {
    for (const value of pending.getAll(key)) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = key;
      input.value = value;
      form.appendChild(input);
      added.push(input);
    }
  }
  return () => {
    for (const input of added) input.remove();
    for (const input of stale) input.disabled = false;
  };
}

/**
 * The address a More filters Apply has asked for. Apply is a form navigation,
 * so the browser's address does not move until the page commits; a When or
 * How far choice made in that gap would build on the old address and drop
 * the ages, budget and hours just applied. It is believed for a short while
 * and forgotten as soon as the router's address changes.
 */
let submitted: { query: string; at: number } | null = null;
const SUBMIT_LIFE_MS = 15_000;

export function setSubmittedAsk(query: string | null): void {
  submitted = query === null ? null : { query, at: Date.now() };
}

export function submittedAsk(): string | null {
  if (submitted === null) return null;
  if (Date.now() - submitted.at > SUBMIT_LIFE_MS) submitted = null;
  return submitted?.query ?? null;
}

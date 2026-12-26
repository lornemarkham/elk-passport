/**
 * **How a mountain's snow depths are worded.** Atlas reports centimetres. A
 * Canadian mountain keeps them; an American one reads inches, converted here
 * and nowhere else, so a number is never shown in two units on one page.
 */
export type Units = "metric" | "imperial";

export const depth = (cm: number, units?: Units): string =>
  units === "imperial" ? `${Math.round(cm / 2.54)} in` : `${cm} cm`;

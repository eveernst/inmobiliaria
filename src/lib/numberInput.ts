import type { KeyboardEvent } from "react";

// No numeric field of the app accepts negative values (issue #106).
// Use NON_NEGATIVE as the `min` rule of react-hook-form's `register`, and spread
// nonNegativeInputProps on the <input type="number"> so the spinner stops at 0 and
// the minus sign cannot be typed. Zero stays valid.
export const NON_NEGATIVE = { value: 0, message: "No puede ser negativo" } as const;

const blockMinusKey = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "-" || event.key === "Subtract") event.preventDefault();
};

export const nonNegativeInputProps = {
  min: 0,
  onKeyDown: blockMinusKey,
};

// Year fields accept only a real calendar year: from 1900 up to the current
// year (no 0, no 3-digit values, no future years). Use yearRules in react-hook-form's
// `register` and spread yearInputProps on the <input type="number"> (issue #106 follow-up).
export const MIN_YEAR = 1900;
export const CURRENT_YEAR = new Date().getFullYear();

export const yearRules = {
  required: "Campo obligatorio",
  valueAsNumber: true,
  min: { value: MIN_YEAR, message: `El año debe ser ${MIN_YEAR} o posterior` },
  max: { value: CURRENT_YEAR, message: `El año no puede ser mayor a ${CURRENT_YEAR}` },
} as const;

export const yearInputProps = {
  min: MIN_YEAR,
  max: CURRENT_YEAR,
  onKeyDown: blockMinusKey,
};

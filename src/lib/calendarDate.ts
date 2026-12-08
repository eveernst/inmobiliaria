// Value for <input type="date"> from a date the API returns.
// Takes the 'YYYY-MM-DD' prefix of the string as is. Never goes through
// new Date(): '2024-03-10' or '2024-03-10T00:00:00.000Z' parse as UTC midnight,
// which is the previous day in Argentina (UTC-3). See inmobiliaria_api#56.
export const toCalendarDate = (value: unknown): string => {
  if (typeof value !== "string") return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match ? match[1] : "";
};

// Today as 'YYYY-MM-DD' in the user's local timezone. Built from local parts
// (not toISOString) so it stays on today's date in Argentina (UTC-3).
export const todayCalendarDate = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Validation rule for due/expiry date fields: the date must not be in the past.
// `enabled` is passed false when editing an existing record, so documents whose
// due date already passed stay editable. Empty values are left to `required`.
// Both sides are 'YYYY-MM-DD', so a string comparison is a chronological one.
export const notPastDateRule =
  (enabled: boolean) =>
  (value?: string): true | string => {
    if (!enabled || !value) return true;
    return (
      value >= todayCalendarDate() ||
      "La fecha de vencimiento no puede estar en el pasado"
    );
  };

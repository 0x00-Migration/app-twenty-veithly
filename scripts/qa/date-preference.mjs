// The pinned upstream DateFormat choices, independent of system default.
// A system-derived year-first label is not an explicitly saved preference.
export const explicitYearFirst = /^\d{4} [A-Za-z]+ \d{1,2}$/;
export const currentDateFormat = /^(?:System settings - )?(?:[A-Za-z]+ \d{1,2}, \d{4}|\d{1,2} [A-Za-z]+ \d{4}|\d{4} [A-Za-z]+ \d{1,2})$/;

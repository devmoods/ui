/**
 * For tests: matches the name of a calendar day by its date. The name can
 * go on with the states of the day, like "Saturday, October 17, 2026, today".
 */
export function dayName(date: string) {
  return (name: string) => name === date || name.startsWith(`${date}, `);
}

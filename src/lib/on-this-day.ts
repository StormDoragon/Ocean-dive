/** Calendar-day selection for the homepage's historic discovery card. */
export interface DayCardEntry {
  slug: string;
  title: string;
  summary: string;
  dateDiscovered: string;
}

export function calendarDayKey(date: Date, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!month || !day) throw new Error("Could not read calendar day");
  return `${month}-${day}`;
}

export function pickCalendarDiscovery(
  byDay: Record<string, DayCardEntry>,
  archive: DayCardEntry,
  date: Date,
  timeZone?: string,
): { entry: DayCardEntry; exact: boolean } {
  const match = byDay[calendarDayKey(date, timeZone)];
  return match ? { entry: match, exact: true } : { entry: archive, exact: false };
}

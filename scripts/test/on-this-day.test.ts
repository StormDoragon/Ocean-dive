import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarDayKey,
  pickCalendarDiscovery,
  type DayCardEntry,
} from "@/lib/on-this-day";

const archive: DayCardEntry = {
  slug: "archive",
  title: "Archive discovery",
  summary: "A record from another day.",
  dateDiscovered: "2019-12-06",
};
const december: DayCardEntry = {
  slug: "december",
  title: "December 31 discovery",
  summary: "A matching record.",
  dateDiscovered: "2005-12-31",
};
const january: DayCardEntry = {
  slug: "january",
  title: "January 1 discovery",
  summary: "A matching record.",
  dateDiscovered: "2006-01-01",
};
const byDay = { "12-31": december, "01-01": january };

test("calendar selection follows the visitor's day across the year boundary", () => {
  const instant = new Date("2027-01-01T03:30:00Z");
  assert.equal(calendarDayKey(instant, "America/New_York"), "12-31");
  assert.equal(calendarDayKey(instant, "UTC"), "01-01");
  assert.deepEqual(
    pickCalendarDiscovery(byDay, archive, instant, "America/New_York"),
    { entry: december, exact: true },
  );
  assert.deepEqual(
    pickCalendarDiscovery(byDay, archive, instant, "UTC"),
    { entry: january, exact: true },
  );
});

test("a day without an exact match is marked archival", () => {
  assert.deepEqual(
    pickCalendarDiscovery(byDay, archive, new Date("2026-12-09T17:00:00Z"), "UTC"),
    { entry: archive, exact: false },
  );
});

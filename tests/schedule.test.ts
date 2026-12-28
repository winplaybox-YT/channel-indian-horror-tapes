import { lookFor } from "../src/looks";
import { dateOfPost, dayNumber, dueSlots, postNumber, slotOfPost, slotTimeISO, TAPE_COUNT } from "../src/schedule";

// No private packages here, so this file also runs on pull requests.
test("one tape a day at 21:30 IST from 2026-11-18", () => {
  expect(postNumber("2026-11-18", 0)).toBe(1);
  expect(postNumber("2026-12-01", 0)).toBe(TAPE_COUNT);
  expect(dateOfPost(14)).toBe("2026-12-01");
  expect(slotOfPost(14)).toBe(0);
  expect(slotTimeISO("2026-11-18", "21:30")).toBe("2026-11-18T16:00:00.000Z");
  expect(() => dayNumber("2026-11-17")).toThrow(/before startDate/);
  expect(() => postNumber("2026-11-18", 1)).toThrow(/out of range/);
});

test("due slots are the ones 30-90 min ahead, and only for written tapes", () => {
  const at = (iso: string, lead?: number) => dueSlots(Date.parse(iso), 1, lead).map((s) => s.n);
  expect(at("2026-11-18T15:00:00Z")).toEqual([1]);
  expect(at("2026-11-18T14:00:00Z")).toEqual([]);
  expect(at("2026-11-18T13:00:00Z", 150)).toEqual([1]);
  expect(at("2026-12-01T15:00:00Z")).toEqual([14]);
  expect(at("2026-12-02T15:00:00Z")).toEqual([]);
});

test("looks start on 2026-11-22 and rotate by post number", () => {
  expect(lookFor(4, "2026-11-21")).toBeUndefined();
  expect([5, 6, 7, 8].map((n) => lookFor(n, dateOfPost(n)))).toEqual(["film-noir", "candlelight", "thermal-cam", "night-vision"]);
});

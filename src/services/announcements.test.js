import assert from "node:assert/strict";
import test from "node:test";
import { filterUnexpiredAnnouncements } from "./announcements.js";

test("announcement expiry filters elapsed and invalid deadlines but keeps undated posts", () => {
  const announcements = [
    { id: 1, expiresAt: "2026-12-01T10:00:00.000Z" },
    { id: 2, expiresAt: "2026-12-01T10:00:01.000Z" },
    { id: 3, expiresAt: "" },
    { id: 4, expiresAt: "invalid" },
  ];

  assert.deepEqual(
    filterUnexpiredAnnouncements(announcements, Date.parse("2026-12-01T10:00:00.000Z")),
    [announcements[1], announcements[2]],
  );
});

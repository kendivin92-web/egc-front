export function filterUnexpiredAnnouncements(announcements, now = Date.now()) {
  if (!Array.isArray(announcements)) return [];
  return announcements.filter((announcement) => {
    if (!announcement || typeof announcement !== "object") return false;
    const expiresAt = announcement.expiresAt;
    if (expiresAt == null || expiresAt === "") return true;
    const expirationTime = Date.parse(expiresAt);
    return Number.isFinite(expirationTime) && expirationTime > now;
  });
}

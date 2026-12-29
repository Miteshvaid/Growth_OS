function isValidTimeZone(tz) {
  if (!tz || typeof tz !== "string") return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function resolveTimeZone(tz) {
  return isValidTimeZone(tz) ? tz : "UTC";
}

function formatDateKey(date = new Date(), timezone = "UTC") {
  const tz = resolveTimeZone(timezone);
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString("en-CA", { timeZone: tz }); // YYYY-MM-DD
}

function formatTimeLabel(date = new Date(), timezone = "UTC") {
  const tz = resolveTimeZone(timezone);
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleTimeString("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function parseDateKeyToUTC(dateKey) {
  const [y, m, d] = String(dateKey).split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

function diffDateKeys(dateKeyA, dateKeyB) {
  return Math.round((parseDateKeyToUTC(dateKeyA) - parseDateKeyToUTC(dateKeyB)) / 86400000);
}

function addDaysToDateKey(dateKey, deltaDays) {
  const ms = parseDateKeyToUTC(dateKey) + deltaDays * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

function getDateWindowKeys(days, timezone = "UTC", now = new Date()) {
  const endKey = formatDateKey(now, timezone);
  const startKey = addDaysToDateKey(endKey, -(Math.max(1, days) - 1));
  return { startKey, endKey };
}

function getHourInTimeZone(date = new Date(), timezone = "UTC") {
  const tz = resolveTimeZone(timezone);
  const d = date instanceof Date ? date : new Date(date);
  const str = d.toLocaleString("en-US", { timeZone: tz, hour: "numeric", hour12: false });
  const h = parseInt(str, 10);
  return Number.isNaN(h) ? d.getUTCHours() : h % 24;
}

module.exports = {
  isValidTimeZone,
  resolveTimeZone,
  formatDateKey,
  formatTimeLabel,
  parseDateKeyToUTC,
  diffDateKeys,
  addDaysToDateKey,
  getDateWindowKeys,
  getHourInTimeZone,
};

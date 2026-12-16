// services/checkAvailability.js
const { createGhlClient } = require("../../config/ghlClient");

function toEpochMs(v) {
  if (v == null) throw new Error("start/end required");
  if (typeof v === "number") return v;
  const s = String(v);
  if (/^\d+$/.test(s)) return Number(s);
  const t = Date.parse(s);
  if (Number.isNaN(t)) throw new Error("Invalid date");
  return t;
}

/**
 * @param {Object} args
 * @param {string} args.locationId
 * @param {string} args.calendarId
 * @param {string|number} args.startDate
 * @param {string|number} args.endDate
 * @param {string=} args.timezone
 * @param {string=} args.userId
 * @returns {Promise<{ ok: true, slotsByDate: any, normalized: { startMs:number, endMs:number } }>}
 */
async function checkAvailability(args) {
  const { locationId, calendarId, startDate, endDate, timezone, userId } =
    args || {};
  if (!locationId || !calendarId)
    throw new Error("locationId and calendarId are required");

  let start = toEpochMs(startDate);
  let end = toEpochMs(endDate);
  if (start < 10_000_000_000) start *= 1000; // seconds → ms
  if (end < 10_000_000_000) end *= 1000;

  const ghl = await createGhlClient(locationId);
  const { data } = await ghl.get(
    `/calendars/${encodeURIComponent(calendarId)}/free-slots`,
    { params: { startDate: start, endDate: end, timezone, userId } }
  );
  return {
    ok: true,
    slotsByDate: data,
    normalized: { startMs: start, endMs: end },
  };
}

module.exports = { checkAvailability };

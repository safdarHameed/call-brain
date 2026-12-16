/**
 * Google Calendar - Check Availability
 * Get free time slots from Google Calendar
 */

const { createGoogleCalendarClient } = require("./googleCalendarClient");

/**
 * Convert timestamp to epoch milliseconds
 */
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
 * Generate time slots between start and end time
 * @param {Date} start - Start time
 * @param {Date} end - End time
 * @param {number} slotDuration - Slot duration in minutes (default: 30)
 * @returns {Array<string>} Array of ISO timestamps
 */
function generateTimeSlots(start, end, slotDuration = 30) {
  const slots = [];
  const current = new Date(start);
  const endTime = new Date(end);
  
  while (current < endTime) {
    slots.push(current.toISOString());
    current.setMinutes(current.getMinutes() + slotDuration);
  }
  
  return slots;
}

/**
 * Remove busy times from available slots
 * @param {Array<string>} slots - All possible slots
 * @param {Array<Object>} busyTimes - Array of { start, end } busy periods
 * @param {number} slotDuration - Slot duration in minutes
 * @returns {Array<string>} Available slots
 */
function filterBusySlots(slots, busyTimes, slotDuration = 30) {
  return slots.filter((slot) => {
    const slotStart = new Date(slot);
    const slotEnd = new Date(slotStart.getTime() + slotDuration * 60 * 1000);
    
    // Check if this slot overlaps with any busy time
    for (const busy of busyTimes) {
      const busyStart = new Date(busy.start);
      const busyEnd = new Date(busy.end);
      
      // Overlap check: slot overlaps if it starts before busy ends AND ends after busy starts
      if (slotStart < busyEnd && slotEnd > busyStart) {
        return false; // Slot is busy
      }
    }
    
    return true; // Slot is free
  });
}

/**
 * Group slots by date
 * @param {Array<string>} slots - Array of ISO timestamps
 * @returns {Object} Slots grouped by date { "2024-01-15": { slots: [...] } }
 */
function groupSlotsByDate(slots) {
  const grouped = {};
  
  for (const slot of slots) {
    const date = slot.split("T")[0];
    if (!grouped[date]) {
      grouped[date] = { slots: [] };
    }
    grouped[date].slots.push(slot);
  }
  
  return grouped;
}

/**
 * Check availability in Google Calendar
 * @param {Object} args
 * @param {string} args.clientId - Client's user ID
 * @param {string} args.calendarId - Calendar ID (optional, uses default)
 * @param {string|number} args.startDate - Start date/time
 * @param {string|number} args.endDate - End date/time
 * @param {string} args.timezone - Timezone (optional)
 * @param {number} args.slotDuration - Slot duration in minutes (default: 30)
 * @returns {Promise<Object>} { ok: true, slotsByDate: {...}, normalized: {...} }
 */
async function checkAvailability(args) {
  const { 
    clientId, 
    calendarId: providedCalendarId, 
    startDate, 
    endDate, 
    timezone,
    slotDuration = 30,
  } = args || {};
  
  if (!clientId) {
    throw new Error("clientId is required");
  }
  
  // Convert dates to epoch ms
  let start = toEpochMs(startDate);
  let end = toEpochMs(endDate);
  if (start < 10_000_000_000) start *= 1000; // seconds → ms
  if (end < 10_000_000_000) end *= 1000;
  
  // Get Google Calendar client
  const { calendar, calendarId: defaultCalendarId } = await createGoogleCalendarClient(clientId);
  const calendarId = providedCalendarId || defaultCalendarId;
  
  // Query freebusy API
  const { data } = await calendar.freebusy.query({
    requestBody: {
      timeMin: new Date(start).toISOString(),
      timeMax: new Date(end).toISOString(),
      timeZone: timezone || "UTC",
      items: [{ id: calendarId }],
    },
  });
  
  // Extract busy times
  const busyTimes = data.calendars?.[calendarId]?.busy || [];
  
  // Generate all possible slots
  const allSlots = generateTimeSlots(new Date(start), new Date(end), slotDuration);
  
  // Filter out busy slots
  const freeSlots = filterBusySlots(allSlots, busyTimes, slotDuration);
  
  // Group by date (similar format to GHL response)
  const slotsByDate = groupSlotsByDate(freeSlots);
  
  console.log(
    `[Google Calendar] Found ${freeSlots.length} free slots for client ${clientId}`
  );
  
  return {
    ok: true,
    slotsByDate,
    normalized: { startMs: start, endMs: end },
    provider: "google",
  };
}

module.exports = { checkAvailability };






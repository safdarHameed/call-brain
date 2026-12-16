/**
 * Google Calendar - Book Appointment
 * Create calendar events for booking appointments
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
 * Parse ISO 8601 duration string (e.g., "PT30M", "PT1H")
 * @param {string} duration - ISO 8601 duration string
 * @returns {number} Duration in milliseconds
 */
function parseDuration(duration) {
  if (typeof duration === "number") {
    return duration; // Already in ms
  }
  
  const match = String(duration).match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/i);
  if (!match) {
    // Default to 30 minutes if invalid
    return 30 * 60 * 1000;
  }
  
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  const seconds = parseInt(match[3] || "0", 10);
  
  return (hours * 60 * 60 + minutes * 60 + seconds) * 1000;
}

/**
 * Book an appointment in Google Calendar
 * @param {Object} args
 * @param {string} args.clientId - Client's user ID
 * @param {string} args.calendarId - Calendar ID (optional, uses default)
 * @param {string|number} args.startTime - Appointment start time
 * @param {string} args.duration - Duration (ISO 8601 format like "PT30M" or ms)
 * @param {string} args.timezone - Timezone
 * @param {Object} args.contact - Contact info { name, email, phone }
 * @param {string} args.title - Event title (optional)
 * @param {string} args.description - Event description (optional)
 * @param {boolean} args.sendNotifications - Send email notifications (default: true)
 * @returns {Promise<Object>} Booking result
 */
async function bookAppointment(args) {
  const {
    clientId,
    calendarId: providedCalendarId,
    startTime,
    duration,
    timezone,
    contact,
    title,
    description,
    sendNotifications = true,
  } = args || {};

  if (!clientId) {
    throw new Error("clientId is required");
  }
  if (!startTime) {
    throw new Error("startTime is required");
  }
  if (!contact) {
    throw new Error("contact is required");
  }

  // Convert start time to epoch ms
  let start = toEpochMs(startTime);
  if (start < 10_000_000_000) start *= 1000; // seconds → ms

  // Calculate end time
  const durationMs = parseDuration(duration || "PT30M");
  const end = start + durationMs;

  // Get Google Calendar client
  const { calendar, calendarId: defaultCalendarId, email: calendarEmail } = 
    await createGoogleCalendarClient(clientId);
  const calendarId = providedCalendarId || defaultCalendarId;

  // Build event title
  const eventTitle = title || `Appointment with ${contact.name || "Guest"}`;

  // Build event description
  let eventDescription = description || "";
  if (contact.phone) {
    eventDescription += `\n\nPhone: ${contact.phone}`;
  }
  if (contact.email) {
    eventDescription += `\nEmail: ${contact.email}`;
  }
  eventDescription = eventDescription.trim();

  // Build attendees list
  const attendees = [];
  if (contact.email) {
    attendees.push({
      email: contact.email,
      displayName: contact.name || undefined,
    });
  }

  // Create the event
  const event = {
    summary: eventTitle,
    description: eventDescription,
    start: {
      dateTime: new Date(start).toISOString(),
      timeZone: timezone || "UTC",
    },
    end: {
      dateTime: new Date(end).toISOString(),
      timeZone: timezone || "UTC",
    },
    attendees: attendees.length > 0 ? attendees : undefined,
    reminders: {
      useDefault: true,
    },
    // Store contact info in extended properties for reference
    extendedProperties: {
      private: {
        contactName: contact.name || "",
        contactEmail: contact.email || "",
        contactPhone: contact.phone || "",
        bookedVia: "voice-agent",
      },
    },
  };

  try {
    const { data: createdEvent } = await calendar.events.insert({
      calendarId,
      requestBody: event,
      sendUpdates: sendNotifications ? "all" : "none",
    });

    console.log(
      `[Google Calendar] Created event ${createdEvent.id} for client ${clientId}`
    );

    return {
      ok: true,
      provider: "google",
      eventId: createdEvent.id,
      htmlLink: createdEvent.htmlLink,
      appointment: {
        id: createdEvent.id,
        title: createdEvent.summary,
        startTime: createdEvent.start.dateTime,
        endTime: createdEvent.end.dateTime,
        timezone: timezone || "UTC",
        status: createdEvent.status,
        htmlLink: createdEvent.htmlLink,
        calendarId,
        calendarEmail,
      },
      contact: {
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
      },
    };
  } catch (error) {
    console.error("[Google Calendar] Failed to create event:", error.message);
    
    // Handle specific error cases
    if (error.code === 409) {
      throw new Error("Time slot is no longer available. Please choose another time.");
    }
    if (error.code === 403) {
      throw new Error("Permission denied. Please reconnect your Google Calendar.");
    }
    
    throw error;
  }
}

/**
 * Cancel/delete an appointment in Google Calendar
 * @param {Object} args
 * @param {string} args.clientId - Client's user ID
 * @param {string} args.eventId - Event ID to cancel
 * @param {string} args.calendarId - Calendar ID (optional)
 * @param {boolean} args.sendNotifications - Send cancellation notifications
 * @returns {Promise<Object>} Cancellation result
 */
async function cancelAppointment(args) {
  const {
    clientId,
    eventId,
    calendarId: providedCalendarId,
    sendNotifications = true,
  } = args || {};

  if (!clientId) {
    throw new Error("clientId is required");
  }
  if (!eventId) {
    throw new Error("eventId is required");
  }

  const { calendar, calendarId: defaultCalendarId } = 
    await createGoogleCalendarClient(clientId);
  const calendarId = providedCalendarId || defaultCalendarId;

  try {
    await calendar.events.delete({
      calendarId,
      eventId,
      sendUpdates: sendNotifications ? "all" : "none",
    });

    console.log(
      `[Google Calendar] Deleted event ${eventId} for client ${clientId}`
    );

    return {
      ok: true,
      provider: "google",
      cancelled: true,
      eventId,
    };
  } catch (error) {
    console.error("[Google Calendar] Failed to delete event:", error.message);
    
    if (error.code === 404) {
      throw new Error("Appointment not found.");
    }
    
    throw error;
  }
}

module.exports = { bookAppointment, cancelAppointment };

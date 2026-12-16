// services/bookAppointment.js
const { createGhlClient } = require("../../config/ghlClient");

function toUtcIso(localIso) {
  return new Date(localIso).toISOString();
}
function requireFields(obj, fields) {
  const missing = fields.filter((f) => !obj?.[f]);
  if (missing.length) throw new Error(`Missing fields: ${missing.join(", ")}`);
}
function getDuplicateContactId(err) {
  const msg = err?.response?.data?.message || "";
  const meta = err?.response?.data?.meta || {};
  if (
    err?.response?.status === 400 &&
    typeof msg === "string" &&
    msg.toLowerCase().includes("does not allow duplicated contacts") &&
    meta?.contactId
  ) {
    return meta.contactId;
  }
  return null;
}

/**
 * @param {Object} args
 * @param {string} args.locationId
 * @param {string} args.calendarId
 * @param {string} args.startTime        // ISO (can include offset)
 * @param {Object} args.contact          // { phone, name?, email?, timezone? }
 * @param {boolean=} args.checkFree      // default true
 * @param {string=} args.addTag
 * @param {string=} args.assignedUserId
 * @param {string=} args.title
 * @returns {Promise<{ ok:true, appointment:any, contactId:string, normalized:{startTimeUtc:string} }>}
 */
async function bookAppointment(args) {
  const {
    locationId,
    calendarId = "8ubKgKZ3hel1ME4kCESG",
    startTime,
    contact,
    checkFree = true,
    addTag,
    assignedUserId,
    title,
  } = args || {};

  requireFields({ locationId, calendarId, startTime }, [
    "locationId",
    "calendarId",
    "startTime",
  ]);
  requireFields(contact, ["phone"]);

  const startTimeUtc = toUtcIso(startTime);
  const ghl = await createGhlClient(locationId);

  // 1) Ensure contact exists (create or reuse on duplicate)
  let contactId;
  const contactPayload = {
    locationId, // Use the dynamic locationId from function args
    phone: contact.phone,
    name: contact.name,
    email: contact.email,
    timezone: contact.timezone,
  };
  try {
    const createContactResp = await ghl.post("/contacts", contactPayload);
    contactId =
      createContactResp.data?.id ||
      createContactResp.data?.contact?.id ||
      createContactResp.data?._id;
  } catch (e) {
    const existingId = getDuplicateContactId(e);
    if (existingId) contactId = existingId;
    else throw e;
  }
  if (!contactId) throw new Error("Could not determine contactId");

  // 2) Optional safety check: slot still free?
  if (checkFree) {
    const startMs = new Date(startTimeUtc).getTime();
    const windowStart = startMs - 3 * 60 * 60 * 1000;
    const windowEnd = startMs + 3 * 60 * 60 * 1000;

    const { data: free } = await ghl.get(
      `/calendars/${encodeURIComponent(calendarId)}/free-slots`,
      { params: { startDate: windowStart, endDate: windowEnd } }
    );
    const allSlots = Object.values(free || [])
      .filter((d) => d && typeof d === "object")
      .flatMap((d) => d.slots || []);
    const chosenStillFree = allSlots.some(
      (s) => new Date(s).toISOString() === startTimeUtc
    );
    if (!chosenStillFree) {
      const err = new Error("Selected time is no longer available");
      err.code = "SLOT_NOT_AVAILABLE";
      err.suggested = allSlots.slice(0, 5);
      err.requested = { startTime, startTimeUtc };
      throw err;
    }
  }

  // 4) Create appointment
  const apptPayload = {
    locationId,
    calendarId,
    contactId,
    startTime: startTimeUtc,
    appointmentStatus: "confirmed",
    ...(assignedUserId ? { assignedUserId } : {}),
    ...(title ? { title } : contact?.name ? { title: contact.name } : {}),
  };
  const { data: appointment } = await ghl.post(
    "/calendars/events/appointments",
    apptPayload
  );

  // 5) Add tag only after appointment is successfully created (non-fatal)
  if (addTag) {
    try {
      await ghl.post(`/contacts/${encodeURIComponent(contactId)}/tags`, {
        tags: [addTag],
      });
    } catch (tagError) {
      // Log but don't fail - appointment was created successfully
      console.warn(
        `Failed to add tag "${addTag}" to contact ${contactId}:`,
        tagError.message
      );
    }
  }

  return {
    ok: true,
    appointment,
    contactId,
    normalized: { startTimeUtc },
  };
}

module.exports = { bookAppointment };

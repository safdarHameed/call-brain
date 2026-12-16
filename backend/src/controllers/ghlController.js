const crypto = require("crypto");
const axios = require("axios");
const GhlLocationToken = require("../models/GhlLocationsToken");
const GhlOAuthState = require("../models/GhlOAuthState");
const Agent = require("../models/agent");
const User = require("../models/user");
const { signToken } = require("../utils/jwt");
const { verifyToken } = require("../utils/jwt");
const { createGhlClient } = require("../config/ghlClient");

const { checkAvailability } = require("../services/ghl/checkAvailability");
const { bookAppointment } = require("../services/ghl/bookAppointment");
const {
  checkAvailability: googleCheckAvailability,
} = require("../services/google/checkAvailability");
const {
  bookAppointment: googleBookAppointment,
} = require("../services/google/bookAppointment");
const {
  getCustomFields,
  createCustomField,
} = require("../services/ghl/customFieldsFns");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");

const OAUTH_TOKEN_URL = "https://services.leadconnectorhq.com/oauth/token";
const INSTALL_URL = process.env.GHL_INSTALL_URL;
const REDIRECT_URI = process.env.GHL_REDIRECT_URI;
const CLIENT_ID = process.env.GHL_CLIENT_ID;
const CLIENT_SECRET = process.env.GHL_CLIENT_SECRET;

const REQUIRED_SCOPES = [
  "calendars.readonly",
  "calendars/events.readonly",
  "calendars/events.write",
  "contacts.readonly",
  "contacts.write",
  "locations/customFields.readonly",
  "locations/customFields.write",
];

async function postForm(url, paramsObj) {
  const body = new URLSearchParams(paramsObj);
  const { data } = await axios.post(url, body.toString(), {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });
  return data;
}

exports.install = async (req, res) => {
  // Only agencies reach here due to route middleware
  const agencyId = req.user?.id;

  // Get complete redirect URL from query parameter
  const defaultRedirectUrl = `${
    process.env.FRONTEND_URL || "http://localhost:3000"
  }/agency/integrations`;
  const redirectUrl = req.query.redirectUrl || defaultRedirectUrl;

  // Sign a JWT to use as state to bind callback to this agency
  // Include redirectUrl in the state so we can redirect back to the correct page
  const tokenState = signToken(
    { agencyId, ts: Date.now(), nonce: crypto.randomUUID(), redirectUrl },
    {
      expiresIn: "15m",
    }
  );

  await GhlOAuthState.create({
    state: tokenState,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  const url = new URL(INSTALL_URL);
  url.searchParams.set("state", tokenState);
  url.searchParams.set("redirect_uri", REDIRECT_URI);
  if (REQUIRED_SCOPES.length > 0) {
    url.searchParams.set("scope", REQUIRED_SCOPES.join(" "));
  }

  // Return URL to frontend instead of redirecting directly
  return res.json({ authorizationUrl: url.toString() });
};

exports.oauthCallback = async (req, res) => {
  const { code, state } = req.query;
  const defaultRedirectUrl = `${
    process.env.FRONTEND_URL || "http://localhost:3000"
  }/agency/integrations`;

  // Default redirect URL (fallback if state is invalid)
  let redirectUrl = defaultRedirectUrl;

  // Handle missing code/state - redirect with error
  if (!code || !state) {
    const errorMessage = encodeURIComponent(
      "Missing authorization code or state parameter"
    );
    return res.redirect(
      `${redirectUrl}?ghl_install=error&error=${errorMessage}`
    );
  }

  // Validate state token
  const found = await GhlOAuthState.findOneAndDelete({ state });
  if (!found) {
    const errorMessage = encodeURIComponent(
      "Invalid or expired authorization state"
    );
    return res.redirect(
      `${redirectUrl}?ghl_install=error&error=${errorMessage}`
    );
  }

  let agencyId = null;
  try {
    const decoded = verifyToken(state);
    agencyId = decoded.agencyId || null;
    // Extract complete redirectUrl from state token
    redirectUrl = decoded.redirectUrl || defaultRedirectUrl;
  } catch (err) {
    const errorMessage = encodeURIComponent("Invalid state token");
    return res.redirect(
      `${redirectUrl}?ghl_install=error&error=${errorMessage}`
    );
  }

  try {
    const token = await postForm(OAUTH_TOKEN_URL, {
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    });

    const expiresAt = new Date(Date.now() + token.expires_in * 1000);
    await GhlLocationToken.findOneAndUpdate(
      { locationId: token.locationId },
      {
        locationId: token.locationId,
        companyId: token.companyId,
        userId: token.userId,
        userType: token.userType,
        access_token: token.access_token,
        refresh_token: token.refresh_token,
        scope: token.scope,
        token_type: token.token_type,
        expires_at: expiresAt,
        agencyId: agencyId,
        needsReinstall: false,
      },
      { upsert: true, new: true }
    );

    // Redirect to frontend with success
    return res.redirect(`${redirectUrl}?ghl_install=success`);
  } catch (e) {
    // Redirect to frontend with error
    const errorMessage = encodeURIComponent(
      e.response?.data?.error || e.message || "Token exchange failed"
    );
    return res.redirect(
      `${redirectUrl}?ghl_install=error&error=${errorMessage}`
    );
  }
};

exports.debugTokens = async (req, res) => {
  const tokens = await GhlLocationToken.find().lean();
  return res.json(tokens);
};

exports.refreshByLocation = async (req, res) => {
  const { locationId } = req.params;
  const doc = await GhlLocationToken.findOne({ locationId });
  if (!doc) return res.status(404).json({ error: "No token for location" });

  try {
    const refreshed = await postForm(OAUTH_TOKEN_URL, {
      grant_type: "refresh_token",
      refresh_token: doc.refresh_token,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    });

    const expiresAt = new Date(Date.now() + refreshed.expires_in * 1000);
    doc.access_token = refreshed.access_token;
    doc.refresh_token = refreshed.refresh_token || doc.refresh_token;
    doc.expires_at = expiresAt;
    await doc.save();

    return res.json({ ok: true, expiresAt });
  } catch (e) {
    return res
      .status(500)
      .json({ error: e.response?.data?.error || "Refresh failed" });
  }
};

/**
 * Helper function to get calendar settings from assistant ID
 * Gets locationId from user and calendar settings from agent
 * Supports both GHL and Google Calendar providers
 * @param {string} assistantId - The assistant ID from the webhook
 * @returns {Promise<Object | null>}
 */
async function getUserCalendarSettings(assistantId) {
  try {
    // Find the agent by assistant ID
    const agent = await Agent.findOne({ agentId: assistantId }).populate(
      "createdBy"
    );

    if (!agent || !agent.createdBy) {
      return null;
    }

    const user = agent.createdBy;

    // Determine calendar provider
    const calendarProvider = agent.calendarProvider || "ghl";

    if (calendarProvider === "google") {
      // Google Calendar settings
      return {
        calendarProvider: "google",
        clientId: user._id, // Used to fetch Google Calendar token
        googleCalendarId: agent.googleCalendarId || "primary",
        bookingTag: agent.bookingTag || null,
      };
    } else {
      // GHL Calendar settings (default)
      // Check if user has required GHL settings
      if (!user.locationId) {
        return null;
      }

      return {
        calendarProvider: "ghl",
        locationId: user.locationId,
        // Get calendar settings from agent (per-agent configuration)
        calendarId:
          agent.calendarId ||
          process.env.DEFAULT_CAL_ID ||
          "8ubKgKZ3hel1ME4kCESG",
        bookingTag: agent.bookingTag || null,
      };
    }
  } catch (error) {
    console.error("Error fetching calendar settings:", error);
    return null;
  }
}

// Alias for backward compatibility
const getUserGhlSettings = getUserCalendarSettings;

exports.handleWebhook = async (req, res) => {
  console.log(
    req.body,
    "Webhook Request------------------------------------------------------"
  );

  const calls = req.body?.message?.toolCalls || [];
  const assistantId = req.body?.message?.assistant?.id;
  const results = [];

  // Get user's calendar settings based on assistant ID
  const userSettings = await getUserCalendarSettings(assistantId);
  console.log(
    "User Settings----------------------------------------------------",
    userSettings
  );

  if (!userSettings) {
    console.warn("No calendar settings found for assistant:", assistantId);
  }

  // Determine which provider to use
  const calendarProvider = userSettings?.calendarProvider || "ghl";

  const NAME_CHECK = new Set(["check_availability", "checkavailability"]);
  const NAME_BOOK = new Set(["book_appointment", "bookappointment"]);

  function parseArgs(call) {
    let a = call?.function?.arguments;
    if (typeof a === "string") {
      try {
        a = JSON.parse(a);
      } catch {
        a = {};
      }
    }
    return a || {};
  }

  for (const call of calls) {
    const toolCallId = call.id;
    const name = call.function?.name || "";

    try {
      if (NAME_CHECK.has(name)) {
        const args = parseArgs(call);
        let result;

        if (calendarProvider === "google") {
          // Use Google Calendar
          result = await googleCheckAvailability({
            clientId: userSettings?.clientId,
            calendarId: userSettings?.googleCalendarId,
            startDate: args.startDate,
            endDate: args.endDate,
            timezone: args.timezone,
            slotDuration: args.slotDuration || 30,
          });
        } else {
          // Use GHL Calendar (default)
          result = await checkAvailability({
            locationId: userSettings?.locationId,
            calendarId: userSettings?.calendarId,
            startDate: args.startDate,
            endDate: args.endDate,
            timezone: args.timezone,
          });
        }

        results.push({
          toolCallId,
          result,
        });
      } else if (NAME_BOOK.has(name)) {
        const a = parseArgs(call);
        let result;

        if (calendarProvider === "google") {
          // Use Google Calendar
          result = await googleBookAppointment({
            clientId: userSettings?.clientId,
            calendarId: userSettings?.googleCalendarId,
            startTime: a.startTime,
            duration: a.duration || "PT30M",
            timezone: a.timezone,
            contact: {
              phone: a.phone,
              name: a.name,
              email: a.email,
            },
            title: a.title,
            description: a.description,
            sendNotifications: a.sendNotifications !== false,
          });
        } else {
          // Use GHL Calendar (default)
          result = await bookAppointment({
            locationId: userSettings?.locationId,
            calendarId: userSettings?.calendarId,
            startTime: a.startTime,
            contact: {
              phone: a.phone,
              name: a.name,
              email: a.email,
              timezone: a.timezone,
            },
            checkFree: a.checkFree ?? true,
            assignedUserId: a.assignedUserId,
            addTag: a.addTag || userSettings?.bookingTag,
            title: a.title,
          });
        }

        results.push({ toolCallId, result });
      } else {
        results.push({
          toolCallId,
          result: { ok: false, error: `Unsupported tool: ${name}` },
        });
      }
    } catch (e) {
      results.push({
        toolCallId,
        result: {
          ok: false,
          error: e.code || "ERROR",
          message: e.message,
          ...(e.suggested ? { suggested: e.suggested } : {}),
          ...(e.requested ? { requested: e.requested } : {}),
          traceId: e.response?.data?.traceId,
        },
      });
    }
  }
  return res.status(200).json({ results: results });
};

exports.getInstallationStatus = async (req, res) => {
  try {
    const agencyId = req.user?.id;

    // Check ONLY company token for this agency
    const companyToken = await GhlLocationToken.findOne({
      agencyId: agencyId,
      userType: "Company",
    });

    if (companyToken) {
      return res.json({
        success: true,
        isInstalled: true,
        status: "Connected",
        companyId: companyToken.companyId,
        installedAt: companyToken.createdAt,
      });
    } else {
      return res.json({
        success: true,
        isInstalled: false,
        status: "Not Connected",
      });
    }
  } catch (error) {
    console.error("Error checking GHL installation status:", error);

    // Handle token reinstall needed error
    if (error.message === "Location needs reinstall") {
      return res.status(401).json({
        success: false,
        message: "Token expired. Please reinstall the app.",
        code: "TOKEN_EXPIRED",
      });
    }

    return res.status(500).json({
      success: false,
      error: "Failed to check installation status",
    });
  }
};

exports.getInstalledLocations = async (req, res) => {
  try {
    const agencyId = req.user?.id;

    // Find company token for this agency
    const companyToken = await GhlLocationToken.findOne({
      agencyId: agencyId,
      userType: "Company",
    });
    console.log(
      "Company Token----------------------------------------------------",
      companyToken
    );
    if (!companyToken) {
      return res.status(400).json({
        success: false,
        message:
          "App not installed at company level. Please install the app first.",
        code: "NOT_INSTALLED",
      });
    }

    // Get all locations for this agency from our DB first
    const agencyLocations = await GhlLocationToken.find({
      agencyId: agencyId,
    }).select("locationId companyId");
    console.log(
      "Agency Locations----------------------------------------------------",
      agencyLocations
    );

    const ghl = await createGhlClient(companyToken.companyId, true);
    // Call GHL API to get installed locations

    const ghlResponse = await ghl.get(
      "https://services.leadconnectorhq.com/oauth/installedLocations",
      {
        headers: {
          Version: "2021-07-28",
          Accept: "application/json",
        },
        params: {
          companyId: companyToken.companyId,
          appId: process.env.GHL_APP_ID, // You'll need to add this to your env
          isInstalled: true,
          limit: 100, // Get more locations
        },
      }
    );
    console.log(
      "GHL Response----------------------------------------------------",
      ghlResponse
    );
    const installedLocations = ghlResponse.data.locations || [];
    const ourLocationIds = new Set(
      agencyLocations.map((loc) => loc.locationId)
    );

    // ✅ FIX: Filter to show only locations that are BOTH in our DB AND in installed app
    const filteredInstalledLocations = installedLocations.filter((location) =>
      ourLocationIds.has(location._id)
    );

    // ✅ FIX: Show locations that are in installed app but NOT in our DB (for potential installation)
    const newLocations = installedLocations.filter(
      (location) => !ourLocationIds.has(location._id)
    );

    return res.json({
      success: true,
      data: {
        installedLocations: filteredInstalledLocations, // ✅ Only locations in both DB and installed app
        newLocations: newLocations, // Locations available for installation
        totalCount: filteredInstalledLocations.length, // ✅ Count of filtered locations
        installToFutureLocations:
          ghlResponse.data.installToFutureLocations || false,
      },
    });
  } catch (error) {
    console.error("Error fetching installed locations:", error);

    // Handle token reinstall needed error
    if (error.message === "Location needs reinstall") {
      return res.status(401).json({
        success: false,
        message: "Token expired. Please reinstall the app.",
        code: "TOKEN_EXPIRED",
      });
    }

    if (error.response?.status === 401) {
      return res.status(401).json({
        success: false,
        message: "Token expired. Please reinstall the app.",
        code: "TOKEN_EXPIRED",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to fetch installed locations",
      error: error.message,
    });
  }
};

function sanitizeCustomField(field) {
  if (!field) return field;
  const { raw, ...safe } = field;
  return safe;
}

exports.getCustomFields = catchAsync(async (req, res, next) => {
  const locationId = req.query.locationId || req.user?.locationId;
  if (!locationId) {
    return next(
      new AppError(
        "locationId is required to fetch custom fields. It can be provided via query parameter or derived from the authenticated user.",
        400
      )
    );
  }

  const tokenDoc = await GhlLocationToken.findOne({
    locationId,
    userType: "Location",
  }).lean();
  if (!tokenDoc) {
    return next(
      new AppError(
        "No OAuth token was found for this location. Please install the integration.",
        404
      )
    );
  }

  const tokenScopes = tokenDoc.scope || "";

  const fields = await getCustomFields({ locationId });
  return successResponse(
    res,
    {
      customFields: fields.map(sanitizeCustomField),
      locationId,
    },
    "Custom fields retrieved successfully"
  );
});

exports.createCustomField = catchAsync(async (req, res, next) => {
  const locationId =
    req.body.locationId || req.query.locationId || req.user?.locationId;
  if (!locationId) {
    return next(
      new AppError(
        "locationId is required to create a custom field. Provide it in the request body or ensure the authenticated user has a locationId.",
        400
      )
    );
  }

  const tokenDoc = await GhlLocationToken.findOne({
    locationId,
    userType: "Location",
  }).lean();
  if (!tokenDoc) {
    return next(
      new AppError(
        "No OAuth token was found for this location. Please install the integration.",
        404
      )
    );
  }

  const tokenScopes = tokenDoc.scope || "";

  const { name, dataType, group, fieldKey, ...rest } = req.body || {};
  if (!name || !name.trim()) {
    return next(
      new AppError("Field name is required to create a GHL custom field", 400)
    );
  }

  try {
    const createdField = await createCustomField({
      locationId,
      name,
      dataType,
      group,
      fieldKey,
      ...rest,
    });

    return res.status(201).json({
      success: true,
      data: {
        customField: sanitizeCustomField(createdField),
        locationId,
      },
      message: "Custom field created successfully",
    });
  } catch (error) {
    const statusCode = error.statusCode || error.response?.status || 500;
    const message =
      error.response?.data?.message ||
      error.message ||
      "Failed to create custom field";
    return next(new AppError(message, statusCode));
  }
});

exports.getCalendars = async (req, res) => {
  try {
    // Client authorized route: use client's locationId to find sub-account token
    const locationId = req.user.locationId;
    if (!locationId) {
      return res.status(400).json({
        success: false,
        message: "locationId is required",
      });
    }

    const tokenDoc = await GhlLocationToken.findOne({ locationId });
    if (!tokenDoc) {
      return res.status(404).json({
        success: false,
        message:
          "No OAuth token found for this location. Please install the app.",
      });
    }

    // Use auto-refresh GHL client instead of manual axios
    const ghl = await createGhlClient(locationId);

    const { data } = await ghl.get("/calendars/", {
      params: {
        locationId,
        // Optionally pass-through groupId/showDrafted if provided
        ...(req.query.groupId ? { groupId: req.query.groupId } : {}),
        ...(typeof req.query.showDrafted !== "undefined"
          ? { showDrafted: req.query.showDrafted }
          : {}),
      },
    });

    return res.json({ success: true, data });
  } catch (error) {
    console.error("[GHL CALENDARS] Error:", error);
    const status = error.response?.status || 500;
    return res.status(status).json({
      success: false,
      message: error.response?.data?.message || error.message,
    });
  }
};

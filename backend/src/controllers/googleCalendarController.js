/**
 * Google Calendar Controller
 * Handles Google Calendar OAuth and calendar operations for clients
 */

const crypto = require("crypto");
const GoogleCalendarToken = require("../models/GoogleCalendarToken");
const User = require("../models/user");
const { signToken, verifyToken } = require("../utils/jwt");
const {
  getAuthorizationUrl,
  exchangeCodeForTokens,
  getUserEmail,
  listCalendars,
  revokeToken,
} = require("../services/google/googleCalendarClient");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");

/**
 * Helper function to get agency domain URL for redirects
 * @param {string} clientId - Client's user ID
 * @returns {Promise<string>} Agency domain URL with protocol
 */
async function getAgencyDomainUrl(clientId) {
  const client = await User.findById(clientId);
  if (!client || !client.agencyId) {
    // Fallback to platform domain
    return `${process.env.FRONTEND_URL || "http://localhost:3000"}/client/integrations`;
  }

  // Get the agency
  const agency = await User.findById(client.agencyId);
  if (!agency || agency.role !== "agency") {
    // Fallback to platform domain
    return `${process.env.FRONTEND_URL || "http://localhost:3000"}/client/integrations`;
  }

  // Determine active domain based on activeDomainType
  const activeDomain =
    agency.activeDomainType === "custom"
      ? agency.connectedDomain
      : agency.customDomain;

  if (!activeDomain) {
    // Fallback to platform domain
    return `${process.env.FRONTEND_URL || "http://localhost:3000"}/client/integrations`;
  }

  // Determine protocol (https in production, http in development)
  const protocol = process.env.NODE_ENV === "production" ? "https" : "http";
  
  // Build URL with domain and path
  return `${protocol}://${activeDomain}/client/integrations`;
}

/**
 * Start OAuth installation flow
 * Returns authorization URL for client to redirect to Google
 */
exports.install = catchAsync(async (req, res, next) => {
  // Only clients can install Google Calendar
  const clientId = req.user?.id;

  if (!clientId) {
    return next(new AppError("Authentication required", 401));
  }

  // Verify user is a client
  const user = await User.findById(clientId);
  if (!user || user.role !== "client") {
    return next(new AppError("Only clients can connect Google Calendar", 403));
  }

  // Get agency domain URL for redirect
  const agencyRedirectUrl = await getAgencyDomainUrl(clientId);
  
  // Get complete redirect URL from query parameter, or use agency domain
  const redirectUrl = req.query.redirectUrl || agencyRedirectUrl;

  // Sign a JWT to use as state to bind callback to this client
  // Include redirectUrl in the state so we can redirect back to the correct page
  const tokenState = signToken(
    { clientId, ts: Date.now(), nonce: crypto.randomUUID(), redirectUrl },
    {
      expiresIn: "15m",
    }
  );

  // Generate Google OAuth authorization URL
  const authUrl = getAuthorizationUrl(tokenState);

  // Return URL to frontend instead of redirecting directly
  return successResponse(
    res,
    { authUrl },
    "Authorization URL generated successfully"
  );
});

/**
 * Handle OAuth callback from Google
 * Exchanges authorization code for tokens and stores them
 */
exports.oauthCallback = catchAsync(async (req, res, next) => {
  const { code, state, error } = req.query;
  
  // Default redirect URL (fallback if state is invalid)
  // Will be determined from client's agency if state is valid
  let redirectUrl = `${process.env.FRONTEND_URL || "http://localhost:3000"}/client/integrations`;

  // Handle OAuth error from Google
  if (error) {
    const errorMessage = encodeURIComponent(
      error === "access_denied"
        ? "Access denied. Please grant calendar permissions."
        : error
    );
    return res.redirect(
      `${redirectUrl}?google_calendar=error&error=${errorMessage}`
    );
  }

  // Handle missing code/state
  if (!code || !state) {
    const errorMessage = encodeURIComponent(
      "Missing authorization code or state parameter"
    );
    return res.redirect(
      `${redirectUrl}?google_calendar=error&error=${errorMessage}`
    );
  }

  // Validate state token
  let clientId = null;
  try {
    const decoded = verifyToken(state);
    clientId = decoded.clientId || null;
    // Extract redirectUrl from state token, or get agency domain URL
    if (decoded.redirectUrl) {
      redirectUrl = decoded.redirectUrl;
    } else if (clientId) {
      // If no redirectUrl in state, get agency domain URL
      redirectUrl = await getAgencyDomainUrl(clientId);
    }
  } catch (err) {
    const errorMessage = encodeURIComponent("Invalid or expired state token");
    return res.redirect(
      `${redirectUrl}?google_calendar=error&error=${errorMessage}`
    );
  }

  if (!clientId) {
    const errorMessage = encodeURIComponent("Invalid state: client ID missing");
    return res.redirect(
      `${redirectUrl}?google_calendar=error&error=${errorMessage}`
    );
  }

  try {
    // Exchange authorization code for tokens
    const tokens = await exchangeCodeForTokens(code);

    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error("Failed to obtain access and refresh tokens");
    }

    // Get user email from access token
    const email = await getUserEmail(tokens.access_token);

    // Calculate expiration date
    const expiresAt = tokens.expiry_date
      ? new Date(tokens.expiry_date)
      : new Date(Date.now() + (tokens.expires_in || 3600) * 1000);

    // Store or update token in database
    await GoogleCalendarToken.findOneAndUpdate(
      { clientId },
      {
        clientId,
        email,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: expiresAt,
        scope: tokens.scope,
        token_type: tokens.token_type || "Bearer",
        isActive: true,
        needsReauth: false,
        // Keep existing selectedCalendarId if updating, otherwise default to "primary"
        $setOnInsert: { selectedCalendarId: "primary" },
      },
      { upsert: true, new: true }
    );

    // Redirect to frontend with success
    return res.redirect(`${redirectUrl}?google_calendar=success`);
  } catch (e) {
    console.error("[Google Calendar OAuth] Error:", e);
    // Redirect to frontend with error
    const errorMessage = encodeURIComponent(
      e.response?.data?.error || e.message || "Token exchange failed"
    );
    return res.redirect(
      `${redirectUrl}?google_calendar=error&error=${errorMessage}`
    );
  }
});

/**
 * Get Google Calendar connection status
 */
exports.getStatus = catchAsync(async (req, res, next) => {
  const clientId = req.user?.id;

  if (!clientId) {
    return next(new AppError("Authentication required", 401));
  }

  // Find token for this client
  const tokenDoc = await GoogleCalendarToken.findOne({
    clientId,
    isActive: true,
  });

  if (!tokenDoc) {
    return successResponse(
      res,
      {
        connected: false,
        status: "Not Connected",
      },
      "Google Calendar not connected"
    );
  }

  return successResponse(
    res,
    {
      connected: true,
      email: tokenDoc.email,
      selectedCalendarId: tokenDoc.selectedCalendarId || "primary",
      needsReauth: tokenDoc.needsReauth || false,
      connectedAt: tokenDoc.createdAt,
      status: tokenDoc.needsReauth ? "Needs Reconnection" : "Connected",
    },
    "Google Calendar status retrieved successfully"
  );
});

/**
 * List available Google Calendars
 */
exports.getCalendars = catchAsync(async (req, res, next) => {
  const clientId = req.user?.id;

  if (!clientId) {
    return next(new AppError("Authentication required", 401));
  }

  try {
    // List calendars using the service
    const calendars = await listCalendars(clientId);

    // Format calendars for frontend
    const formattedCalendars = calendars.map((cal) => ({
      id: cal.id,
      name: cal.summary || cal.id,
      description: cal.description,
      primary: cal.primary || false,
      accessRole: cal.accessRole,
      backgroundColor: cal.backgroundColor,
      timeZone: cal.timeZone,
    }));

    return successResponse(
      res,
      { calendars: formattedCalendars },
      "Calendars retrieved successfully"
    );
  } catch (error) {
    console.error("[Google Calendar] Error listing calendars:", error);

    // Handle token expiration/re-auth errors
    if (
      error.message?.includes("expired") ||
      error.message?.includes("reconnect") ||
      error.message?.includes("authorization")
    ) {
      // Mark token as needing re-auth
      await GoogleCalendarToken.findOneAndUpdate(
        { clientId },
        { needsReauth: true }
      );

      return res.status(401).json({
        success: false,
        message: "Google Calendar authorization expired. Please reconnect.",
        code: "NEEDS_REAUTH",
      });
    }

    return next(
      new AppError(
        error.message || "Failed to retrieve calendars",
        error.statusCode || 500
      )
    );
  }
});

/**
 * Update selected calendar for booking
 */
exports.updateSelectedCalendar = catchAsync(async (req, res, next) => {
  const clientId = req.user?.id;
  const { calendarId } = req.body;

  if (!clientId) {
    return next(new AppError("Authentication required", 401));
  }

  if (!calendarId) {
    return next(new AppError("calendarId is required", 400));
  }

  // Verify token exists
  const tokenDoc = await GoogleCalendarToken.findOne({
    clientId,
    isActive: true,
  });

  if (!tokenDoc) {
    return next(
      new AppError("Google Calendar not connected. Please connect first.", 404)
    );
  }

  // Update selected calendar
  tokenDoc.selectedCalendarId = calendarId;
  await tokenDoc.save();

  return successResponse(
    res,
    {
      selectedCalendarId: calendarId,
    },
    "Selected calendar updated successfully"
  );
});

/**
 * Disconnect Google Calendar
 */
exports.disconnect = catchAsync(async (req, res, next) => {
  const clientId = req.user?.id;

  if (!clientId) {
    return next(new AppError("Authentication required", 401));
  }

  // Find token
  const tokenDoc = await GoogleCalendarToken.findOne({
    clientId,
    isActive: true,
  });

  if (!tokenDoc) {
    return next(
      new AppError("Google Calendar not connected", 404)
    );
  }

  try {
    // Revoke access token with Google
    await revokeToken(tokenDoc.access_token);
  } catch (error) {
    console.error("[Google Calendar] Error revoking token:", error);
    // Continue with deletion even if revocation fails
  }

  // Delete token from database
  await GoogleCalendarToken.findOneAndDelete({ clientId });

  return successResponse(
    res,
    {},
    "Google Calendar disconnected successfully"
  );
});


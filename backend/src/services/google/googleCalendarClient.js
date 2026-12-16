/**
 * Google Calendar API Client with Auto-Refresh
 * Creates an authenticated Google Calendar API client for a given client
 */

const { google } = require("googleapis");
const GoogleCalendarToken = require("../../models/GoogleCalendarToken");

// OAuth2 client configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI;

// Required scopes for calendar operations
const SCOPES = [
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
];

/**
 * Create a new OAuth2 client
 */
function createOAuth2Client() {
  return new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI
  );
}

/**
 * Generate authorization URL for OAuth flow
 * @param {string} state - State parameter for security
 * @returns {string} Authorization URL
 */
function getAuthorizationUrl(state) {
  const oauth2Client = createOAuth2Client();
  
  return oauth2Client.generateAuthUrl({
    access_type: "offline", // Required to get refresh_token
    scope: SCOPES,
    state: state,
    prompt: "consent", // Force consent to always get refresh_token
  });
}

/**
 * Exchange authorization code for tokens
 * @param {string} code - Authorization code from callback
 * @returns {Promise<Object>} Token data
 */
async function exchangeCodeForTokens(code) {
  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

/**
 * Get user email from access token
 * @param {string} accessToken - Access token
 * @returns {Promise<string>} User email
 */
async function getUserEmail(accessToken) {
  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({ access_token: accessToken });
  
  const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
  const { data } = await oauth2.userinfo.get();
  return data.email;
}

/**
 * Refresh access token if expired or about to expire
 * @param {Object} tokenDoc - GoogleCalendarToken document
 * @returns {Promise<Object>} Updated token document
 */
async function refreshTokenIfNeeded(tokenDoc) {
  if (!tokenDoc.willExpireSoon()) {
    return tokenDoc;
  }

  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({
    refresh_token: tokenDoc.refresh_token,
  });

  try {
    const { credentials } = await oauth2Client.refreshAccessToken();
    
    tokenDoc.access_token = credentials.access_token;
    tokenDoc.expires_at = new Date(credentials.expiry_date);
    
    // If a new refresh token is provided, update it
    if (credentials.refresh_token) {
      tokenDoc.refresh_token = credentials.refresh_token;
    }
    
    await tokenDoc.save();
    console.log(`[Google Calendar] Refreshed token for client ${tokenDoc.clientId}`);
    
    return tokenDoc;
  } catch (error) {
    console.error("[Google Calendar] Token refresh failed:", error.message);
    
    // Mark token as needing re-authorization
    tokenDoc.needsReauth = true;
    await tokenDoc.save();
    
    throw new Error("Google Calendar token expired. Please reconnect your account.");
  }
}

/**
 * Create an authenticated Google Calendar API client for a client
 * @param {string} clientId - Client's user ID
 * @returns {Promise<Object>} { calendar: GoogleCalendarAPI, calendarId: string }
 */
async function createGoogleCalendarClient(clientId) {
  // Find token for this client
  let tokenDoc = await GoogleCalendarToken.findOne({ 
    clientId,
    isActive: true,
  });
  
  if (!tokenDoc) {
    throw new Error("Google Calendar not connected. Please connect your Google account.");
  }
  
  if (tokenDoc.needsReauth) {
    throw new Error("Google Calendar authorization expired. Please reconnect your account.");
  }
  
  // Refresh token if needed
  tokenDoc = await refreshTokenIfNeeded(tokenDoc);
  
  // Create OAuth2 client with credentials
  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({
    access_token: tokenDoc.access_token,
    refresh_token: tokenDoc.refresh_token,
  });
  
  // Create Calendar API client
  const calendar = google.calendar({ version: "v3", auth: oauth2Client });
  
  return {
    calendar,
    calendarId: tokenDoc.selectedCalendarId || "primary",
    email: tokenDoc.email,
  };
}

/**
 * List calendars for a client
 * @param {string} clientId - Client's user ID
 * @returns {Promise<Array>} List of calendars
 */
async function listCalendars(clientId) {
  const { calendar } = await createGoogleCalendarClient(clientId);
  
  const { data } = await calendar.calendarList.list({
    showHidden: false,
    minAccessRole: "writer", // Only calendars where user can create events
  });
  
  return data.items || [];
}

/**
 * Revoke access token (for disconnect)
 * @param {string} accessToken - Access token to revoke
 */
async function revokeToken(accessToken) {
  const oauth2Client = createOAuth2Client();
  try {
    await oauth2Client.revokeToken(accessToken);
  } catch (error) {
    console.error("[Google Calendar] Token revocation failed:", error.message);
    // Continue anyway - token might already be invalid
  }
}

module.exports = {
  createOAuth2Client,
  getAuthorizationUrl,
  exchangeCodeForTokens,
  getUserEmail,
  createGoogleCalendarClient,
  listCalendars,
  revokeToken,
  SCOPES,
};






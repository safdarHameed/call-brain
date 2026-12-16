require("dotenv").config();
// lib/tokens.js
const axios = require("axios");
const LocationToken = require("../models/GhlLocationsToken");
const GhlLocationsToken = require("../models/GhlLocationsToken");

const OAUTH_TOKEN_URL = "https://services.leadconnectorhq.com/oauth/token";
const CLIENT_ID = process.env.GHL_CLIENT_ID;
const CLIENT_SECRET = process.env.GHL_CLIENT_SECRET;
const REDIRECT_URI = process.env.GHL_REDIRECT_URI;

// refresh slightly early to avoid edge cases
const EXPIRY_BUFFER_S = 60;

// in-process lock to avoid concurrent refresh storms
const refreshLocks = new Map(); // locationId -> Promise

function isNearExpiry(expiresAt) {
  const t = new Date(expiresAt).getTime();
  return Date.now() >= t - EXPIRY_BUFFER_S * 1000;
}

async function refresh(record) {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: record.refresh_token,
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    user_type: record.userType || (record.locationId ? "Location" : "Company"),
  });

  try {
    const { data } = await axios.post(OAUTH_TOKEN_URL, body.toString(), {
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    record.access_token = data.access_token;
    record.refresh_token = data.refresh_token || record.refresh_token;
    record.scope = data.scope || record.scope;
    record.token_type = data.token_type || record.token_type;
    record.expires_at = new Date(Date.now() + data.expires_in * 1000);
    record.needsReinstall = false;
    await record.save();

    return record;
  } catch (e) {
    const code = e.response?.data?.error || e.message;
    // If refresh is invalid/revoked, mark row to prompt reinstall
    console.error("[GHL] Token refresh failed:", code);
    if (code === "invalid_grant") {
      record.needsReinstall = true;
      await record.save();
    }
    throw e;
  }
}

/** Get a valid token; refresh if near expiry (with per-location lock) */
async function getAccessToken(tenantId, isAgency = false) {
  let query;

  if (isAgency) {
    // When isAgency is true, look for records with userType = "Agency" and companyId = tenantId
    query = {
      companyId: tenantId,
      userType: "Company",
    };
  } else {
    // Default behavior: look for locationId match only
    query = {
      locationId: tenantId,
    };
  }

  const record = await GhlLocationsToken.findOne(query);
  if (!record) throw new Error("Location not installed");
  if (record.needsReinstall) throw new Error("Location needs reinstall");

  if (!isNearExpiry(record.expires_at)) {
    return { record, accessToken: record.access_token };
  }
  const lockKey = String(record._id); // stable per row

  if (!refreshLocks.has(lockKey)) {
    refreshLocks.set(
      lockKey,
      refresh(record).finally(() => refreshLocks.delete(lockKey))
    );
  }

  const refreshed = await refreshLocks.get(lockKey);
  return { record: refreshed, accessToken: refreshed.access_token };
}

module.exports = { getAccessToken };

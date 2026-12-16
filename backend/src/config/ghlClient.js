// lib/ghlClient.js
const axios = require("axios");
const { getAccessToken } = require("./ghlTokens.js");

const API_BASE = "https://services.leadconnectorhq.com";

async function createGhlClient(locationId,isCompany = false) {
  console.log(`[GHL] Creating client for locationId=${locationId}`);

  // Pre-emptive refresh
  let { accessToken } = await getAccessToken(locationId,isCompany);
  console.log(
    `[GHL] Initial access token acquired (len=${accessToken?.length})`
  );

  const client = axios.create({
    baseURL: API_BASE,
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  // Set the correct Version header per API family
  client.interceptors.request.use((config) => {
    const url = new URL(config.url, API_BASE);
    const path = url.pathname;

    if (path.startsWith("/calendars")) {
      config.headers = { ...(config.headers || {}), Version: "2021-04-15" };
    } else if (path.startsWith("/contacts") || path.includes("/customFields")) {
      config.headers = { ...(config.headers || {}), Version: "2021-07-28" };
    }

    console.log("[GHL REQUEST]", {
      method: config.method?.toUpperCase(),
      url: config.baseURL + config.url,
      headers: {
        Version: config.headers?.Version,
        Authorization: config.headers?.Authorization
          ? "Bearer ****"
          : undefined,
      },
      params: config.params,
      body: config.data,
    });

    return config;
  });

  // Rescue once on 401/403 (refresh then retry)
  client.interceptors.response.use(
    (res) => {
      console.log("[GHL RESPONSE]", {
        status: res.status,
        url: res.config.url,
        dataPreview: JSON.stringify(res.data)?.slice(0, 200),
      });
      return res;
    },
    async (error) => {
      const status = error?.response?.status;
      const cfg = error.config;

      console.warn("[GHL ERROR]", {
        status,
        url: cfg?.url,
        message: error.message,
        traceId: error?.response?.data?.traceId,
        body: error?.response?.data,
      });

      if (!cfg || cfg.__retried) throw error;
      if (status !== 401 && status !== 403) throw error;

      console.log("[GHL] Token expired or forbidden, refreshing…");
      cfg.__retried = true;

      const { accessToken: fresh } = await getAccessToken(locationId,isCompany);
      console.log(
        "[GHL] Refreshed access token acquired (len=",
        fresh?.length,
        ")"
      );

      cfg.headers = {
        ...(cfg.headers || {}),
        Authorization: `Bearer ${fresh}`,
      };

      return client.request(cfg);
    }
  );

  return client;
}

module.exports = { createGhlClient };

const axios = require("axios");

class TwilioOAuthService {
  constructor(clientId, clientSecret, redirectUri) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.redirectUri = redirectUri;
    this.baseAuthUrl =
      "https://api.twilio.com/2010-04-01/Accounts/Connect/Authorize";
    this.tokenUrl = "https://api.twilio.com/2010-04-01/Accounts/Connect/Token";
    this.scopes = [
      "read:sip-trunks",
      "write:sip-trunks",
      "read:credentials",
      "write:credentials",
      "read:phone-numbers",
      "write:phone-numbers",
    ];
  }

  getAuthUrl(state = "") {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: "code",
      scope: this.scopes.join(" "),
      state,
    });
    return `${this.baseAuthUrl}?${params.toString()}`;
  }

  async handleCallback(code) {
    try {
      const response = await axios.post(this.tokenUrl, null, {
        params: {
          client_id: this.clientId,
          client_secret: this.clientSecret,
          code,
          grant_type: "authorization_code",
          redirect_uri: this.redirectUri,
        },
      });
      const { access_token, refresh_token, expires_in } = response.data;
      return {
        success: true,
        data: {
          accessToken: access_token,
          refreshToken: refresh_token,
          expiresIn: expires_in,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
      };
    }
  }

  async refreshAccessToken(refreshToken) {
    try {
      const response = await axios.post(this.tokenUrl, null, {
        params: {
          client_id: this.clientId,
          client_secret: this.clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        },
      });
      const { access_token, expires_in } = response.data;
      return {
        success: true,
        data: {
          accessToken: access_token,
          expiresIn: expires_in,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message,
      };
    }
  }
}

module.exports = TwilioOAuthService;

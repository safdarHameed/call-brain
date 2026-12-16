const User = require("../models/user");
const AppError = require("../utils/AppError");

class CredentialService {
  /**
   * Get AI provider credentials based on user role
   * @param {string} userId - User ID
   * @returns {Promise<{provider: string, apiKey: string}>}
   */
  static async getAIProviderCredentials(userId) {
    try {
      const user = await User.findById(userId).populate("agencyId");

      if (!user) {
        throw new AppError("User not found", 404);
      }

      if (user.role === "client") {
        // Client uses parent agency's AI provider settings
        const agency = user.agencyId;
        if (!agency) {
          throw new AppError("Client is not linked to any agency", 400);
        }

        if (!agency.agencySettings.isConfigured) {
          throw new AppError(
            "Agency has not configured AI provider settings",
            400
          );
        }

        const selectedProvider = user.agentProvider;
        const apiKey =
          user.agentProvider === "vapi"
            ? agency.agencySettings.apiKeys.vapiApiKey
            : agency.agencySettings.apiKeys.retellApiKey;

        if (!apiKey) {
          throw new AppError(
            `Agency has not configured ${selectedProvider} API key`,
            400
          );
        }

        return {
          provider: selectedProvider,
          apiKey: apiKey,
        };
      } else if (user.role === "agency") {
        // Agency uses own settings
        if (!user.agencySettings.isConfigured) {
          throw new AppError(
            "Agency has not configured AI provider settings",
            400
          );
        }

        const selectedProvider = user.agencySettings.selectedProvider;
        const apiKey =
          selectedProvider === "vapi"
            ? user.agencySettings.apiKeys.vapiApiKey
            : user.agencySettings.apiKeys.retellApiKey;

        if (!apiKey) {
          throw new AppError(
            `Agency has not configured ${selectedProvider} API key`,
            400
          );
        }

        return {
          provider: selectedProvider,
          apiKey: apiKey,
        };
      } else {
        throw new AppError(
          "Only agencies and clients can access AI provider credentials",
          403
        );
      }
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError("Failed to retrieve AI provider credentials", 500);
    }
  }

  /**
   * Get Twilio credentials for client
   * @param {string} userId - User ID
   * @returns {Promise<{accountSid: string, authToken: string}>}
   */
  static async getTwilioCredentials(userId) {
    try {
      const user = await User.findById(userId);

      if (!user) {
        throw new AppError("User not found", 404);
      }

      if (user.role !== "client") {
        throw new AppError("Only clients have Twilio credentials", 403);
      }

      if (!user.clientSettings.isConfigured) {
        throw new AppError("You have not configured Twilio credentials", 400);
      }

      const { accountSid, authToken } = user.clientSettings.twilioCredentials;

      if (!accountSid || !authToken) {
        throw new AppError("Twilio credentials are incomplete", 400);
      }

      return {
        accountSid,
        authToken,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError("Failed to retrieve Twilio credentials", 500);
    }
  }

  /**
   * Validate if user has required credentials for operation
   * @param {string} userId - User ID
   * @param {string} operation - Operation type ('ai' or 'twilio')
   * @returns {Promise<boolean>}
   */
  static async validateUserCredentials(userId, operation) {
    try {
      if (operation === "ai") {
        await this.getAIProviderCredentials(userId);
        return true;
      } else if (operation === "twilio") {
        await this.getTwilioCredentials(userId);
        return true;
      } else {
        throw new AppError("Invalid operation type", 400);
      }
    } catch (error) {
      return false;
    }
  }
}

module.exports = CredentialService;

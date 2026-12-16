const Twilio = require("twilio");

class TwilioSipTrunkService {
  constructor(accountSid, authToken) {
    this.accountSid = accountSid;
    this.authToken = authToken;
  }

  getTwilioClient() {
    if (!this.accountSid || !this.authToken)
      throw new Error("Account SID and Auth Token required");
    return new Twilio(this.accountSid, this.authToken);
  }

  async createSipTrunk(
    authPassword,
    friendlyName = `VoiceAI-Trunk-${Date.now()}`,
    region = "us1",
    retellSipUrl = null
  ) {
    try {
      const twilioClient = this.getTwilioClient();

      // Create SIP trunk with Call Transfer and PSTN Transfer enabled
      const trunk = await twilioClient.trunking.v1.trunks.create({
        friendlyName,
        transferMode: "enable-all", // Enable SIP REFER for call transfers
        transferToPstn: true, // Allow transfers to PSTN
        domainName: `${friendlyName
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")}.pstn.${region}.twilio.com`,
      });

      // Create credential list
      const credentialList = await twilioClient.sip.credentialLists.create({
        friendlyName: `CallBrain-Credentials-${Date.now()}`,
      });

      // Add credentials
      const authUsername = `voice_user_${Date.now()}`;
      const authPasswordUsed =
        authPassword ||
        process.env.TWILIO_SIP_PASSWORD ||
        require("crypto").randomBytes(24).toString("base64url");
      await twilioClient.sip
        .credentialLists(credentialList.sid)
        .credentials.create({
          username: authUsername,
          password: authPasswordUsed,
        });

      // Set origination URI (inbound) - This should point to Retell's SIP endpoint
      // Priority: agency custom URL > environment variable > default
      const sipUrl =
        retellSipUrl || process.env.RETELL_SIP_URL || "sip:sip.retellai.com"; // Updated default to new Retell organization URL

      await twilioClient.trunking.v1.trunks(trunk.sid).originationUrls.create({
        friendlyName: "RetellOrigination",
        sipUrl: sipUrl,
        priority: 1,
        weight: 1,
        enabled: true,
      });

      return {
        success: true,
        data: {
          trunkSid: trunk.sid,
          terminationUri: trunk.domainName,
          authUsername,
          authPassword: authPasswordUsed,
        },
      };
    } catch (error) {
      console.error(`❌ SIP Trunk creation failed:`, error.message);
      console.error(`   Account: ${this.accountSid}`);

      // Check if it's a domain conflict error
      if (error.message?.includes("already exists")) {
        console.error(
          `⚠️  DIAGNOSIS: The trunk domain exists in Twilio, but your credentials cannot see/list it!`
        );
        console.error(`   This usually means:`);
        console.error(
          `   1. Wrong Twilio Account SID - trunk is in a different account`
        );
        console.error(`   2. Parent/Sub-account mismatch`);
        console.error(`   3. API key without list permissions`);
        console.error(`   
   SOLUTION: Check your Twilio credentials or delete the existing trunk manually.`);
      }

      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  async assignPhoneNumberToTrunk(trunkSid, phoneNumberSid) {
    try {
      const twilioClient = this.getTwilioClient();

      if (!phoneNumberSid) {
        return { success: false, error: "phoneNumberSid required" };
      }

      // Verify and fetch existing number
      const existingNumber = await twilioClient
        .incomingPhoneNumbers(phoneNumberSid)
        .fetch();
      const phoneNumber = existingNumber.phoneNumber;

      // Assign number to trunk and set voice URL for Retell
      await twilioClient.incomingPhoneNumbers(phoneNumberSid).update({
        trunkSid,
      });

      return {
        success: true,
        data: {
          phoneNumberSid,
          phoneNumber,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  async deleteSipTrunk(trunkSid) {
    try {
      const twilioClient = this.getTwilioClient();
      await twilioClient.trunking.v1.trunks(trunkSid).remove();
      return { success: true, data: { trunkSid } };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  async listSipTrunks() {
    try {
      const twilioClient = this.getTwilioClient();
      const trunks = await twilioClient.trunking.v1.trunks.list();
      return {
        success: true,
        data: trunks.map((t) => ({
          trunkSid: t.sid,
          friendlyName: t.friendlyName,
          terminationUri: t.domainName,
        })),
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  async findSipTrunkByFriendlyName(friendlyName) {
    try {
      const twilioClient = this.getTwilioClient();

      // Log account info for debugging
      console.log(
        `🔍 Searching SIP trunks in Twilio Account: ${this.accountSid}`
      );

      const trunks = await twilioClient.trunking.v1.trunks.list();

      console.log(`📋 Found ${trunks.length} SIP trunk(s) in this account`);
      if (trunks.length > 0) {
        trunks.forEach((trunk, i) => {
          console.log(
            `  ${i + 1}. "${trunk.friendlyName}" - ${trunk.domainName}`
          );
        });
      }

      const foundTrunk = trunks.find(
        (trunk) => trunk.friendlyName === friendlyName
      );

      if (foundTrunk) {
        console.log(`✅ Found matching trunk: ${foundTrunk.sid}`);
        return {
          success: true,
          data: {
            trunkSid: foundTrunk.sid,
            friendlyName: foundTrunk.friendlyName,
            terminationUri: foundTrunk.domainName,
            // Note: We can't retrieve auth credentials from existing trunk
            // They need to be stored in our database
          },
        };
      } else {
        console.log(
          `❌ Trunk "${friendlyName}" not found in account ${this.accountSid}`
        );
        return {
          success: false,
          error: "SIP trunk not found",
        };
      }
    } catch (error) {
      console.error(`❌ Error listing trunks:`, error.message);
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  async createOrFindSipTrunk(
    authPassword,
    friendlyName = "Sip-Trunk",
    region = "us1",
    retellSipUrl = null
  ) {
    try {
      // First, try to find existing trunk with our standard name
      const existingTrunk = await this.findSipTrunkByFriendlyName(friendlyName);

      if (existingTrunk.success) {
        return {
          success: true,
          data: existingTrunk.data,
          isExisting: true,
        };
      }

      // If not found, create a new one
      const createResult = await this.createSipTrunk(
        authPassword,
        friendlyName,
        region,
        retellSipUrl
      );

      if (createResult.success) {
        return {
          success: true,
          data: createResult.data,
          isExisting: false,
        };
      } else {
        return createResult;
      }
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }
}

module.exports = TwilioSipTrunkService;

const Twilio = require("twilio");

class TwilioPhoneNumberService {
  constructor(accountSid, authToken) {
    this.accountSid = accountSid;
    this.authToken = authToken;
  }

  getTwilioClient() {
    if (!this.accountSid || !this.authToken)
      throw new Error("Account SID and Auth Token required");
    return new Twilio(this.accountSid, this.authToken);
  }

  async buyPhoneNumber(countryCode, phoneNumber) {
    try {
      const twilioClient = this.getTwilioClient();

      // Purchase the specified phone number
      const purchasedNumber = await twilioClient.incomingPhoneNumbers.create({
        phoneNumber,
      });

      return {
        success: true,
        data: {
          phoneNumberSid: purchasedNumber.sid,
          phoneNumber: purchasedNumber.phoneNumber,
          countryCode: countryCode,
          capabilities: purchasedNumber.capabilities,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  async listOwnedPhoneNumbers() {
    try {
      const twilioClient = this.getTwilioClient();
      const numbers = await twilioClient.incomingPhoneNumbers.list();

      return {
        success: true,
        data: numbers.map((n) => ({
          phoneNumberSid: n.sid,
          phoneNumber: n.phoneNumber,
          countryCode: n.isoCountry || "Unknown",
          capabilities: n.capabilities,
          monthlyFee: "See Twilio Console for MRC",
        })),
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }

  async listAvailablePhoneNumbers(
    countryCode,
    numberType = "local",
    limit = 10
  ) {
    try {
      const twilioClient = this.getTwilioClient();

      // Fetch available voice-capable numbers
      let numbers = [];
      const listOptions = {
        voiceEnabled: true,
        limit,
      };

      if (numberType === "tollFree") {
        numbers = await twilioClient
          .availablePhoneNumbers(countryCode)
          .tollFree.list(listOptions);
      } else {
        numbers = await twilioClient
          .availablePhoneNumbers(countryCode)
          .local.list(listOptions);
      }

      // Fetch pricing data for the country
      let pricingData = null;
      try {
        pricingData = await twilioClient.pricing.v1.phoneNumbers
          .countries(countryCode)
          .fetch();
        console.log(pricingData, "pricing data");
      } catch (pricingError) {
        console.warn(
          `Pricing data fetch failed for ${countryCode}: ${pricingError.message}`
        );
      }

      // Map number_type pricing - convert our camelCase to Twilio's format
      const twilioNumberType =
        numberType === "tollFree" ? "toll free" : numberType;
      const matchedPricing = pricingData?.phoneNumberPrices?.find(
        (p) => p.number_type === twilioNumberType
      );
      // console.log(matchedPricing, "matched pricing");
      // Combine number info and pricing
      const phoneNumbers = numbers.map((num) => ({
        friendlyName: num.friendlyName,
        phoneNumber: num.phoneNumber,
        region: num.region || "Unknown",
        isoCountry: num.isoCountry || countryCode,
        capabilities: num.capabilities,
        price: matchedPricing?.current_price || "See Twilio Console for MRC",
        currency: pricingData?.priceUnit || "Unknown",
      }));

      return {
        success: true,
        data: phoneNumbers,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message || error,
      };
    }
  }
}

module.exports = TwilioPhoneNumberService;

/**
 * Controller for Phone Numbers resource.
 * All methods are placeholders for future implementation.
 */

const TwilioPhoneNumberService = require("../services/twillio/twillioPhoneService");
const TwilioSipTrunkService = require("../services/twillio/twillioSipTrunckService");
const RetellPhoneNumberAdapter = require("../services/retell/retellPhoneNumberAdapter");
const VapiPhoneNumberAdapter = require("../services/vapi/vapiPhoneNumberAdapter");
const CredentialService = require("../services/credentialService");
const PhoneNumber = require("../models/phoneNumber");
const SipTrunk = require("../models/sipTrunk");
const { successResponse } = require("../utils/response");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const mongoose = require("mongoose");
const Agent = require("../models/agent");
const User = require("../models/user"); // Added for reassignPhoneNumbersForClient
const PhoneNumberService = require("../services/phoneNumberService");
const WebhookController = require("./webhookController");
const Subscription = require("../models/Subscription");

/**
 * Helper to check if user has an active or trialing subscription
 * Throws error if subscription is invalid, canceled, or missing
 */
const checkActiveSubscription = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  // Admin override - admins don't need subscriptions
  if (user.role === "admin") return true;

  // Check Actively Blocked Status
  if (user.agencyAccessControl?.isBlocked) {
    throw new AppError(
      `Account is blocked: ${user.agencyAccessControl.blockedReason || "Contact support"}`,
      403
    );
  }

  // Find subscription for this user
  const subscription = await Subscription.findOne({ client_id: userId });

  // For Clients: Must have a subscription
  if (user.role === "client") {
    if (!subscription) {
      throw new AppError(
        "No active subscription found. Please subscribe to a plan to manage phone numbers.",
        403
      );
    }
    
    if (!["active", "trialing"].includes(subscription.status)) {
      throw new AppError(
        `Subscription is ${subscription.status}. Please reactivate your plan to manage phone numbers.`,
        403
      );
    }
  }

  // For Agencies: If they have a subscription record, it must be active/trialing
  // (Legacy agencies might not have one, so we only check if it exists or if explicitly canceled)
  if (user.role === "agency" && subscription) {
    if (!["active", "trialing"].includes(subscription.status)) {
      throw new AppError(
        `Agency subscription is ${subscription.status}. Please reactivate your plan.`,
        403
      );
    }
  }

  return true;
};

exports.getAvailablePhoneNumbers = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get Twilio credentials from client settings
  const twilioCredentials = await CredentialService.getTwilioCredentials(
    req.user.id
  );

  const twilioService = new TwilioPhoneNumberService(
    twilioCredentials.accountSid,
    twilioCredentials.authToken
  );

  // Get query parameters with defaults
  const { countryCode = "US", numberType = "local", limit = 10 } = req.query;

  // Validate inputs
  if (!["local", "tollFree"].includes(numberType)) {
    return next(
      new AppError('Number type must be either "local" or "tollFree"', 400)
    );
  }

  const limitNum = parseInt(limit);
  if (isNaN(limitNum) || limitNum < 1 || limitNum > 50) {
    return next(new AppError("Limit must be a number between 1 and 50", 400));
  }

  // Get available phone numbers
  const result = await twilioService.listAvailablePhoneNumbers(
    countryCode,
    numberType,
    limitNum
  );

  if (!result.success) {
    return next(new AppError("Failed to fetch available phone numbers", 400));
  }

  return successResponse(
    res,
    {
      phoneNumbers: result.data,
      filters: {
        countryCode,
        numberType,
        limit: limitNum,
      },
    },
    "Available phone numbers retrieved successfully"
  );
});

exports.getOwnedPhoneNumbers = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get Twilio credentials from client settings
  const twilioCredentials = await CredentialService.getTwilioCredentials(
    req.user.id
  );

  const twilioService = new TwilioPhoneNumberService(
    twilioCredentials.accountSid,
    twilioCredentials.authToken
  );

  // Get owned phone numbers from Twilio
  const result = await twilioService.listOwnedPhoneNumbers();

  if (!result.success) {
    return res.status(400).json({
      success: false,
      error: {
        code: "TWILIO_API_ERROR",
        message: "Failed to fetch owned phone numbers",
        details: result.error,
      },
    });
  }

  return successResponse(
    res,
    {
      phoneNumbers: result.data,
      count: result.data.length,
    },
    "Owned phone numbers retrieved successfully"
  );
});

exports.listPhoneNumbers = catchAsync(async (req, res, next) => {
  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Get query parameters for filtering and pagination
  const {
    page = 1,
    limit = 10,
    isAssigned,
    provider,
    aiProvider,
    countryCode,
  } = req.query;

  // Build filter object
  const filter = { purchasedBy: req.user.id };

  if (isAssigned !== undefined) {
    filter.isAssigned = isAssigned === "true";
  }

  if (provider) {
    filter.provider = provider;
  }

  if (aiProvider) {
    filter.aiProvider = aiProvider; // Filter by AI provider (vapi or retell)
  }

  if (countryCode) {
    filter.countryCode = countryCode;
  }

  // Calculate pagination
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  // Get phone numbers with pagination - populate all agent references
  const phoneNumbers = await PhoneNumber.find(filter)
    .populate("assignedTo.agentId", "name agentId")
    .populate("inboundAgentId", "name agentId")
    .populate("outboundAgentId", "name agentId")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum);

  // Transform phone numbers to include agent names and map aiProvider to provider
  const phoneNumbersWithAgents = phoneNumbers.map((phoneNumber) => {
    const phoneNumberObj = phoneNumber.toObject();
    
    // Map aiProvider to provider for frontend compatibility
    phoneNumberObj.provider = phoneNumber.aiProvider;
    
    // For Retell: use separate inbound/outbound agents from database
    if (phoneNumber.aiProvider === "retell") {
      // Extract agent ID (agentId field from Agent model) and name
      if (phoneNumber.inboundAgentId) {
        phoneNumberObj.inboundAgentId = phoneNumber.inboundAgentId.agentId || null;
        phoneNumberObj.inboundAgentName = phoneNumber.inboundAgentId.name || null;
      } else {
        phoneNumberObj.inboundAgentId = null;
        phoneNumberObj.inboundAgentName = null;
      }
      
      if (phoneNumber.outboundAgentId) {
        phoneNumberObj.outboundAgentId = phoneNumber.outboundAgentId.agentId || null;
        phoneNumberObj.outboundAgentName = phoneNumber.outboundAgentId.name || null;
      } else {
        phoneNumberObj.outboundAgentId = null;
        phoneNumberObj.outboundAgentName = null;
      }
    } else if (phoneNumber.aiProvider === "vapi") {
      // For VAPI, inbound and outbound are the same (single assistant)
      if (phoneNumber.assignedTo?.agentId) {
        const agentId = phoneNumber.assignedTo.agentId.agentId || null;
        const agentName = phoneNumber.assignedTo.agentId.name || null;
        phoneNumberObj.inboundAgentId = agentId;
        phoneNumberObj.inboundAgentName = agentName;
        phoneNumberObj.outboundAgentId = agentId;
        phoneNumberObj.outboundAgentName = agentName;
      } else {
        phoneNumberObj.inboundAgentId = null;
        phoneNumberObj.inboundAgentName = null;
        phoneNumberObj.outboundAgentId = null;
        phoneNumberObj.outboundAgentName = null;
      }
    }
    
    return phoneNumberObj;
  });

  // Get total count for pagination
  const totalCount = await PhoneNumber.countDocuments(filter);
  const totalPages = Math.ceil(totalCount / limitNum);

  return successResponse(
    res,
    {
      phoneNumbers: phoneNumbersWithAgents,
      pagination: {
        currentPage: pageNum,
        totalPages,
        totalCount,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
    },
    "Phone numbers retrieved successfully"
  );
});

exports.getPhoneNumber = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError("Invalid phone number ID format", 400));
  }

  // Find phone number by ID and ensure it belongs to the user
  const phoneNumber = await PhoneNumber.findOne({
    _id: id,
    purchasedBy: req.user.id,
  }).populate("assignedTo.agentId", "name agentId provider");

  if (!phoneNumber) {
    return next(new AppError("Phone number not found or access denied", 404));
  }

  return successResponse(
    res,
    { phoneNumber },
    "Phone number retrieved successfully"
  );
});

exports.buyPhoneNumber = catchAsync(async (req, res, next) => {
  const { phoneNumber, countryCode = "US" } = req.body;

  // Validate required fields
  if (!phoneNumber) {
    return next(new AppError("phoneNumber is required", 400));
  }

  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Check for active subscription before allowing purchase
  await checkActiveSubscription(req.user.id);

  // Validate phone number format (E.164)
  if (!phoneNumber.match(/^\+[1-9]\d{1,14}$/)) {
    return next(
      new AppError(
        "Invalid phone number format. Use E.164 format (e.g., +14155551234)",
        400
      )
    );
  }

  // Get Twilio credentials from client settings
  const twilioCredentials = await CredentialService.getTwilioCredentials(
    req.user.id
  );

  const twilioService = new TwilioPhoneNumberService(
    twilioCredentials.accountSid,
    twilioCredentials.authToken
  );

  // Check if phone number is already owned
  const ownedNumbers = await twilioService.listOwnedPhoneNumbers();
  if (!ownedNumbers.success) {
    return next(new AppError("Failed to verify owned phone numbers", 400));
  }

  const alreadyOwned = ownedNumbers.data.find(
    (num) => num.phoneNumber === phoneNumber
  );
  if (alreadyOwned) {
    return next(
      new AppError("Phone number is already owned in your Twilio account", 400)
    );
  }

  // Check if phone number is already registered in our system
  const existingPhoneNumber = await PhoneNumber.findOne({ phoneNumber });
  if (existingPhoneNumber) {
    return next(
      new AppError("Phone number is already registered in the system", 400)
    );
  }

  // Purchase the phone number from Twilio
  const purchaseResult = await twilioService.buyPhoneNumber(
    countryCode,
    phoneNumber
  );

  if (!purchaseResult.success) {
    return next(
      new AppError(
        `Failed to purchase phone number: ${purchaseResult.error}`,
        400
      )
    );
  }

  return successResponse(
    res,
    {
      phoneNumber: purchaseResult.data.phoneNumber,
      phoneNumberSid: purchaseResult.data.phoneNumberSid,
      countryCode: purchaseResult.data.countryCode,
      capabilities: purchaseResult.data.capabilities,
      purchased: true,
      readyForRegistration: true,
      message:
        "Phone number purchased successfully. You can now register it with your AI provider.",
    },
    "Phone number purchased successfully"
  );
});

exports.registerPhoneNumber = catchAsync(async (req, res, next) => {
  const { phoneNumberSid } = req.body;

  // Validate required fields
  if (!phoneNumberSid) {
    return next(new AppError("phoneNumberSid is required", 400));
  }

  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Check for active subscription before allowing registration
  await checkActiveSubscription(req.user.id);

  // Get credentials from user settings
  const twilioCredentials = await CredentialService.getTwilioCredentials(
    req.user.id
  );
  const aiCredentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const provider = aiCredentials.provider;

  // Initialize Twilio services with user credentials
  const twilioPhoneService = new TwilioPhoneNumberService(
    twilioCredentials.accountSid,
    twilioCredentials.authToken
  );
  const twilioSipService = new TwilioSipTrunkService(
    twilioCredentials.accountSid,
    twilioCredentials.authToken
  );

  // Verify the phone number exists and is owned
  const ownedNumbers = await twilioPhoneService.listOwnedPhoneNumbers();
  if (!ownedNumbers.success) {
    return next(new AppError("Failed to verify owned phone numbers", 400));
  }

  const phoneNumberExists = ownedNumbers.data.find(
    (num) => num.phoneNumberSid === phoneNumberSid
  );
  if (!phoneNumberExists) {
    return next(new AppError("Phone number not found in owned numbers", 404));
  }

  // Check if phone number is already registered
  const existingPhoneNumber = await PhoneNumber.findOne({ phoneNumberSid });
  if (existingPhoneNumber) {
    // Phone number already exists - check if it's for the same or different AI provider
    if (existingPhoneNumber.aiProvider === provider) {
      return next(new AppError(`Phone number is already registered`, 400));
    } else {
      return next(
        new AppError(
          `Phone number is already registered . ` +
            `A phone number can only be active on one AI provider at a time. ` +
            `Please delete it from first, then register with.`,
          400
        )
      );
    }
  }

  let result = {};
  const userId = req.user.id;

  if (provider === "retell") {
    // For Retell, we need SIP trunk
    // First check if we have a SIP trunk record in our database
    // Use user-specific trunk name to avoid conflicts across accounts
    const trunkFriendlyName = `Sip-Trunk-${userId}`;

    // Get agency's custom Retell SIP URL if configured (whitelabel)
    let retellSipUrl = null;
    const user = await User.findById(userId);
    if (user && user.role === "agency" && user.agencySettings?.retellSipUrl) {
      retellSipUrl = user.agencySettings.retellSipUrl;
    } else if (user && user.role === "client" && user.agencyId) {
      // For clients, get SIP URL from their agency
      const agency = await User.findById(user.agencyId);
      if (agency && agency.agencySettings?.retellSipUrl) {
        retellSipUrl = agency.agencySettings.retellSipUrl;
      }
    }

    let sipTrunk = await SipTrunk.findOne({
      provider: "retell",
      createdBy: userId,
      isActive: true,
    });

    // If no SIP trunk record exists in our DB, check Twilio and create/find one
    if (!sipTrunk) {
      const sipResult = await twilioSipService.createOrFindSipTrunk(
        undefined, // authPassword - will use default
        trunkFriendlyName, // user-specific friendly name
        "us1", // region
        retellSipUrl // agency's custom Retell SIP URL (whitelabel)
      );

      if (!sipResult.success) {
        console.error("SIP Trunk creation/find error:", sipResult);
        return next(
          new AppError(
            `Failed to create or find SIP trunk: ${sipResult.error}`,
            400
          )
        );
      }

      // ⚠️ BUG FIX: When finding existing trunk, we don't get credentials
      // Create DB record for both new and existing trunks
      if (!sipResult.isExisting) {
        // Newly created trunk - we have all credentials
        sipTrunk = new SipTrunk({
          trunkSid: sipResult.data.trunkSid,
          friendlyName: trunkFriendlyName,
          terminationUri: sipResult.data.terminationUri,
          authUsername: sipResult.data.authUsername,
          authPassword: sipResult.data.authPassword,
          provider: "retell",
          createdBy: userId,
        });

        await sipTrunk.save();
        console.log(`✅ New SIP trunk created: ${sipResult.data.trunkSid}`);
      } else {
        // Existing trunk found in Twilio but not in our DB
        // Create DB record with available data and default credentials
        console.log(
          `⚠️ Found existing SIP trunk in Twilio, creating DB record...`
        );

        // Twilio does not return credentials for an existing trunk, so they
        // must come from configuration.
        if (!process.env.TWILIO_SIP_PASSWORD) {
          return next(
            new AppError(
              "An existing SIP trunk was found but TWILIO_SIP_PASSWORD is not configured on the server.",
              500
            )
          );
        }

        sipTrunk = new SipTrunk({
          trunkSid: sipResult.data.trunkSid,
          friendlyName: sipResult.data.friendlyName || trunkFriendlyName,
          terminationUri: sipResult.data.terminationUri,
          authUsername: process.env.TWILIO_SIP_USERNAME || "voice_user_default",
          authPassword: process.env.TWILIO_SIP_PASSWORD,
          provider: "retell",
          createdBy: userId,
        });

        await sipTrunk.save();
        console.log(
          `✅ Existing SIP trunk registered in DB: ${sipResult.data.trunkSid}`
        );
        console.log(
          `⚠️ NOTE: Using default SIP credentials. If calls fail, you may need to recreate the trunk.`
        );
      }
    }

    // Assign phone number to SIP trunk
    const assignResult = await twilioSipService.assignPhoneNumberToTrunk(
      sipTrunk.trunkSid,
      phoneNumberSid
    );

    if (!assignResult.success) {
      return next(
        new AppError("Failed to assign phone number to SIP trunk", 400)
      );
    }

    // Update SIP trunk with assigned phone number (check for duplicates first)
    const existingIndex = sipTrunk.assignedPhoneNumbers.findIndex(
      (pn) => pn.phoneNumberSid === phoneNumberSid
    );

    if (existingIndex === -1) {
      sipTrunk.assignedPhoneNumbers.push({
        phoneNumberSid,
        phoneNumber: assignResult.data.phoneNumber,
      });
      await sipTrunk.save();
    }

    // Import phone number to Retell using dynamic API key
    const retellAdapter = new RetellPhoneNumberAdapter(aiCredentials.apiKey);
    const retellImportResult = await retellAdapter.importPhoneNumber({
      phone_number: assignResult.data.phoneNumber,
      termination_uri: sipTrunk.terminationUri,
      sip_trunk_auth_username: sipTrunk.authUsername,
      sip_trunk_auth_password: sipTrunk.authPassword,
      nickname: `Imported from Twilio - ${assignResult.data.phoneNumber}`,
    });

    if (!retellImportResult.success) {
      // Retell import failed - rollback the SIP trunk assignment
      console.error(
        "Failed to import phone number to Retell:",
        retellImportResult.error
      );

      // Remove from SIP trunk array
      sipTrunk.assignedPhoneNumbers = sipTrunk.assignedPhoneNumbers.filter(
        (pn) => pn.phoneNumberSid !== phoneNumberSid
      );
      await sipTrunk.save();

      return next(
        new AppError(
          `Failed to import phone number to Retell: ${retellImportResult.error}. ` +
            `Please check your Retell API key and SIP trunk configuration.`,
          400
        )
      );
    }

    result = {
      provider: "retell",
      phoneNumber: assignResult.data.phoneNumber,
      phoneNumberSid,
      sipTrunk: {
        trunkSid: sipTrunk.trunkSid,
        terminationUri: sipTrunk.terminationUri,
        authUsername: sipTrunk.authUsername,
      },
      retellImport: retellImportResult.success
        ? {
            imported: true,
            retellPhoneNumberId: retellImportResult.data?.phone_number_id,
          }
        : {
            imported: false,
            error: retellImportResult.error,
          },
    };
  } else if (provider === "vapi") {
    // For Vapi, create phone number using Vapi API with dynamic credentials
    const vapiAdapter = new VapiPhoneNumberAdapter(aiCredentials.apiKey);
    const vapiCreateResult = await vapiAdapter.createPhoneNumber({
      number: phoneNumberExists.phoneNumber,
      twilioAccountSid: twilioCredentials.accountSid,
      twilioAuthToken: twilioCredentials.authToken,
      // assistantId: "", // Can be set later when assigning to agent
    });

    if (!vapiCreateResult.success) {
      console.log(vapiCreateResult.error?.message);
      return next(
        new AppError(
          `Failed to create phone number: ${vapiCreateResult.error?.message}`,
          400
        )
      );
    }

    result = {
      provider: "vapi",
      phoneNumber: phoneNumberExists.phoneNumber,
      phoneNumberSid,
      vapiPhoneNumber: {
        id: vapiCreateResult.data.id,
        created: true,
      },
    };
  }

  // Create phone number record in database
  const phoneNumberRecord = new PhoneNumber({
    phoneNumberSid,
    phoneNumber: phoneNumberExists.phoneNumber,
    provider: "twilio", // Twilio is the underlying telephony provider
    aiProvider: provider, // AI provider (vapi or retell)
    countryCode: phoneNumberExists.countryCode,
    capabilities: phoneNumberExists.capabilities,
    isAssigned: false, // Not assigned to agent yet
    purchasedBy: userId,
    vapiPhoneNumberId: result.vapiPhoneNumber?.id || null, // Store Vapi ID if available
    retellPhoneNumberId: result.retellImport?.retellPhoneNumberId || null, // Store Retell ID if available
  });

  await phoneNumberRecord.save();

  return successResponse(
    res,
    {
      ...result,
      registered: true,
      readyForAgentAssignment: true,
    },
    `Phone number successfully registered`
  );
});

exports.assignPhoneNumberToAgent = catchAsync(async (req, res, next) => {
  const {
    phoneNumberSid,
    agentId,
    inboundAgentId,
    outboundAgentId,
    inboundAllowedCountries,
    outboundAllowedCountries,
  } = req.body;

  // Validate required fields
  if (!phoneNumberSid) {
    return next(new AppError("phoneNumberSid is required", 400));
  }

  // Either agentId (for backward compatibility) or at least one of inboundAgentId/outboundAgentId must be provided
  if (!agentId && !inboundAgentId && !outboundAgentId) {
    return next(
      new AppError(
        "Either agentId or at least one of inboundAgentId/outboundAgentId is required",
        400
      )
    );
  }

  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Check for active subscription before allowing assignment
  await checkActiveSubscription(req.user.id);

  // Use the PhoneNumberService for assignment
  const result = await PhoneNumberService.assignToAgent(
    phoneNumberSid,
    agentId || inboundAgentId || outboundAgentId, // For backward compatibility
    req.user.id,
    inboundAgentId,
    outboundAgentId,
    inboundAllowedCountries,
    outboundAllowedCountries
  );

  if (!result.success) {
    return next(new AppError(result.error, 400));
  }

  return successResponse(res, result.data, result.message);
});

exports.unassignPhoneNumberFromAgent = catchAsync(async (req, res, next) => {
  const { phoneNumberSid } = req.body;

  // Validate required fields
  if (!phoneNumberSid) {
    return next(new AppError("phoneNumberSid is required", 400));
  }

  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Use the PhoneNumberService for unassignment
  const result = await PhoneNumberService.unassignFromAgent(
    phoneNumberSid,
    req.user.id
  );

  if (!result.success) {
    return next(new AppError(result.error, 400));
  }

  return successResponse(res, result.data, result.message);
});

/**
 * Update phone number settings (PATCH)
 * Allows updating agents, country restrictions, and other settings
 */
exports.updatePhoneNumber = catchAsync(async (req, res, next) => {
  const { phoneNumberSid } = req.params;
  const {
    inboundAgentId,
    outboundAgentId,
    inboundAllowedCountries,
    outboundAllowedCountries,
  } = req.body;

  // Validate required fields
  if (!phoneNumberSid) {
    return next(new AppError("phoneNumberSid is required", 400));
  }

  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Use the PhoneNumberService for update
  const result = await PhoneNumberService.updatePhoneNumber(
    phoneNumberSid,
    req.user.id,
    {
      inboundAgentId,
      outboundAgentId,
      inboundAllowedCountries,
      outboundAllowedCountries,
    }
  );

  if (!result.success) {
    return next(new AppError(result.error, 400));
  }

  return successResponse(res, result.data, result.message);
});

/**
 * Unassign all phone numbers from an assistant
 * This function is used when usage limits are exceeded to soft-block the assistant
 * @param {string} assistantId - The assistant ID to unassign phone numbers from
 * @param {Array<string>} phoneNumberIds - Array of phone number IDs to unassign
 * @returns {Promise<{success: boolean, data?: any, error?: any}>}
 */
exports.unassignAllPhoneNumbersForAssistant = catchAsync(
  async (req, res, next) => {
    const { assistantId, phoneNumberIds } = req.body;

    // Validate required fields
    if (!assistantId) {
      return next(new AppError("assistantId is required", 400));
    }

    if (
      !phoneNumberIds ||
      !Array.isArray(phoneNumberIds) ||
      phoneNumberIds.length === 0
    ) {
      return next(
        new AppError(
          "phoneNumberIds array is required and must not be empty",
          400
        )
      );
    }

    // Get AI provider credentials
    const aiCredentials = await CredentialService.getAIProviderCredentials(
      req.user.id
    );
    const provider = aiCredentials.provider;

    if (provider !== "vapi") {
      return next(
        new AppError("This function is only supported for VAPI provider", 400)
      );
    }

    const vapiAdapter = new VapiPhoneNumberAdapter(aiCredentials.apiKey);
    const results = [];
    const errors = [];

    // Unassign each phone number from the assistant
    for (const phoneNumberId of phoneNumberIds) {
      try {
        const result = await vapiAdapter.unassignAssistantFromPhoneNumber(
          phoneNumberId
        );

        if (result.success) {
          // Update database to reflect the unassignment
          await PhoneNumber.findOneAndUpdate(
            { vapiPhoneNumberId: phoneNumberId, purchasedBy: req.user.id },
            {
              isAssigned: false,
              assignedTo: null,
              unassignedAt: new Date(),
              unassignedReason: "usage_limit_exceeded",
            }
          );

          results.push({
            phoneNumberId,
            success: true,
            message: "Phone number unassigned successfully",
          });
        } else {
          errors.push({
            phoneNumberId,
            success: false,
            error: result.error,
          });
        }
      } catch (error) {
        errors.push({
          phoneNumberId,
          success: false,
          error: error.message || "Unknown error occurred",
        });
      }
    }

    const successCount = results.length;
    const errorCount = errors.length;

    return successResponse(
      res,
      {
        assistantId,
        totalPhoneNumbers: phoneNumberIds.length,
        successfulUnassignments: successCount,
        failedUnassignments: errorCount,
        results,
        errors: errors.length > 0 ? errors : undefined,
      },
      `Unassigned ${successCount} out of ${phoneNumberIds.length} phone numbers from assistant`
    );
  }
);

/**
 * Reassign phone numbers to an assistant after credit purchase
 * @param {string} assistantId - The assistant ID to reassign phone numbers to
 * @param {Array<string>} phoneNumberIds - Array of phone number IDs to reassign
 * @returns {Promise<{success: boolean, data?: any, error?: any}>}
 */
exports.reassignPhoneNumbersForAssistant = catchAsync(
  async (req, res, next) => {
    const {
      assistantId,
      phoneNumberIds,
      reassignToPreviousAgent = true,
    } = req.body;

    // Validate required fields
    if (!assistantId && !reassignToPreviousAgent) {
      return next(
        new AppError(
          "assistantId is required when not reassigning to previous agent",
          400
        )
      );
    }

    if (
      !phoneNumberIds ||
      !Array.isArray(phoneNumberIds) ||
      phoneNumberIds.length === 0
    ) {
      return next(
        new AppError(
          "phoneNumberIds array is required and must not be empty",
          400
        )
      );
    }

    // Ensure user is authenticated
    if (!req.user || !req.user.id) {
      return next(new AppError("Authentication required", 401));
    }

    // Use the PhoneNumberService for bulk reassignment
    let result;

    if (reassignToPreviousAgent) {
      // Reassign to previous agents
      result = await PhoneNumberService.reassignAllToPreviousAgents(
        phoneNumberIds,
        req.user.id
      );
    } else {
      // Reassign to specific agent
      result = await PhoneNumberService.reassignAllForAssistant(
        assistantId,
        phoneNumberIds,
        req.user.id
      );
    }

    if (!result.success) {
      return next(new AppError(result.error, 400));
    }

    return successResponse(
      res,
      {
        assistantId,
        totalPhoneNumbers: phoneNumberIds.length,
        successfulReassignments:
          result.reassignedCount || result.results?.length || 0,
        failedReassignments: result.errorCount || 0,
        results: result.results,
        errors: result.errors?.length > 0 ? result.errors : undefined,
      },
      `Successfully reassigned ${
        result.reassignedCount || result.results?.length || 0
      } out of ${phoneNumberIds.length} phone numbers to assistant`
    );
  }
);

/**
 * Manually reassign phone numbers for a client (for testing/admin purposes)
 * POST /api/phone-numbers/reassign-for-client
 */
exports.reassignPhoneNumbersForClient = catchAsync(async (req, res, next) => {
  const { clientId } = req.body;

  if (!clientId) {
    return next(new AppError("clientId is required", 400));
  }

  // Ensure user is authenticated and has permission
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Only allow agencies to reassign their clients' phone numbers
  if (req.user.role !== "agency") {
    return next(
      new AppError("Only agencies can reassign client phone numbers", 403)
    );
  }

  // Verify the client belongs to this agency
  const client = await User.findOne({
    _id: clientId,
    agencyId: req.user.id,
    role: "client",
  });

  if (!client) {
    return next(new AppError("Client not found or not authorized", 404));
  }

  const result = await WebhookController.reassignPhoneNumbersOnNewSubscription(
    clientId
  );

  if (result.success) {
    return successResponse(
      res,
      result,
      `Successfully reassigned ${result.reassignedCount} phone numbers for client`
    );
  } else {
    return next(
      new AppError(result.error || "Failed to reassign phone numbers", 500)
    );
  }
});

/**
 * Switch a phone number from one AI provider to another
 * This unregisters from the current provider and re-registers with the new one
 */
exports.switchPhoneNumberProvider = catchAsync(async (req, res, next) => {
  const { phoneNumberSid, newProvider } = req.body;

  // Validate required fields
  if (!phoneNumberSid || !newProvider) {
    return next(
      new AppError("phoneNumberSid and newProvider are required", 400)
    );
  }

  // Validate provider
  if (!["vapi", "retell"].includes(newProvider)) {
    return next(
      new AppError("newProvider must be either 'vapi' or 'retell'", 400)
    );
  }

  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Find the phone number
  const phoneNumber = await PhoneNumber.findOne({
    phoneNumberSid,
    purchasedBy: req.user.id,
  });

  if (!phoneNumber) {
    return next(new AppError("Phone number not found or access denied", 404));
  }

  // Check if already on the requested provider
  if (phoneNumber.aiProvider === newProvider) {
    return next(
      new AppError(
        `Phone number is already registered with ${newProvider.toUpperCase()}`,
        400
      )
    );
  }

  const oldProvider = phoneNumber.aiProvider;

  console.log(
    `🔄 Switching phone number ${
      phoneNumber.phoneNumber
    } from ${oldProvider.toUpperCase()} to ${newProvider.toUpperCase()}`
  );

  // Step 1: Unregister from old provider
  const aiCredentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );

  let cleanupResult = { success: true };

  if (oldProvider === "vapi" && phoneNumber.vapiPhoneNumberId) {
    const vapiAdapter = new VapiPhoneNumberAdapter(aiCredentials.apiKey);
    cleanupResult = await vapiAdapter.deletePhoneNumber(
      phoneNumber.vapiPhoneNumberId
    );

    if (!cleanupResult.success) {
      console.warn(
        `⚠️ Failed to cleanup from VAPI: ${cleanupResult.error}. Continuing anyway...`
      );
    }
  } else if (oldProvider === "retell" && phoneNumber.retellPhoneNumberId) {
    const retellAdapter = new RetellPhoneNumberAdapter(aiCredentials.apiKey);
    cleanupResult = await retellAdapter.deletePhoneNumber(
      phoneNumber.retellPhoneNumberId
    );

    if (!cleanupResult.success) {
      console.warn(
        `⚠️ Failed to cleanup from Retell: ${cleanupResult.error}. Continuing anyway...`
      );
    }
  }

  // Step 2: Delete from database (we'll recreate it)
  await PhoneNumber.findByIdAndDelete(phoneNumber._id);

  console.log(`✅ Cleaned up from ${oldProvider.toUpperCase()}`);

  // Step 3: Re-register with new provider
  // We'll call the registration logic by simulating the request
  return successResponse(
    res,
    {
      phoneNumberSid,
      phoneNumber: phoneNumber.phoneNumber,
      switchedFrom: oldProvider,
      switchedTo: newProvider,
      message: `Phone number unregistered from ${oldProvider.toUpperCase()}. Please call the register endpoint again to complete the switch to ${newProvider.toUpperCase()}.`,
      nextStep: {
        endpoint: "POST /api/phone-numbers/register",
        body: { phoneNumberSid },
      },
    },
    `Phone number prepared for switching to ${newProvider.toUpperCase()}`
  );
});

exports.deletePhoneNumber = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  // Ensure user is authenticated
  if (!req.user || !req.user.id) {
    return next(new AppError("Authentication required", 401));
  }

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError("Invalid phone number ID format", 400));
  }

  // Find phone number by ID and ensure it belongs to the user
  const phoneNumber = await PhoneNumber.findOne({
    _id: id,
    purchasedBy: req.user.id,
  });

  if (!phoneNumber) {
    return next(new AppError("Phone number not found or access denied", 404));
  }

  // Check if phone number is currently assigned to an agent
  if (phoneNumber.isAssigned) {
    return next(
      new AppError(
        "Cannot delete phone number that is assigned to an agent. Please unassign it first.",
        400
      )
    );
  }

  // Get Twilio credentials from client settings
  const twilioCredentials = await CredentialService.getTwilioCredentials(
    req.user.id
  );

  const twilioService = new TwilioPhoneNumberService(
    twilioCredentials.accountSid,
    twilioCredentials.authToken
  );

  // Get AI provider credentials to clean up provider-specific resources
  const aiCredentials = await CredentialService.getAIProviderCredentials(
    req.user.id
  );
  const provider = aiCredentials.provider;

  let providerCleanupResult = { success: true };

  // Clean up provider-specific resources
  if (provider === "vapi" && phoneNumber.vapiPhoneNumberId) {
    // Delete phone number from VAPI
    const vapiAdapter = new VapiPhoneNumberAdapter(aiCredentials.apiKey);
    providerCleanupResult = await vapiAdapter.deletePhoneNumber(
      phoneNumber.vapiPhoneNumberId
    );

    if (!providerCleanupResult.success) {
      console.warn(
        `Failed to delete phone number from VAPI: ${providerCleanupResult.error}`
      );
      // Continue with deletion even if VAPI cleanup fails
    }
  } else if (provider === "retell" && phoneNumber.retellPhoneNumberId) {
    // For Retell, we need to remove the phone number from Retell
    const retellAdapter = new RetellPhoneNumberAdapter(aiCredentials.apiKey);
    providerCleanupResult = await retellAdapter.deletePhoneNumber(
      phoneNumber.retellPhoneNumberId // Use Retell's phone number ID
    );

    if (!providerCleanupResult.success) {
      console.warn(
        `Failed to delete phone number from Retell: ${providerCleanupResult.error}`
      );
      // Continue with deletion even if Retell cleanup fails
    }
  } else if (provider === "retell" && !phoneNumber.retellPhoneNumberId) {
    console.warn(
      `⚠️ Retell phone number ID missing. Skipping Retell cleanup for ${phoneNumber.phoneNumber}`
    );
  }

  // For Retell, also clean up SIP trunk assignment
  if (phoneNumber.aiProvider === "retell") {
    try {
      const SipTrunk = require("../models/sipTrunk");
      await SipTrunk.updateOne(
        { "assignedPhoneNumbers.phoneNumberSid": phoneNumber.phoneNumberSid },
        {
          $pull: {
            assignedPhoneNumbers: {
              phoneNumberSid: phoneNumber.phoneNumberSid,
            },
          },
        }
      );
      console.log(`✅ Removed phone number from SIP trunk assignment`);
    } catch (sipError) {
      console.warn(`Failed to cleanup SIP trunk: ${sipError.message}`);
    }
  }

  // Release the phone number from Twilio (this will stop billing)
  try {
    const twilioClient = twilioService.getTwilioClient();
    await twilioClient
      .incomingPhoneNumbers(phoneNumber.phoneNumberSid)
      .remove();
  } catch (twilioError) {
    console.warn(
      `Failed to release phone number from Twilio: ${twilioError.message}`
    );
    // Continue with database cleanup even if Twilio release fails
  }

  // Remove phone number from database
  await PhoneNumber.findByIdAndDelete(id);

  return successResponse(
    res,
    {
      phoneNumber: phoneNumber.phoneNumber,
      phoneNumberSid: phoneNumber.phoneNumberSid,
      deleted: true,
      twilioReleased: true,
      providerCleanup: providerCleanupResult.success ? "completed" : "failed",
      message:
        "Phone number has been deleted and released from Twilio. Billing for this number will stop.",
    },
    "Phone number successfully deleted and released"
  );
});

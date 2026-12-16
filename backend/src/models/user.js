const mongoose = require("mongoose");

const USER_ROLES = ["admin", "agency", "whitelabel", "client"];

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phoneNumber: {
      type: String,
      trim: true,
      default: null,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    // Profile information (captured during registration)
    firstName: {
      type: String,
      trim: true,
      default: null,
    },
    lastName: {
      type: String,
      trim: true,
      default: null,
    },
    country: {
      type: String,
      trim: true,
      default: null,
    },
    voiceAIStage: {
      type: String,
      enum: ["starting", "building", "almost-ready", "live", "crushing", null],
      default: null,
    },
    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: function () {
        return this.role === "client";
      },
    },
    // GHL Location ID for clients
    locationId: {
      type: String,
      required: function () {
        return this.role === "client";
      },
      trim: true,
    },
    agentProvider: {
      type: String,
      required: function () {
        return this.role === "client";
      },
      enum: ["vapi", "retell"],
    },
    // Selected calendar for booking/availability (client)
    calendarId: {
      type: String,
      required: false,
      trim: true,
    },
    // Booking tag to apply on appointments (client)
    bookingTag: {
      type: String,
      required: false,
      trim: true,
      maxlength: 100,
    },
    // Custom domain for agency branding (multi-tenant support)
    customDomain: {
      type: String,
      unique: true,
      sparse: true, // Allows multiple null values
      lowercase: true,
      trim: true,
      required: function () {
        return this.role === "agency";
      },
    },
    // Custom domain connected by agency (only one allowed)
    connectedDomain: {
      type: String,
      unique: true,
      sparse: true, // Allows multiple null values
      lowercase: true,
      trim: true,
      // No required function - this is optional
    },
    // Domain connection details for custom domain
    domainConnection: {
      status: {
        type: String,
        enum: ["pending", "active", "error"],
        default: "pending",
      },
      dnsInstructions: {
        type: {
          type: String,
          enum: ["A", "CNAME"],
        },
        name: String,
        value: String,
      },
      connectedAt: {
        type: Date,
        default: Date.now,
      },
      lastVerified: {
        type: Date,
        default: Date.now,
      },
    },
    // Active domain type (platform or custom)
    activeDomainType: {
      type: String,
      enum: ["platform", "custom"],
      default: "platform",
    },
    // Agency-specific settings (configured after registration)
    agencySettings: {
      selectedProvider: {
        type: String,
        enum: ["vapi", "retell"],
        default: null,
      },
      apiKeys: {
        vapiApiKey: { type: String, default: null },
        retellApiKey: { type: String, default: null },
        retellWebhookSecret: { type: String, default: null },
      },
      isConfigured: { type: Boolean, default: false },
      // ElevenLabs integration setting
      elevenLabsEnabled: { type: Boolean, default: false },
      // Retell SIP trunk organization URL (whitelabel)
      retellSipUrl: { type: String, default: null },
      // Agency branding settings
      branding: {
        companyName: { type: String, default: null },
        logo: { type: String, default: null },
        primaryColor: { type: String, default: "#0ea6e9" },
        secondaryColor: { type: String, default: "#1F2937" },
        theme: { type: String, enum: ["light", "dark"], default: "light" },
        // Additional whitelabel settings
        favicon: { type: String, default: null },
        websiteTitle: { type: String, default: null },
        websiteDescription: { type: String, default: null },

        customCss: { type: String, default: null },
      },
      // Email settings for agency-branded emails
      emailSettings: {
        // Email provider configuration
        provider: {
          type: String,
          enum: ["sendgrid", "mailgun", "gmail", "smtp", null],
          default: null,
        },
        apiKey: {
          type: String,
          default: null,
          select: false, // Hide by default for security
        },
        // Mailgun specific
        mailgunDomain: {
          type: String,
          default: null,
        },
        // Gmail/Google SMTP specific
        gmailEmail: {
          type: String,
          default: null,
        },
        gmailAppPassword: {
          type: String,
          default: null,
          select: false, // Hide by default for security
        },
        // Custom SMTP specific
        smtp: {
          host: { type: String, default: null },
          port: { type: Number, default: null },
          secure: { type: Boolean, default: true }, // true for SSL (465), false for TLS (587)
          username: { type: String, default: null },
          password: {
            type: String,
            default: null,
            select: false, // Hide by default for security
          },
        },
        // Sender configuration
        fromEmail: {
          type: String,
          default: null,
        },
        fromName: {
          type: String,
          default: null,
        },
        replyTo: {
          type: String,
          default: null,
        },
        // Email branding
        branding: {
          logoUrl: { type: String, default: null },
          primaryColor: { type: String, default: "#4F46E5" },
          secondaryColor: { type: String, default: "#10B981" },
          footerText: { type: String, default: null },
          companyName: { type: String, default: null },
          website: { type: String, default: null },
          supportEmail: { type: String, default: null },
        },
        // Status
        isConfigured: { type: Boolean, default: false },
        lastTestedAt: { type: Date, default: null },
        testStatus: {
          type: String,
          enum: ["success", "failed", null],
          default: null,
        },
      },
    },
    // Admin-specific settings (configured after registration)
    adminSettings: {
      // Email settings for platform emails
      emailSettings: {
        // Email provider configuration
        provider: {
          type: String,
          enum: ["sendgrid", "mailgun", "gmail", "smtp", null],
          default: null,
        },
        apiKey: {
          type: String,
          default: null,
          select: false, // Hide by default for security
        },
        // Mailgun specific
        mailgunDomain: {
          type: String,
          default: null,
        },
        // Gmail/Google SMTP specific
        gmailEmail: {
          type: String,
          default: null,
        },
        gmailAppPassword: {
          type: String,
          default: null,
          select: false, // Hide by default for security
        },
        // Custom SMTP specific
        smtp: {
          host: { type: String, default: null },
          port: { type: Number, default: null },
          secure: { type: Boolean, default: true }, // true for SSL (465), false for TLS (587)
          username: { type: String, default: null },
          password: {
            type: String,
            default: null,
            select: false, // Hide by default for security
          },
        },
        // Sender configuration
        fromEmail: {
          type: String,
          default: null,
        },
        fromName: {
          type: String,
          default: null,
        },
        replyTo: {
          type: String,
          default: null,
        },
        // Email branding
        branding: {
          logoUrl: { type: String, default: null },
          primaryColor: { type: String, default: "#4F46E5" },
          secondaryColor: { type: String, default: "#10B981" },
          footerText: { type: String, default: null },
          companyName: { type: String, default: null },
          website: { type: String, default: null },
          supportEmail: { type: String, default: null },
        },
        // Status
        isConfigured: { type: Boolean, default: false },
        lastTestedAt: { type: Date, default: null },
        testStatus: {
          type: String,
          enum: ["success", "failed", null],
          default: null,
        },
      },
      // Webhook settings for user signup notifications
      webhookSettings: {
        enabled: { type: Boolean, default: false },
        url: { type: String, default: null, trim: true },
        secret: {
          type: String,
          default: null,
          select: false, // Hide by default for security
        },
        lastTriggeredAt: { type: Date, default: null },
        lastTriggeredStatus: {
          type: String,
          enum: ["success", "failed", null],
          default: null,
        },
        lastTriggeredError: { type: String, default: null },
      },
    },
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            // Client-specific settings
    clientSettings: {
      // Twilio credentials for client-level telephony
      twilioCredentials: {
        accountSid: { type: String, default: null },
        authToken: { type: String, default: null },
      },
      // Whether client finished initial setup
      isConfigured: { type: Boolean, default: false },
      // Client preferences and configuration
      preferences: {
        notifications: {
          email: { type: Boolean, default: true },
          sms: { type: Boolean, default: false },
          push: { type: Boolean, default: true },
        },
        theme: {
          type: String,
          enum: ["light", "dark", "auto"],
          default: "auto",
        },
        language: {
          type: String,
          default: "en",
        },
        timezone: {
          type: String,
          default: "UTC",
        },
      },
      // Client usage tracking
      usage: {
        totalCalls: { type: Number, default: 0 },
        totalMinutes: { type: Number, default: 0 },
        lastActivity: { type: Date, default: Date.now },
      },
    },
    // ✅ Add credits field for all users
    credits: {
      balance: { type: Number, default: 0 },
      totalPurchased: { type: Number, default: 0 },
      totalUsed: { type: Number, default: 0 },
      lastUpdated: { type: Date, default: Date.now },
      // Auto-recharge settings
      autoRecharge: {
        enabled: { type: Boolean, default: false },
        threshold: { type: Number, default: 0 }, // Minutes threshold (e.g., 10 minutes)
        rechargeAmount: { type: Number, default: 0 }, // Dollar amount to charge (e.g., 50 for $50)
        lastRechargeAt: { type: Date, default: null }, // Prevent multiple rapid recharges
      },
    },
    // User status and verification
    isActive: {
      type: Boolean,
      default: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationToken: {
      type: String,
      default: null,
    },
    emailVerificationExpires: {
      type: Date,
      default: null,
    },
    lastVerificationEmailSent: {
      type: Date,
      default: null,
    },
    passwordResetToken: {
      type: String,
      default: null,
    },
    passwordResetExpires: {
      type: Date,
      default: null,
    },
    // Client invitation token (for setting password)
    invitationToken: {
      type: String,
      default: null,
    },
    invitationTokenExpires: {
      type: Date,
      default: null,
    },
    // Last login tracking
    lastLogin: {
      type: Date,
      default: null,
    },
    loginCount: {
      type: Number,
      default: 0,
    },
    // Account creation and update timestamps
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    // Stripe Connect fields
    stripeAccountId: {
      type: String,
      default: null,
    },
    stripeAccountStatus: {
      type: String,
      enum: ["pending", "restricted", "enabled", "rejected"],
      default: null,
    },
    stripeOnboardingCompleted: {
      type: Boolean,
      default: false,
    },
    stripeChargesEnabled: {
      type: Boolean,
      default: false,
    },
    stripePayoutsEnabled: {
      type: Boolean,
      default: false,
    },
    // OAuth state management - THESE WERE MISSING!
    stripeOAuthState: {
      type: String,
      default: null,
    },
    stripeOAuthStateExpiry: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for better query performance
userSchema.index({ role: 1 });
userSchema.index({ agencyId: 1 });
userSchema.index({ locationId: 1 });
userSchema.index({ calendarId: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ emailVerified: 1 });

// Virtual for user ID
userSchema.virtual("id").get(function () {
  return this._id.toHexString();
});

// Ensure virtual fields are serialized
userSchema.set("toJSON", {
  virtuals: true,
});

// Pre-save middleware to update timestamps
userSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

// Pre-save middleware to hash password (if modified)
userSchema.pre("save", async function (next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified("passwordHash")) return next();

  try {
    const bcrypt = require("bcryptjs");
    const saltRounds = 10;
    this.passwordHash = await bcrypt.hash(this.passwordHash, saltRounds);
    next();
  } catch (error) {
    next(error);
  }
});

// Instance method to check password
userSchema.methods.comparePassword = async function (candidatePassword) {
  const bcrypt = require("bcryptjs");
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Static method to find users by role
userSchema.statics.findByRole = function (role) {
  return this.find({ role, isActive: true });
};

// Static method to find clients by agency
userSchema.statics.findClientsByAgency = function (agencyId) {
  return this.find({ role: "client", agencyId, isActive: true });
};

// Static method to find clients by location
userSchema.statics.findClientsByLocation = function (locationId) {
  return this.find({ role: "client", locationId, isActive: true });
};

module.exports = mongoose.model("User", userSchema);

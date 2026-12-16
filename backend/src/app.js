const express = require("express");
const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");
const { successResponse } = require("./utils/response");
const { sanitizeRequestBody } = require("./utils/sanitizer");
const webhooksRouter = require("./routes/webhooks");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const ghlRouter = require("./routes/ghl");

const app = express();

// Ensure upload directories exist on startup
const uploadsDir = path.join(__dirname, "../uploads");
const uploadsPublicDir = path.join(__dirname, "../uploads/public");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

if (!fs.existsSync(uploadsPublicDir)) {
  fs.mkdirSync(uploadsPublicDir, { recursive: true });
}

/** 1) CORS FIRST (before helmet, routes, etc.) */
const corsOptionsDelegate = (req, callback) => {
  const origin = req.header("Origin");
  // Allow all origins by echoing back whatever Origin was sent.
  // This is required if you use credentials.
  const options = {
    origin: !!origin, // echo origin if present
    credentials: true, // allow cookies/Authorization across origins
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Frontend-Domain",
      "X-Requested-With",
      "Accept",
      "Origin",
    ],
    exposedHeaders: ["Content-Length", "X-Requested-With"],
    optionsSuccessStatus: 200,
  };
  callback(null, options);
};

app.use(cors(corsOptionsDelegate));
app.options("*", cors(corsOptionsDelegate)); // handle all preflights
// Security middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  })
);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many requests from this IP, please try again later.",
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiting to all routes
// app.use(limiter);

// Stricter rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: {
    success: false,
    error: {
      code: "AUTH_RATE_LIMIT_EXCEEDED",
      message: "Too many authentication attempts, please try again later.",
    },
  },
});

// Register webhook routes before JSON body parser to ensure raw body for Stripe
app.use("/api/webhooks", webhooksRouter);

app.use(express.json({ limit: "2mb" }));

// Input sanitization middleware (apply to all routes except webhooks)
app.use((req, res, next) => {
  // Skip sanitization for webhook routes (they need raw data)
  if (req.path.startsWith("/api/webhooks")) {
    return next();
  }
  sanitizeRequestBody(req, res, next);
});

// Health check
app.get("/health", (req, res) => {
  return successResponse(res, { status: "ok" }, "Server is healthy");
});

// CORS configuration for multi-tenant setup

// Multi-tenant detection middleware - only for non-auth routes

const authRouter = require("./routes/auth");
const agentsRouter = require("./routes/agents");
const phoneNumbersRouter = require("./routes/phoneNumbers");
const functionsRouter = require("./routes/functions");
const knowledgeBasesRouter = require("./routes/knowledgeBases");
const callLogsRouter = require("./routes/callLogs");
const filesRouter = require("./routes/files");
const agencyRouter = require("./routes/agency");
const clientRouter = require("./routes/client");
const stripeRouter = require("./routes/stripe");
const clientPlanRouter = require("./routes/clientPlan");
const agencyPlanRouter = require("./routes/agencyPlan");
const subscriptionRouter = require("./routes/subscription");
const AdminRouter = require("./routes/admin");
const callListRouter = require("./routes/callList");
const usageRouter = require("./routes/usage");
const creditPurchasesRouter = require("./routes/creditPurchases");
const usageEnforcementRouter = require("./routes/usageEnforcement");
const domainsRouter = require("./routes/domains");
const analyticsRouter = require("./routes/analytics");
const modelsRoutes = require("./routes/models");
const retellRouter = require("./routes/retell");
const teamMemberRouter = require("./routes/teamMember");
const googleCalendarRouter = require("./routes/googleCalendar");
const emailSettingsRouter = require("./routes/emailSettings");
const structuredOutputsRouter = require("./routes/structuredOutputs");

// Register webhook routes first (before JSON parsing middleware)

// Serve static files from uploads/public directory
app.use("/public", express.static(path.join(__dirname, "../uploads/public")));

// Register resource routes
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/agents", agentsRouter);
app.use("/api/v1/phone-numbers", phoneNumbersRouter);
app.use("/api/v1/functions", functionsRouter);
app.use("/api/v1/knowledge-bases", knowledgeBasesRouter);
app.use("/api/v1/call-logs", callLogsRouter);
app.use("/api/v1/files", filesRouter);
app.use("/api/v1/agency", agencyRouter);
app.use("/api/v1/client", clientRouter);
app.use("/api/v1/stripe", stripeRouter);
app.use("/api/v1/client-plans", clientPlanRouter);
app.use("/api/v1/agency-plans", agencyPlanRouter);
app.use("/api/v1/subscriptions", subscriptionRouter);
app.use("/api/v1/admin", AdminRouter);
app.use("/api/v1/call-list", callListRouter);
app.use("/api/v1/usage", usageRouter);
app.use("/api/v1/credits", creditPurchasesRouter);
app.use("/api/v1/usage-enforcement", usageEnforcementRouter);
app.use("/api/v1/domains", domainsRouter);
app.use("/api/v1/analytics", analyticsRouter);
app.use("/api/v1/models", modelsRoutes);
app.use("/api/v1/go", ghlRouter);
app.use("/api/v1/retell", retellRouter);
app.use("/api/v1/team-members", teamMemberRouter);
app.use("/api/v1/google-calendar", googleCalendarRouter);
app.use("/api/v1/agency/email-settings", emailSettingsRouter);
app.use("/api/v1/structured-outputs", structuredOutputsRouter);

// 404 handler
app.use(notFoundHandler);

// Global error handler
app.use(errorHandler);

module.exports = app;

const User = require("../models/user");
const VercelService = require("../services/vercelService");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { successResponse } = require("../utils/response");
const dns = require("dns").promises;

/**
 * Connect a domain to the agency's Vercel project
 * POST /api/v1/domains/connect
 */
exports.connectDomain = catchAsync(async (req, res, next) => {
  const { domain } = req.body;
  const userId = req.user.id;

  if (!domain) {
    return next(new AppError("Domain is required", 400));
  }

  // Validate domain format - more strict validation
  const domainRegex =
    /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!domainRegex.test(domain)) {
    return next(new AppError("Invalid domain format", 400));
  }

  // Only allow agencies to connect domains
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Check if agency already has a connected domain
  if (agency.connectedDomain) {
    return next(
      new AppError(
        "You already have a connected domain. Please disconnect it first.",
        409
      )
    );
  }

  try {
    // Add domain to Vercel project
    const vercelResult = await VercelService.addDomainWithDNS(domain);

    // Set the connected domain and connection details
    agency.connectedDomain = domain;
    agency.domainConnection = {
      status: "pending",
      dnsInstructions: vercelResult.instructions,
      connectedAt: new Date(),
      lastVerified: new Date(),
    };
    agency.activeDomainType = "custom";
    await agency.save();

    return successResponse(
      res,
      {
        domain: domain,
        status: "pending",
        dnsInstructions: vercelResult.instructions,
        message:
          "Domain added successfully. Please configure your DNS settings.",
      },
      "Domain connected successfully"
    );
  } catch (error) {
    return next(
      new AppError(`Failed to connect domain: ${error.message}`, 500)
    );
  }
});

/**
 * Get status of a connected domain
 * GET /api/v1/domains/status/:domain
 */
exports.getDomainStatus = catchAsync(async (req, res, next) => {
  const { domain } = req.params;
  const userId = req.user.id;

  if (!domain) {
    return next(new AppError("Domain is required", 400));
  }

  // Only allow agencies to check domain status
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Check if this is the agency's connected domain
  if (agency.connectedDomain !== domain) {
    return next(
      new AppError("Domain not found in your connected domains", 404)
    );
  }

  try {
    // Check if domain is properly configured in DNS
    const isRoot = VercelService.isRootDomain(domain);
    let dnsConfigured = false;

    if (isRoot) {
      // For root domains, check A record
      try {
        const addresses = await dns.resolve4(domain);
        dnsConfigured = addresses.length > 0;
      } catch (error) {
        dnsConfigured = false;
      }
    } else {
      // For subdomains, check CNAME record
      try {
        const cnameRecords = await dns.resolveCname(domain);
        dnsConfigured = cnameRecords.length > 0;
      } catch (error) {
        dnsConfigured = false;
      }
    }

    // Update domain status
    const newStatus = dnsConfigured ? "active" : "pending";
    if (agency.domainConnection.status !== newStatus) {
      agency.domainConnection.status = newStatus;
      agency.domainConnection.lastVerified = new Date();
      await agency.save();
    }

    return successResponse(
      res,
      {
        domain: domain,
        status: agency.domainConnection.status,
        dnsConfigured: dnsConfigured,
        dnsInstructions: agency.domainConnection.dnsInstructions,
        connectedAt: agency.domainConnection.connectedAt,
        lastVerified: agency.domainConnection.lastVerified,
      },
      "Domain status retrieved successfully"
    );
  } catch (error) {
    return next(
      new AppError(`Failed to check domain status: ${error.message}`, 500)
    );
  }
});

/**
 * Verify a domain for the agency's Vercel project
 * POST /api/v1/domains/verify
 */
exports.verifyDomain = catchAsync(async (req, res, next) => {
  const { domain, slug } = req.body;
  const userId = req.user.id;

  if (!domain) {
    return next(new AppError("Domain is required", 400));
  }

  // Validate domain format
  const domainRegex =
    /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!domainRegex.test(domain)) {
    return next(new AppError("Invalid domain format", 400));
  }

  // Only allow agencies to verify domains
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Check if this is the agency's connected domain
  if (agency.connectedDomain !== domain) {
    return next(
      new AppError("Domain not found in your connected domains", 404)
    );
  }

  try {
    // Get domain configuration to check if it's properly configured
    const config = await VercelService.getDomainConfig(domain);
    const isConfigured = !config.misconfigured;

    // Update domain connection status based on configuration
    if (isConfigured) {
      agency.domainConnection.status = "active";
      agency.domainConnection.lastVerified = new Date();
      await agency.save();
    }

    return successResponse(
      res,
      {
        domain: domain,
        isConfigured: isConfigured,
        misconfigured: config.misconfigured || false,
        status: isConfigured ? "active" : "pending",
        config: config,
      },
      isConfigured
        ? "Domain is properly configured"
        : "Domain configuration needs attention"
    );
  } catch (error) {
    return next(new AppError(`Failed to verify domain: ${error.message}`, 400));
  }
});

/**
 * Disconnect a domain from the agency's Vercel project
 * DELETE /api/v1/domains/disconnect/:domain
 */
exports.disconnectDomain = catchAsync(async (req, res, next) => {
  const { domain } = req.params;
  const userId = req.user.id;

  if (!domain) {
    return next(new AppError("Domain is required", 400));
  }

  // Only allow agencies to disconnect domains
  const agency = await User.findOne({ _id: userId, role: "agency" });
  console.log("agency", agency);

  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Check if this is the agency's connected domain
  if (agency.connectedDomain !== domain) {
    return next(
      new AppError("Domain not found in your connected domains", 404)
    );
  }

  try {
    // Remove domain from Vercel project
    await VercelService.removeDomain(domain);
    console.log("removed from vercel");

    // Clear the connected domain and reset to platform domain
    agency.connectedDomain = null;
    agency.domainConnection = null;
    agency.activeDomainType = "platform";
    await agency.save();

    return successResponse(
      res,
      {
        domain: domain,
        message: "Domain disconnected successfully",
      },
      "Domain disconnected successfully"
    );
  } catch (error) {
    return next(
      new AppError(`Failed to disconnect domain: ${error.message}`, 500)
    );
  }
});

/**
 * List all connected domains for the agency
 * GET /api/v1/domains
 */
exports.listDomains = catchAsync(async (req, res, next) => {
  const userId = req.user.id;

  // Only allow agencies to list domains
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Return current domain information
  const domainInfo = agency.connectedDomain
    ? {
        domain: agency.connectedDomain,
        status: agency.domainConnection?.status || "pending",
        connectedAt: agency.domainConnection?.connectedAt,
        lastVerified: agency.domainConnection?.lastVerified,
        dnsInstructions: agency.domainConnection?.dnsInstructions,
      }
    : null;

  return successResponse(
    res,
    {
      currentDomain: domainInfo,
      activeDomainType: agency.activeDomainType,
      platformDomain: agency.customDomain,
      hasCustomDomain: !!agency.connectedDomain,
    },
    "Domain information retrieved successfully"
  );
});

/**
 * Update platform subdomain (only the subdomain part)
 * PUT /api/v1/domains/platform-subdomain
 */
exports.updatePlatformSubdomain = catchAsync(async (req, res, next) => {
  const { subdomain } = req.body;
  const userId = req.user.id;

  if (!subdomain) {
    return next(new AppError("Subdomain is required", 400));
  }

  // Validate subdomain format
  const subdomainRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
  if (!subdomainRegex.test(subdomain)) {
    return next(
      new AppError(
        "Invalid subdomain format. Use only lowercase letters, numbers, and hyphens.",
        400
      )
    );
  }

  // Only allow agencies to update subdomain
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Check if subdomain is already taken
  // Use BASE_DOMAIN for agency subdomains (e.g., demo.callbrain.io)
  const baseDomain =
    process.env.NODE_ENV === "production"
      ? process.env.BASE_DOMAIN || "callbrain.io"
      : "localhost";
  const newCustomDomain = `${subdomain}.${baseDomain}`;

  const existingUser = await User.findOne({
    customDomain: newCustomDomain,
    _id: { $ne: userId }, // Exclude current user
  });

  if (existingUser) {
    return next(
      new AppError(
        "This subdomain is already taken. Please choose a different one.",
        409
      )
    );
  }

  // Update the custom domain
  agency.customDomain = newCustomDomain;
  await agency.save();

  return successResponse(
    res,
    {
      customDomain: newCustomDomain,
      message: "Platform subdomain updated successfully",
    },
    "Platform subdomain updated successfully"
  );
});

/**
 * Get DNS configuration for a specific domain
 * GET /api/v1/domains/config/:domain
 */
exports.getDomainConfig = catchAsync(async (req, res, next) => {
  const { domain } = req.params;
  const userId = req.user.id;

  if (!domain) {
    return next(new AppError("Domain is required", 400));
  }

  // Only allow agencies to get domain config
  const agency = await User.findOne({ _id: userId, role: "agency" });
  if (!agency) {
    return next(new AppError("Agency not found", 404));
  }

  // Check if this is the agency's connected domain
  if (agency.connectedDomain !== domain) {
    return next(
      new AppError("Domain not found in your connected domains", 404)
    );
  }

  try {
    // Get DNS configuration from Vercel
    const config = await VercelService.getDomainConfig(domain);

    // Determine correct DNS instructions
    const isRoot = VercelService.isRootDomain(domain);
    let instructions = [];

    // Add A/CNAME record instruction
    if (isRoot) {
      // Root domain → must use A record
      const ipv4 = config.recommendedIPv4?.[0]?.value?.[0] || "76.76.21.21"; // Default fallback
      instructions.push({
        type: "A",
        name: "@",
        value: ipv4,
      });
    } else {
      // Subdomain → use CNAME
      const cname =
        config.recommendedCNAME?.[0]?.value || "cname.vercel-dns.com";
      const subName = domain.replace(/\.[^.]+\.[^.]+$/, ""); // Extract subdomain part
      instructions.push({
        type: "CNAME",
        name: subName,
        value: cname.replace(/\.$/, ""), // remove trailing dot
      });
    }

    // Check if there's a missing TXT record error
    if (config.misconfigured) {
      // Try to verify domain to get specific error details
      try {
        await VercelService.verifyProjectDomain(domain);
      } catch (verifyError) {
        // Check if it's a missing TXT record error
        if (
          verifyError.message &&
          verifyError.message.includes("missing required TXT Record")
        ) {
          // Extract the TXT record value from the error message
          const txtMatch = verifyError.message.match(
            /vc-domain-verify=([^"]+)/
          );
          if (txtMatch) {
            const txtValue = txtMatch[1];
            instructions.push({
              type: "TXT",
              name: "_vercel",
              value: `vc-domain-verify=${txtValue}`,
            });
          }
        }
      }
    }

    return successResponse(
      res,
      {
        domain: domain,
        instructions: instructions,
        config: config,
        isConfigured: !config.misconfigured, // Use misconfigured field to determine status
        misconfigured: config.misconfigured || false,
      },
      "Domain configuration retrieved successfully"
    );
  } catch (error) {
    // Handle specific missing TXT record error
    if (
      error.message &&
      error.message.includes("missing required TXT Record")
    ) {
      const txtMatch = error.message.match(/vc-domain-verify=([^"]+)/);
      if (txtMatch) {
        const txtValue = txtMatch[1];
        const instructions = [
          {
            type: "TXT",
            name: "_vercel",
            value: `vc-domain-verify=${txtValue}`,
          },
        ];

        return successResponse(
          res,
          {
            domain: domain,
            instructions: instructions,
            config: null,
            isConfigured: false,
            misconfigured: true,
            error: "missing_txt_record",
          },
          "Domain configuration retrieved successfully"
        );
      }
    }

    return next(
      new AppError(`Failed to get domain configuration: ${error.message}`, 500)
    );
  }
});

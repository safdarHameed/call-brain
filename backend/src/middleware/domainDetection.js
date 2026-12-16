const User = require("../models/user");
const AppError = require("../utils/AppError");

/**
 * Middleware to detect frontend domain and determine access context
 * Sets req.domainContext with:
 * - isPlatformDomain: boolean
 * - agencyDomain: string (if agency domain)
 * - agency: User object (if agency domain found)
 */
const domainDetection = async (req, res, next) => {
  try {
    // Get frontend domain from custom header
    const frontendDomain = req.headers["x-frontend-domain"];

    if (!frontendDomain) {
      // If no header, default to platform domain
      req.domainContext = {
        isPlatformDomain: true,
        agencyDomain: null,
        agency: null,
      };
      return next();
    }

    // Get platform domain (exact domain like app.callbrain.io)
    const platformDomain = (process.env.PLATFORM_DOMAIN || "app.callbrain.io")
      .toLowerCase()
      .trim();

    // Get base domain (for agency subdomains like callbrain.io)
    const baseDomain = (process.env.BASE_DOMAIN || "callbrain.io")
      .toLowerCase()
      .trim();

    // Normalize domains (remove www and convert to lowercase)
    const normalizedFrontendDomain = frontendDomain
      .replace(/^www\./, "")
      .toLowerCase();

    // Debug logging
    console.log("Domain Detection Debug:", {
      frontendDomain,
      normalizedFrontendDomain,
      platformDomain,
      baseDomain,
    });

    // Check if this is the exact platform domain
    if (normalizedFrontendDomain === platformDomain) {
      console.log(`Platform domain detected: ${normalizedFrontendDomain}`);
      req.domainContext = {
        isPlatformDomain: true,
        agencyDomain: null,
        agency: null,
      };
      return next();
    }

    // Check if it's a subdomain of base domain (e.g., demo.callbrain.io)
    if (normalizedFrontendDomain.endsWith(`.${baseDomain}`)) {
      // Look for agency with this platform subdomain
      const agency = await User.findOne({
        customDomain: normalizedFrontendDomain,
        role: "agency",
        isActive: true,
      });

      if (agency) {
        // Agency found with this platform subdomain
        console.log(`Agency found for subdomain: ${normalizedFrontendDomain}`);
        req.domainContext = {
          isPlatformDomain: false,
          agencyDomain: normalizedFrontendDomain,
          agency: agency,
        };
        return next();
      }

      // Platform subdomain but no agency found - return 404
      console.log(`No agency found for subdomain: ${normalizedFrontendDomain}`);
      return next(
        new AppError(`No agency found for domain: ${frontendDomain}`, 404)
      );
    }

    // Not a platform domain or subdomain - check for custom domain
    // Check for connected custom domain first (highest priority)
    let agency = await User.findOne({
      connectedDomain: normalizedFrontendDomain,
      role: "agency",
      isActive: true,
      activeDomainType: "custom",
    });

    // If not found as connected domain, check custom domain
    if (!agency) {
      agency = await User.findOne({
        customDomain: normalizedFrontendDomain,
        role: "agency",
        isActive: true,
      });
    }

    if (!agency) {
      // Agency domain not found in database
      return next(
        new AppError(`No agency found for domain: ${frontendDomain}`, 404)
      );
    }

    req.domainContext = {
      isPlatformDomain: false,
      agencyDomain: normalizedFrontendDomain,
      agency: agency,
    };
    next();
  } catch (error) {
    console.error("Domain detection error:", error);
    return next(new AppError("Domain detection failed", 500));
  }
};

module.exports = domainDetection;

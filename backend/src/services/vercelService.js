/**
 * Vercel Service
 * Handles adding, fetching config, and removing domains for Vercel projects using @vercel/sdk.
 * Automatically determines correct DNS instructions (A record for root, CNAME for subdomain).
 */

const AppError = require("../utils/AppError");

class VercelService {
  constructor() {
    this.apiToken = process.env.VERCEL_API_TOKEN;
    this.projectId = process.env.VERCEL_PROJECT_ID;
    this.teamId = process.env.VERCEL_TEAM_ID; // Optional for team projects

    // Don't throw error immediately - let it fail gracefully when methods are called
    if (!this.apiToken || !this.projectId) {
      console.warn(
        "Vercel API token or Project ID not configured - domain operations will fail"
      );
    }

    this.client = null; // Will be initialized lazily
  }

  /**
   * Initialize the Vercel client lazily using dynamic import
   */
  async initializeClient() {
    if (!this.apiToken || !this.projectId) {
      throw new AppError("Vercel API token or Project ID not configured", 500);
    }

    if (!this.client) {
      try {
        const { Vercel } = await import("@vercel/sdk");
        this.client = new Vercel({
          bearerToken: this.apiToken,
        });
      } catch (error) {
        throw new AppError(
          `Failed to initialize Vercel client: ${error.message}`,
          500
        );
      }
    }
    return this.client;
  }

  /**
   * Determines whether a domain is a root (apex) domain or a subdomain.
   * @param {string} domain - Domain to check (e.g., "agency1.com" or "portal.agency1.com")
   * @returns {boolean} True if root, false if subdomain
   */
  isRootDomain(domain) {
    // If the domain has only two parts (example.com), it's root/apex
    const parts = domain.split(".");
    return parts.length === 2; // e.g., "agency1.com"
  }

  /**
   * Adds a custom domain and returns DNS instructions (A or CNAME).
   * @param {string} domain - Domain to add (e.g., "portal.agency1.com")
   * @returns {Promise<Object>} Object with domain info and DNS instructions
   */
  async addDomainWithDNS(domain) {
    if (!domain) throw new AppError("Domain name is required", 400);

    try {
      const client = await this.initializeClient();

      // Step 1: Add the domain to the project
      const addResult = await client.projects.addProjectDomain({
        idOrName: this.projectId,
        teamId: this.teamId,
        requestBody: { name: domain },
      });

      // Step 2: Fetch the DNS config so we know what records to provide
      const config = await client.domains.getDomainConfig({
        domain,
        teamId: this.teamId,
      });

      // Step 3: Determine correct DNS instructions
      const isRoot = this.isRootDomain(domain);
      let instructions;

      if (isRoot) {
        // Root domain → must use A record
        const ipv4 = config.recommendedIPv4?.[0]?.value?.[0] || "76.76.21.21"; // Default fallback
        instructions = {
          type: "A",
          name: "@",
          value: ipv4,
        };
      } else {
        // Subdomain → use CNAME
        const cname =
          config.recommendedCNAME?.[0]?.value || "cname.vercel-dns.com";
        const subName = domain.replace(/\.[^.]+\.[^.]+$/, ""); // Extract subdomain part
        instructions = {
          type: "CNAME",
          name: subName,
          value: cname.replace(/\.$/, ""), // remove trailing dot
        };
      }

      return {
        success: true,
        domain,
        verified: addResult.verified || false,
        instructions, // What to tell the user to set
        raw: {
          addResult,
          config,
        },
      };
    } catch (err) {
      throw new AppError(`Failed to add domain: ${err.message}`, 500);
    }
  }

  /**
   * Verifies a domain for the Vercel project.
   * @param {string} domain - Domain to verify
   * @param {string} slug - Team slug (optional)
   * @returns {Promise<Object>} Verification result with domain info
   */
  async verifyProjectDomain(domain, slug = null) {
    if (!domain) throw new AppError("Domain name is required", 400);
    console.log("domain", domain);
    try {
      const client = await this.initializeClient();

      const result = await client.projects.verifyProjectDomain({
        idOrName: this.projectId,
        domain: domain,
        teamId: this.teamId,
      });

      return {
        success: true,
        domain: result.name,
        apexName: result.apexName,
        projectId: result.projectId,
        redirect: result.redirect,
        redirectStatusCode: result.redirectStatusCode,
        gitBranch: result.gitBranch,
        customEnvironmentId: result.customEnvironmentId,
        updatedAt: result.updatedAt,
        createdAt: result.createdAt,
        verified: result.verified,
        raw: result,
      };
    } catch (err) {
      throw new AppError(`Failed to verify domain: ${err.message}`, 400);
    }
  }

  /**
   * Fetches DNS config only (without adding).
   * @param {string} domain - Domain to check
   * @returns {Promise<Object>} Raw config from Vercel API
   */
  async getDomainConfig(domain) {
    if (!domain) throw new AppError("Domain name is required", 400);
    try {
      const client = await this.initializeClient();
      return await client.domains.getDomainConfig({
        domain,
        teamId: this.teamId,
      });
    } catch (err) {
      throw new AppError(`Failed to fetch domain config: ${err.message}`, 500);
    }
  }

  /**
   * Removes a domain from the Vercel project.
   * @param {string} domain - Domain to remove
   * @returns {Promise<Object>} API response
   */
  async removeDomain(domain) {
    if (!domain) throw new AppError("Domain name is required", 400);
    try {
      const client = await this.initializeClient();
      return await client.projects.removeProjectDomain({
        idOrName: this.projectId,
        domain,
        teamId: this.teamId,
      });
    } catch (err) {
      throw new AppError(`Failed to remove domain: ${err.message}`, 500);
    }
  }
}

module.exports = new VercelService();

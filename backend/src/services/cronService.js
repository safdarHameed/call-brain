const cron = require("node-cron");
const ClientUsage = require("../models/ClientUsage");
const UsageService = require("./usageService");

class CronService {
  /**
   * Initialize all cron jobs
   */
  static init() {
    console.log("Initializing cron jobs...");

    // Monthly usage reset - runs on the 1st of every month at 00:01
    this.scheduleMonthlyReset();

    // Daily usage check - runs every day at 06:00
    this.scheduleDailyUsageCheck();

    console.log("Cron jobs initialized successfully");
  }

  /**
   * Schedule monthly usage reset
   * Runs on the 1st of every month at 00:01
   */
  static scheduleMonthlyReset() {
    cron.schedule(
      "1 0 1 * *",
      async () => {
        console.log("Running monthly usage reset...");

        try {
          // Get the previous month's billing period
          const now = new Date();
          const previousMonth = new Date(
            now.getFullYear(),
            now.getMonth() - 1,
            1
          );
          const previousBillingPeriod = `${previousMonth.getFullYear()}-${String(
            previousMonth.getMonth() + 1
          ).padStart(2, "0")}`;

          // Reset monthly usage for the previous period
          const result = await UsageService.resetMonthlyUsage(
            previousBillingPeriod
          );

          console.log(`Monthly reset completed:`, result);

          // Create new usage records for current month if needed
          await this.createNewMonthUsageRecords();
        } catch (error) {
          console.error("Error in monthly usage reset:", error);
        }
      },
      {
        timezone: "UTC",
      }
    );

    console.log(
      "Monthly usage reset scheduled for 1st of every month at 00:01 UTC"
    );
  }

  /**
   * Schedule daily usage check
   * Runs every day at 06:00
   */
  static scheduleDailyUsageCheck() {
    cron.schedule(
      "0 6 * * *",
      async () => {
        console.log("Running daily usage check...");

        try {
          // Get all usage records that are approaching limits
          const currentPeriod = ClientUsage.getCurrentBillingPeriod();

          const usageRecords = await ClientUsage.find({
            billing_period: currentPeriod,
            is_active: true,
            status: "active",
          })
            .populate("client_id", "email")
            .populate("agency_id", "email");

          // Check for clients approaching limits (80% usage)
          for (const usage of usageRecords) {
            const summary = usage.getUsageSummary();
            const usagePercentage =
              (summary.total.used / summary.total.limit) * 100;

            if (usagePercentage >= 80 && usagePercentage < 100) {
              console.log(
                `Client ${
                  usage.client_id.email
                } is approaching usage limit: ${usagePercentage.toFixed(1)}%`
              );
              // TODO: Send notification to client/agency
            }

            if (usagePercentage >= 100) {
              console.log(
                `Client ${
                  usage.client_id.email
                } has exceeded usage limit: ${usagePercentage.toFixed(1)}%`
              );
              // TODO: Send notification to client/agency
            }
          }

          console.log(
            `Daily usage check completed for ${usageRecords.length} clients`
          );
        } catch (error) {
          console.error("Error in daily usage check:", error);
        }
      },
      {
        timezone: "UTC",
      }
    );

    console.log("Daily usage check scheduled for every day at 06:00 UTC");
  }

  /**
   * Create new usage records for the current month
   */
  static async createNewMonthUsageRecords() {
    try {
      const currentPeriod = ClientUsage.getCurrentBillingPeriod();

      // Get all active subscriptions
      const Subscription = require("../models/Subscription");
      const subscriptions = await Subscription.find({
        status: "active",
        plan_type: "client_plan",
      }).populate("client_plan_id");

      console.log(
        `Creating usage records for ${subscriptions.length} active subscriptions`
      );

      for (const subscription of subscriptions) {
        try {
          // Check if usage record already exists for this month
          const existingUsage = await ClientUsage.findOne({
            client_id: subscription.client_id,
            billing_period: currentPeriod,
          });

          if (!existingUsage) {
            // Create new usage record
            const usage = await ClientUsage.getOrCreateUsage(
              subscription.client_id,
              subscription.agency_id,
              currentPeriod
            );

            console.log(
              `Created usage record for client ${subscription.client_id} in period ${currentPeriod}`
            );
          }
        } catch (error) {
          console.error(
            `Error creating usage record for subscription ${subscription._id}:`,
            error
          );
        }
      }
    } catch (error) {
      console.error("Error creating new month usage records:", error);
    }
  }

  /**
   * Manual trigger for monthly reset (for testing)
   */
  static async triggerMonthlyReset(billingPeriod = null) {
    try {
      const period = billingPeriod || ClientUsage.getCurrentBillingPeriod();
      console.log(`Manually triggering monthly reset for period: ${period}`);

      const result = await UsageService.resetMonthlyUsage(period);
      await this.createNewMonthUsageRecords();

      return result;
    } catch (error) {
      console.error("Error in manual monthly reset:", error);
      throw error;
    }
  }

  /**
   * Manual trigger for daily usage check (for testing)
   */
  static async triggerDailyUsageCheck() {
    try {
      console.log("Manually triggering daily usage check...");

      const currentPeriod = ClientUsage.getCurrentBillingPeriod();
      const usageRecords = await ClientUsage.find({
        billing_period: currentPeriod,
        is_active: true,
      }).populate("client_id", "email");

      const results = [];

      for (const usage of usageRecords) {
        const summary = usage.getUsageSummary();
        const usagePercentage =
          summary.total.limit > 0
            ? (summary.total.used / summary.total.limit) * 100
            : 0;

        results.push({
          clientId: usage.client_id._id,
          clientEmail: usage.client_id.email,
          usagePercentage: usagePercentage.toFixed(1),
          status: usage.status,
          summary,
        });
      }

      return {
        totalClients: results.length,
        results,
      };
    } catch (error) {
      console.error("Error in manual daily usage check:", error);
      throw error;
    }
  }
}

module.exports = CronService;

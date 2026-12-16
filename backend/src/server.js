require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/mongoose");
const CronService = require("./services/cronService");

const PORT = process.env.PORT || 4000;

(async () => {
  try {
    await connectDB();

    // Initialize cron jobs
    CronService.init();

    app.listen(PORT, "0.0.0.0", () => {
      // eslint-disable-next-line no-console
      console.log(`Server running on 0.0.0.0:${PORT}`);
      console.log(`Multi-tenant mode enabled - ready for custom domains`);
    });
  } catch (err) {
    console.error("Failed to connect to MongoDB. Server not started.");
    process.exit(1);
  }
})();

const mongoose = require("mongoose");

const GhlOAuthStateSchema = new mongoose.Schema(
  {
    state: { type: String, required: true, unique: true },
    // auto-expire after 15 minutes
    expiresAt: { type: Date, required: true, index: { expires: 60 * 15 } },
  },
  { timestamps: true }
);

module.exports = mongoose.model("GhlOAuthState", GhlOAuthStateSchema);

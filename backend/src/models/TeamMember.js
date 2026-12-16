const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { Schema } = mongoose;

const teamMemberSchema = new Schema(
  {
    // The parent user (agency or client) who owns this team member
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Owner type - agency or client
    ownerType: {
      type: String,
      enum: ["agency", "client"],
      required: true,
    },
    // Team member details
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    // Access level
    accessLevel: {
      type: String,
      enum: ["admin", "developer"],
      default: "developer",
    },
    // Status
    isActive: {
      type: Boolean,
      default: true,
    },
    // Last login
    lastLogin: {
      type: Date,
    },
  },
  { timestamps: true }
);

// Compound index for unique email per owner
teamMemberSchema.index({ owner: 1, email: 1 }, { unique: true });

// Hash password before saving
teamMemberSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Method to check password
teamMemberSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Static method to check if owner has reached max members (3)
teamMemberSchema.statics.canAddMember = async function (ownerId) {
  const count = await this.countDocuments({ owner: ownerId, isActive: true });
  return count < 3;
};

// Static method to get member count
teamMemberSchema.statics.getMemberCount = async function (ownerId) {
  return await this.countDocuments({ owner: ownerId, isActive: true });
};

module.exports = mongoose.model("TeamMember", teamMemberSchema);

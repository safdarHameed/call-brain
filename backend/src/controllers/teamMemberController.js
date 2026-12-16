const TeamMember = require("../models/TeamMember");
const User = require("../models/user");
const AppError = require("../utils/AppError");
const { successResponse } = require("../utils/response");
const catchAsync = require("../utils/catchAsync");
const jwt = require("jsonwebtoken");

const MAX_TEAM_MEMBERS = 3;

/**
 * Get all team members for the authenticated user (agency or client)
 */
exports.getTeamMembers = catchAsync(async (req, res, next) => {
  const members = await TeamMember.find({
    owner: req.user._id,
    isActive: true,
  }).select("-password");

  const count = await TeamMember.getMemberCount(req.user._id);

  return successResponse(
    res,
    {
      members,
      count,
      maxMembers: MAX_TEAM_MEMBERS,
      canAddMore: count < MAX_TEAM_MEMBERS,
    },
    "Team members retrieved successfully"
  );
});

/**
 * Add a new team member
 */
exports.addTeamMember = catchAsync(async (req, res, next) => {
  const { email, name, password, accessLevel } = req.body;

  if (!email || !name || !password) {
    return next(new AppError("Email, name, and password are required", 400));
  }

  // Check if owner can add more members
  const canAdd = await TeamMember.canAddMember(req.user._id);
  if (!canAdd) {
    return next(
      new AppError(`Maximum of ${MAX_TEAM_MEMBERS} team members allowed`, 400)
    );
  }

  // Check if email already exists for this owner
  const existingMember = await TeamMember.findOne({
    owner: req.user._id,
    email: email.toLowerCase(),
  });

  if (existingMember) {
    return next(
      new AppError("A team member with this email already exists", 400)
    );
  }

  // Check if email is already a registered user
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    return next(
      new AppError("This email is already registered as a user", 400)
    );
  }

  // Determine owner type
  const ownerType = req.user.role === "agency" ? "agency" : "client";

  // Create team member
  const member = await TeamMember.create({
    owner: req.user._id,
    ownerType,
    email: email.toLowerCase(),
    name,
    password,
    accessLevel: accessLevel || "developer",
  });

  // Remove password from response
  const memberResponse = member.toObject();
  delete memberResponse.password;

  return successResponse(
    res,
    memberResponse,
    "Team member added successfully",
    201
  );
});

/**
 * Update a team member
 */
exports.updateTeamMember = catchAsync(async (req, res, next) => {
  const { memberId } = req.params;
  const { name, accessLevel, isActive } = req.body;

  const member = await TeamMember.findOne({
    _id: memberId,
    owner: req.user._id,
  });

  if (!member) {
    return next(new AppError("Team member not found", 404));
  }

  // Update fields
  if (name !== undefined) member.name = name;
  if (accessLevel !== undefined) member.accessLevel = accessLevel;
  if (isActive !== undefined) member.isActive = isActive;

  await member.save();

  return successResponse(res, member, "Team member updated successfully");
});

/**
 * Change team member password
 */
exports.changeTeamMemberPassword = catchAsync(async (req, res, next) => {
  const { memberId } = req.params;
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    return next(
      new AppError("Password must be at least 6 characters long", 400)
    );
  }

  const member = await TeamMember.findOne({
    _id: memberId,
    owner: req.user._id,
  });

  if (!member) {
    return next(new AppError("Team member not found", 404));
  }

  member.password = newPassword;
  await member.save();

  return successResponse(res, null, "Password changed successfully");
});

/**
 * Delete (deactivate) a team member
 */
exports.deleteTeamMember = catchAsync(async (req, res, next) => {
  const { memberId } = req.params;

  const member = await TeamMember.findOneAndDelete({
    _id: memberId,
    owner: req.user._id,
  });

  if (!member) {
    return next(new AppError("Team member not found", 404));
  }

  return successResponse(res, null, "Team member removed successfully");
});

/**
 * Team member login
 */
exports.teamMemberLogin = catchAsync(async (req, res, next) => {
  const { email, password, ownerEmail } = req.body;

  if (!email || !password || !ownerEmail) {
    return next(
      new AppError("Email, password, and owner email are required", 400)
    );
  }

  // Find the owner (agency or client)
  const owner = await User.findOne({ email: ownerEmail.toLowerCase() });
  if (!owner) {
    return next(new AppError("Invalid credentials", 401));
  }

  // Find the team member
  const member = await TeamMember.findOne({
    owner: owner._id,
    email: email.toLowerCase(),
    isActive: true,
  }).select("+password");

  if (!member) {
    return next(new AppError("Invalid credentials", 401));
  }

  // Check password
  const isPasswordValid = await member.comparePassword(password);
  if (!isPasswordValid) {
    return next(new AppError("Invalid credentials", 401));
  }

  // Update last login
  member.lastLogin = new Date();
  await member.save({ validateBeforeSave: false });

  // Generate JWT token
  const token = jwt.sign(
    {
      id: member._id,
      type: "team_member",
      ownerId: owner._id,
      ownerType: member.ownerType,
      accessLevel: member.accessLevel,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );

  // Get owner info for frontend
  const ownerInfo = {
    id: owner._id,
    email: owner.email,
    role: owner.role,
  };

  if (owner.role === "agency" && owner.agencySettings?.branding) {
    ownerInfo.branding = owner.agencySettings.branding;
  }

  return successResponse(
    res,
    {
      token,
      member: {
        id: member._id,
        email: member.email,
        name: member.name,
        accessLevel: member.accessLevel,
        ownerType: member.ownerType,
      },
      owner: ownerInfo,
    },
    "Login successful"
  );
});

/**
 * Get current team member profile (for logged in team member)
 */
exports.getTeamMemberProfile = catchAsync(async (req, res, next) => {
  // This is called when a team member is logged in
  if (!req.teamMember) {
    return next(new AppError("Not authenticated as team member", 401));
  }

  const member = await TeamMember.findById(req.teamMember.id).select(
    "-password"
  );

  if (!member) {
    return next(new AppError("Team member not found", 404));
  }

  // Get owner info
  const owner = await User.findById(member.owner).select("email role agencySettings");

  return successResponse(
    res,
    {
      member,
      owner: {
        id: owner._id,
        email: owner.email,
        role: owner.role,
        branding: owner.agencySettings?.branding,
      },
    },
    "Profile retrieved successfully"
  );
});


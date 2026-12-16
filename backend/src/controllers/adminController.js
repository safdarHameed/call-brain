const User = require("../models/user");
const Subscription = require("../models/Subscription");
const AgencyPlan = require("../models/AgencyPlan");
const { successResponse } = require("../utils/response");
const catchAsync = require("../utils/catchAsync");

/**
 * Get all agencies in the system
 * GET /admin/agencies
 */

exports.getAllAgencies = catchAsync(async (req, res) => {
  const agencies = await User.find({ role: "agency" })
    .select("_id email isActive createdAt stripeAccountId")
    .lean();

  // Get client count for each agency
  const agenciesWithClientCount = await Promise.all(
    agencies.map(async (agency) => {
      const clientCount = await User.countDocuments({
        role: "client",
        agencyId: agency._id,
      });

      return {
        id: agency._id,
        email: agency.email,
        isActive: agency.isActive,
        stripeConnected: !!agency.stripeAccountId,
        clientCount,
        createdAt: agency.createdAt,
      };
    })
  );

  successResponse(res, {
    message: "Agencies retrieved successfully",
    data: {
      agencies: agenciesWithClientCount,
      total: agenciesWithClientCount.length,
    },
  });
});

/**
 * Toggle agency activation status
 * PATCH /admin/agencies/:agencyId/status
 * When deactivating an agency, all its clients are also deactivated
 * When activating an agency, all its clients are also activated
 */
exports.toggleAgencyStatus = catchAsync(async (req, res) => {
  const { agencyId } = req.params;
  const mongoose = require("mongoose");

  // Validate ObjectId format
  if (!mongoose.Types.ObjectId.isValid(agencyId)) {
    return res.status(400).json({ error: "Invalid agency ID format" });
  }

  // Find agency and ensure it's an agency
  const agency = await User.findOne({
    _id: agencyId,
    role: "agency",
  });

  if (!agency) {
    return res.status(404).json({ error: "Agency not found" });
  }

  // Toggle agency isActive status
  const newStatus = !agency.isActive;
  agency.isActive = newStatus;
  await agency.save();

  // Update all clients of this agency to match the agency's status
  const clientsUpdateResult = await User.updateMany(
    {
      role: "client",
      agencyId: agencyId,
    },
    {
      isActive: newStatus,
    }
  );

  const clientCount = clientsUpdateResult.modifiedCount;

  successResponse(res, {
    message: `Agency and ${clientCount} client(s) ${newStatus ? "activated" : "deactivated"} successfully`,
    data: {
      agency: {
        id: agency._id,
        email: agency.email,
        isActive: agency.isActive,
      },
      clientsAffected: clientCount,
    },
  });
});

/**
 * Get all clients of a specific agency
 * GET /admin/agencies/:agencyId/clients
 */
exports.getAgencyClients = catchAsync(async (req, res) => {
  const { agencyId } = req.params;

  // Verify agency exists
  const agency = await User.findOne({ _id: agencyId, role: "agency" });
  if (!agency) {
    return res.status(404).json({ error: "Agency not found" });
  }

  const clients = await User.find({
    role: "client",
    agencyId: agencyId,
  })
    .select("_id email isActive createdAt")
    .lean();

  const clientsFormatted = clients.map((client) => ({
    id: client._id,
    email: client.email,
    isActive: client.isActive,
    createdAt: client.createdAt,
  }));

  successResponse(res, {
    message: "Agency clients retrieved successfully",
    data: {
      agency: {
        id: agency._id,
        email: agency.email,
      },
      clients: clientsFormatted,
      total: clientsFormatted.length,
    },
  });
});

/**
 * Get all users with optional role filtering
 * GET /admin/users?role=agency|client|admin
 */
exports.getAllUsers = catchAsync(async (req, res) => {
  const { role } = req.query;

  const filter = {};
  if (role && ["admin", "agency", "client"].includes(role)) {
    filter.role = role;
  }

  const deriveNameFromEmail = (email) => {
    if (!email) {
      return { firstName: null, lastName: null };
    }
    const [localPart] = email.split("@");
    const parts = localPart
      .split(/[\.\_\-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1));

    const firstName = parts[0] || null;
    const lastName =
      parts.length > 1 ? parts.slice(1).join(" ") || null : null;
    return { firstName, lastName };
  };

  const users = await User.find(filter)
    .select(
      "_id email role isActive emailVerified createdAt agencyId agencySettings.branding.companyName"
    )
    .populate("agencyId", "email agencySettings.branding.companyName")
    .sort({ createdAt: -1 })
    .lean();

  const usersFormatted = users.map((user) => {
    const { firstName, lastName } = deriveNameFromEmail(user.email);
    const displayName =
      user.agencySettings?.branding?.companyName ||
      (firstName && lastName
        ? `${firstName} ${lastName}`
        : firstName || lastName || user.email);

    return {
      id: user._id,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      emailVerified: !!user.emailVerified,
      isEmailVerified: !!user.emailVerified,
      firstName,
      lastName,
      companyName: user.agencySettings?.branding?.companyName || null,
      displayName,
      username: displayName,
      agency: user.agencyId
        ? {
            id: user.agencyId._id,
            email: user.agencyId.email,
            companyName:
              user.agencyId.agencySettings?.branding?.companyName || null,
          }
        : null,
    };
  });

  successResponse(res, {
    message: "Users retrieved successfully",
    data: {
      users: usersFormatted,
      total: usersFormatted.length,
      filter: role || "all",
    },
  });
});

/**
 * Get detailed user information
 * GET /admin/users/:userId
 */
exports.getUserDetails = catchAsync(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findById(userId).populate("agencyId", "email").lean();

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  // Get additional stats for the user
  let additionalStats = {};
  if (user.role === "agency") {
    additionalStats.clientCount = await User.countDocuments({
      role: "client",
      agencyId: userId,
    });
  }

  const userDetails = {
    id: user._id,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    agency: user.agencyId
      ? {
          id: user.agencyId._id,
          email: user.agencyId.email,
        }
      : null,
    stripeAccountId: user.stripeAccountId,
    ...additionalStats,
  };

  successResponse(res, {
    message: "User details retrieved successfully",
    data: { user: userDetails },
  });
});

/**
 * Create a new user (admin or agency)
 * POST /admin/users
 */
exports.createUser = catchAsync(async (req, res) => {
  const { email, password, role } = req.body;

  if (!email || !password || !role) {
    return res
      .status(400)
      .json({ error: "Email, password, and role are required" });
  }

  if (!["admin", "agency"].includes(role)) {
    return res
      .status(400)
      .json({ error: "Only admin and agency users can be created" });
  }

  // Check if user already exists
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    return res.status(400).json({ error: "Email already exists" });
  }

  // Hash password
  const bcrypt = require("bcryptjs");
  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = new User({
    email,
    passwordHash: hashedPassword,
    role,
    isActive: true,
    emailVerified: false,
  });

  await newUser.save();

  successResponse(res, {
    message: "User created successfully",
    data: {
      user: {
        id: newUser._id,
        email: newUser.email,
        role: newUser.role,
        isActive: newUser.isActive,
      },
    },
  });
});

/**
 * Update user profile
 * PUT /admin/users/:userId
 */
exports.updateUser = catchAsync(async (req, res) => {
  const { userId } = req.params;
  const { email, emailVerified } = req.body;

  const updateData = {};
  if (email) updateData.email = email;
  if (typeof emailVerified === "boolean")
    updateData.emailVerified = emailVerified;

  // Check for conflicts if email is being updated
  if (email) {
    const existingUser = await User.findOne({
      _id: { $ne: userId },
      email: email,
    });
    if (existingUser) {
      return res.status(400).json({ error: "Email already exists" });
    }
  }

  const user = await User.findByIdAndUpdate(userId, updateData, {
    new: true,
  }).select("_id email role isActive emailVerified");

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  successResponse(res, {
    message: "User updated successfully",
    data: { user },
  });
});

/**
 * Reset user password
 * POST /admin/users/:userId/reset-password
 */
exports.resetUserPassword = catchAsync(async (req, res) => {
  const { userId } = req.params;
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 8) {
    return res
      .status(400)
      .json({ error: "Password must be at least 8 characters long" });
  }

  const bcrypt = require("bcryptjs");
  const hashedPassword = await bcrypt.hash(newPassword, 10);

  const user = await User.findByIdAndUpdate(
    userId,
    { passwordHash: hashedPassword },
    { new: true }
  ).select("_id email role");

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  successResponse(res, {
    message: "Password reset successfully",
    data: { user },
  });
});

/**
 * Soft delete user
 * DELETE /admin/users/:userId
 */
exports.deleteUser = catchAsync(async (req, res) => {
  const { userId } = req.params;

  const user = await User.findByIdAndUpdate(
    userId,
    { isActive: false, deletedAt: new Date() },
    { new: true }
  ).select("_id email role isActive");

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  successResponse(res, {
    message: "User deleted successfully",
    data: { user },
  });
});

/**
 * Get user statistics
 * GET /admin/users/stats
 */
exports.getUserStats = catchAsync(async (req, res) => {
  const totalUsers = await User.countDocuments();
  const activeUsers = await User.countDocuments({ isActive: true });
  const inactiveUsers = await User.countDocuments({ isActive: false });

  const usersByRole = await User.aggregate([
    { $group: { _id: "$role", count: { $sum: 1 } } },
  ]);

  const roleStats = {};
  usersByRole.forEach((item) => {
    roleStats[item._id] = item.count;
  });

  // Recent registrations (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const recentRegistrations = await User.countDocuments({
    createdAt: { $gte: thirtyDaysAgo },
  });

  successResponse(res, {
    message: "User statistics retrieved successfully",
    data: {
      total: totalUsers,
      active: activeUsers,
      inactive: inactiveUsers,
      byRole: roleStats,
      recentRegistrations,
    },
  });
});

/**
 * Bulk activate users
 * POST /admin/users/bulk-activate
 */
exports.bulkActivateUsers = catchAsync(async (req, res) => {
  const { userIds } = req.body;

  if (!Array.isArray(userIds) || userIds.length === 0) {
    return res.status(400).json({ error: "userIds array is required" });
  }

  const result = await User.updateMany(
    { _id: { $in: userIds } },
    { isActive: true }
  );

  successResponse(res, {
    message: "Users activated successfully",
    data: {
      modifiedCount: result.modifiedCount,
      userIds,
    },
  });
});

/**
 * Bulk deactivate users
 * POST /admin/users/bulk-deactivate
 */
exports.bulkDeactivateUsers = catchAsync(async (req, res) => {
  const { userIds } = req.body;

  if (!Array.isArray(userIds) || userIds.length === 0) {
    return res.status(400).json({ error: "userIds array is required" });
  }

  const result = await User.updateMany(
    { _id: { $in: userIds } },
    { isActive: false }
  );

  successResponse(res, {
    message: "Users deactivated successfully",
    data: {
      modifiedCount: result.modifiedCount,
      userIds,
    },
  });
});

/**
 * Activate or deactivate a user
 * PUT /admin/users/:userId/status
 */
exports.updateUserStatus = catchAsync(async (req, res) => {
  const { userId } = req.params;
  const { isActive } = req.body;

  if (typeof isActive !== "boolean") {
    return res.status(400).json({ error: "isActive must be a boolean value" });
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { isActive },
    { new: true }
  ).select("_id email role isActive");

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  successResponse(res, {
    message: `User ${isActive ? "activated" : "deactivated"} successfully`,
    data: {
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    },
  });
});

/**
 * Get dashboard statistics for admin
 * GET /admin/dashboard/stats
 * Shows only agency subscriptions since admin sells to agencies
 */
exports.getDashboardStats = catchAsync(async (req, res) => {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [totalUsers, totalAgencies, totalClients, ownedPlans] =
    await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "agency" }),
      User.countDocuments({ role: "client" }),
      AgencyPlan.find({ owner: req.user._id })
        .select("_id active createdAt")
        .lean(),
    ]);

  const activePlanIds = ownedPlans
    .filter((plan) => plan.active)
    .map((plan) => plan._id);
  const totalPlans = activePlanIds.length;

  const buildCountPromise = (status) =>
    activePlanIds.length
      ? Subscription.countDocuments({
          agency_plan_id: { $in: activePlanIds },
          status,
        })
      : Promise.resolve(0);

  const buildNewSubscriptionsPromise = () =>
    activePlanIds.length
      ? Subscription.countDocuments({
          agency_plan_id: { $in: activePlanIds },
          status: "active",
          createdAt: { $gte: thirtyDaysAgo },
        })
      : Promise.resolve(0);

  const [
    activeSubscriptions,
    trialingSubscriptions,
    pastDueSubscriptions,
    newUsersLast30Days,
    newAgenciesLast30Days,
    newActiveSubscriptionsLast30Days,
  ] = await Promise.all([
    buildCountPromise("active"),
    buildCountPromise("trialing"),
    buildCountPromise("past_due"),
    User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
    User.countDocuments({
      role: "agency",
      createdAt: { $gte: thirtyDaysAgo },
    }),
    buildNewSubscriptionsPromise(),
  ]);

  const newPlansLast30Days = ownedPlans.filter(
    (plan) => plan.active && plan.createdAt >= thirtyDaysAgo
  ).length;

  const computeGrowth = (total, delta) => {
    if (!delta) {
      return { percentage: 0, count: 0 };
    }
    if (!total) {
      return { percentage: 100, count: delta };
    }
    const percentage = Math.round((delta / total) * 100);
    return { percentage, count: delta };
  };

  successResponse(res, {
    message: "Dashboard stats retrieved successfully",
    data: {
      totalUsers,
      totalAgencies,
      totalClients,
      activeSubscriptions,
      totalPlans,
      breakdown: {
        activeAgencySubscriptions: activeSubscriptions,
        trialingAgencySubscriptions: trialingSubscriptions,
        pastDueAgencySubscriptions: pastDueSubscriptions,
        totalAgencyPlans: totalPlans,
      },
      growth: {
        totalUsers: computeGrowth(totalUsers, newUsersLast30Days),
        totalAgencies: computeGrowth(totalAgencies, newAgenciesLast30Days),
        activeSubscriptions: computeGrowth(
          activeSubscriptions,
          newActiveSubscriptionsLast30Days
        ),
        totalPlans: computeGrowth(totalPlans, newPlansLast30Days),
      },
    },
  });
});

/**
 * Get plan distribution with real subscriber counts and revenue
 * GET /admin/plans/distribution
 */
exports.getPlanDistribution = catchAsync(async (req, res) => {
  const agencyPlans = await AgencyPlan.find({
    owner: req.user._id,
    active: true,
  })
    .select("name description prices createdAt")
    .lean();

  if (!agencyPlans.length) {
    return successResponse(res, {
      message: "Plan distribution retrieved successfully",
      data: {
        plans: [],
        summary: {
          totalRevenue: 0,
          totalActiveSubscribers: 0,
          totalSubscribers: 0,
          totalPlans: 0,
        },
      },
    });
  }

  const planIds = agencyPlans.map((plan) => plan._id);

  const subscriptionStats = await Subscription.aggregate([
    {
      $match: {
        agency_plan_id: { $in: planIds },
      },
    },
    {
      $group: {
        _id: {
          plan: "$agency_plan_id",
          status: "$status",
        },
        count: { $sum: 1 },
      },
    },
  ]);

  const statsByPlan = new Map();
  subscriptionStats.forEach(({ _id, count }) => {
    const planId = _id.plan.toString();
    if (!statsByPlan.has(planId)) {
      statsByPlan.set(planId, {
        active: 0,
        trialing: 0,
        past_due: 0,
      });
    }
    if (["active", "trialing", "past_due"].includes(_id.status)) {
      statsByPlan.get(planId)[_id.status] = count;
    }
  });

  const planDistribution = agencyPlans
    .map((plan) => {
      const planId = plan._id.toString();
      const statusCounts = statsByPlan.get(planId) || {
        active: 0,
        trialing: 0,
        past_due: 0,
      };

      const monthlyPrice = plan.prices?.find((p) => p.interval === "month");
      const yearlyPrice = plan.prices?.find((p) => p.interval === "year");

      let pricePerMonth = 0;
      if (monthlyPrice) {
        pricePerMonth = monthlyPrice.amount / 100;
      } else if (yearlyPrice) {
        pricePerMonth = yearlyPrice.amount / 100 / 12;
      }

      const monthlyRevenue = pricePerMonth * statusCounts.active;

      return {
        planId: plan._id,
        planName: plan.name,
        type: "Agency",
        monthlyPrice: Math.round(pricePerMonth),
        activeSubscribers: statusCounts.active,
        trialSubscribers: statusCounts.trialing,
        pastDueSubscribers: statusCounts.past_due,
        totalSubscribers:
          statusCounts.active +
          statusCounts.trialing +
          statusCounts.past_due,
        monthlyRevenue: Math.round(monthlyRevenue),
        createdAt: plan.createdAt,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  const summary = planDistribution.reduce(
    (acc, plan) => {
      acc.totalRevenue += plan.monthlyRevenue;
      acc.totalActiveSubscribers += plan.activeSubscribers;
      acc.totalSubscribers += plan.totalSubscribers;
      return acc;
    },
    {
      totalRevenue: 0,
      totalActiveSubscribers: 0,
      totalSubscribers: 0,
    }
  );

  successResponse(res, {
    message: "Plan distribution retrieved successfully",
    data: {
      plans: planDistribution,
      summary: {
        ...summary,
        totalPlans: planDistribution.length,
      },
    },
  });
});

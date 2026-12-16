import { useCallback, useState } from "react";
import {
  getAllUsers,
  getUserDetails,
  createUser,
  updateUser,
  updateUserStatus,
  resetUserPassword,
  deleteUser,
  getUserStats,
  bulkActivateUsers,
  bulkDeactivateUsers,
} from "@/services/api/admin";

export function useAdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // List users
  const fetchUsers = useCallback(async (role?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAllUsers(role);
      // Handle nested response: res.data.data.users
      const users = res.data?.data?.users || [];
      setUsers(users);
      return res;
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to fetch users");
    } finally {
      setLoading(false);
    }
  }, []);

  // Get user details
  const fetchUserDetails = useCallback(async (userId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await getUserDetails(userId);
      setUser(res.data.user);
      return res;
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to fetch user details");
    } finally {
      setLoading(false);
    }
  }, []);

  // Create user
  const handleCreateUser = useCallback(
    async (data: {
      email: string;
      password: string;
      username?: string;
      role: "admin" | "agency";
    }) => {
      setLoading(true);
      setError(null);
      try {
        const res = await createUser(data);
        return res;
      } catch (err: any) {
        setError(err?.response?.data?.error || "Failed to create user");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Update user
  const handleUpdateUser = useCallback(
    async (
      userId: string,
      data: { email?: string; username?: string; emailVerified?: boolean }
    ) => {
      setLoading(true);
      setError(null);
      try {
        const res = await updateUser(userId, data);
        return res;
      } catch (err: any) {
        setError(err?.response?.data?.error || "Failed to update user");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Update user status
  const handleUpdateUserStatus = useCallback(
    async (userId: string, isActive: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const res = await updateUserStatus(userId, isActive);
        return res;
      } catch (err: any) {
        setError(err?.response?.data?.error || "Failed to update user status");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Reset user password
  const handleResetUserPassword = useCallback(
    async (userId: string, newPassword: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await resetUserPassword(userId, newPassword);
        return res;
      } catch (err: any) {
        setError(err?.response?.data?.error || "Failed to reset password");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Delete user
  const handleDeleteUser = useCallback(async (userId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await deleteUser(userId);
      return res;
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete user");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Get user stats
  const fetchUserStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getUserStats();
      // Handle nested response: res.data.data.data (based on GetUserStatsResponse type)
      const stats = res.data?.data?.data || null;
      setStats(stats);
      return res;
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to fetch user stats");
    } finally {
      setLoading(false);
    }
  }, []);

  // Bulk activate users
  const handleBulkActivate = useCallback(async (userIds: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const res = await bulkActivateUsers(userIds);
      return res;
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to bulk activate users");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // Bulk deactivate users
  const handleBulkDeactivate = useCallback(async (userIds: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const res = await bulkDeactivateUsers(userIds);
      return res;
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to bulk deactivate users");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    users,
    user,
    stats,
    loading,
    error,
    fetchUsers,
    fetchUserDetails,
    handleCreateUser,
    handleUpdateUser,
    handleUpdateUserStatus,
    handleResetUserPassword,
    handleDeleteUser,
    fetchUserStats,
    handleBulkActivate,
    handleBulkDeactivate,
  };
}

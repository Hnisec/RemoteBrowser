import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserPlus,
  RefreshCw,
  MoreHorizontal,
  Pencil,
  Trash2,
  UserCheck,
  UserX,
  Shield,
  User,
  Filter,
  Circle,
} from "lucide-react";
import { userService } from "@/services/user.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AdminUser, AdminUserStats, UserListParams } from "@/types/user";

export function AdminUserListPage() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<AdminUserStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [deleteUserName, setDeleteUserName] = useState<string>("");
  const [isToggling, setIsToggling] = useState<string | null>(null);

  // Filter states
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [onlineFilter, setOnlineFilter] = useState<string>("all");

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Build filter params
      const params: UserListParams = { limit: 100 };
      if (roleFilter !== "all") {
        params.role = roleFilter as "user" | "admin";
      }
      if (statusFilter !== "all") {
        params.isActive = statusFilter === "active";
      }
      if (onlineFilter !== "all") {
        params.isOnline = onlineFilter === "online";
      }

      const [usersData, statsData] = await Promise.all([
        userService.getUsers(params),
        userService.getStats(),
      ]);
      setUsers(usersData.users);
      setStats(statsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载用户列表失败");
    } finally {
      setIsLoading(false);
    }
  }, [roleFilter, statusFilter, onlineFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleStatus = async (user: AdminUser) => {
    try {
      setIsToggling(user.id);
      const result = await userService.toggleUserStatus(user.id);
      setUsers(users.map(u => u.id === user.id ? { ...u, is_active: result.is_active } : u));
    } catch (err) {
      setError(err instanceof Error ? err.message : "切换用户状态失败");
    } finally {
      setIsToggling(null);
    }
  };

  const handleDeleteClick = (user: AdminUser) => {
    setDeleteUserId(user.id);
    setDeleteUserName(user.username);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteUserId) return;

    try {
      await userService.deleteUser(deleteUserId);
      setUsers(users.filter(u => u.id !== deleteUserId));
      setDeleteUserId(null);
      setDeleteUserName("");
      // Reload stats
      const statsData = await userService.getStats();
      setStats(statsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除用户失败");
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (isLoading && users.length === 0) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] p-5">
        <div className="max-w-6xl mx-auto">
          <div className="text-center py-10 text-lg text-gray-500">
            <LoadingSpinner className="h-8 w-8 mx-auto mb-4" />
            加载中...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] p-5">
      <div className="max-w-6xl mx-auto">
        {/* Header Card */}
        <div className="flex justify-between items-center mb-8 p-5 bg-white rounded-lg shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mb-4">
              <Users className="inline-block mr-2 h-6 w-6" />
              用户管理
            </h1>
            {stats && (
              <div className="flex gap-8">
                <div className="text-center">
                  <div className="text-3xl font-bold text-[#4CAF50]">{stats.total}</div>
                  <div className="text-sm text-gray-500 mt-1">用户总数</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-[#2196F3]">{stats.admins}</div>
                  <div className="text-sm text-gray-500 mt-1">管理员</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-gray-600">{stats.users}</div>
                  <div className="text-sm text-gray-500 mt-1">普通用户</div>
                </div>
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => loadData()}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-3 rounded-md font-medium transition-colors flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              刷新
            </button>
            <button
              onClick={() => navigate("/admin/users/new")}
              className="bg-[#4CAF50] hover:bg-[#45a049] text-white px-6 py-3 rounded-md font-medium transition-colors flex items-center gap-2"
            >
              <UserPlus className="h-4 w-4" />
              创建用户
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-5">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Filter className="h-4 w-4" />
              筛选：
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="角色" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部角色</SelectItem>
                <SelectItem value="admin">管理员</SelectItem>
                <SelectItem value="user">普通用户</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="账户状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="active">已启用</SelectItem>
                <SelectItem value="inactive">已禁用</SelectItem>
              </SelectContent>
            </Select>
            <Select value={onlineFilter} onValueChange={setOnlineFilter}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="在线状态" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                <SelectItem value="online">在线</SelectItem>
                <SelectItem value="offline">离线</SelectItem>
              </SelectContent>
            </Select>
            {(roleFilter !== "all" || statusFilter !== "all" || onlineFilter !== "all") && (
              <button
                onClick={() => {
                  setRoleFilter("all");
                  setStatusFilter("all");
                  setOnlineFilter("all");
                }}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                重置筛选
              </button>
            )}
          </div>
        </div>

        {/* Users Table or Empty State */}
        {users.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-lg shadow-sm">
            <div className="text-6xl mb-5">
              <Users className="h-16 w-16 mx-auto text-gray-300" />
            </div>
            <div className="text-lg text-gray-500 mb-5">暂无用户</div>
            <button
              onClick={() => navigate("/admin/users/new")}
              className="bg-[#4CAF50] hover:bg-[#45a049] text-white px-6 py-3 rounded-md font-medium transition-colors"
            >
              创建第一个用户
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    用户名
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    邮箱
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    角色
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    账户状态
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    在线状态
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    创建时间
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    最后活动
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        {user.role === "admin" ? (
                          <Shield className="h-4 w-4 text-[#2196F3]" />
                        ) : (
                          <User className="h-4 w-4 text-gray-400" />
                        )}
                        <span className="font-medium text-gray-800">
                          {user.username}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600">
                      {user.email || "-"}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                          user.role === "admin"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {user.role === "admin" ? "管理员" : "普通用户"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          user.is_active
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            user.is_active ? "bg-green-500" : "bg-red-500"
                          }`}
                        />
                        {user.is_active ? "已启用" : "已禁用"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          user.is_online
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        <Circle
                          className={`w-2 h-2 ${
                            user.is_online ? "fill-emerald-500 text-emerald-500" : "fill-gray-400 text-gray-400"
                          }`}
                        />
                        {user.is_online ? "在线" : "离线"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      {formatDate(user.last_activity_at)}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-2 hover:bg-gray-100 rounded-md transition-colors">
                            <MoreHorizontal className="h-4 w-4 text-gray-500" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => navigate(`/admin/users/${user.id}/edit`)}
                          >
                            <Pencil className="mr-2 h-4 w-4" />
                            编辑
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleToggleStatus(user)}
                            disabled={isToggling === user.id}
                          >
                            {user.is_active ? (
                              <>
                                <UserX className="mr-2 h-4 w-4" />
                                禁用
                              </>
                            ) : (
                              <>
                                <UserCheck className="mr-2 h-4 w-4" />
                                启用
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => handleDeleteClick(user)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            删除
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Delete Confirmation Dialog */}
        {deleteUserId && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 max-w-md mx-4 shadow-xl">
              <h2 className="text-xl font-bold text-gray-800 mb-2">删除用户</h2>
              <p className="text-gray-500 mb-6">
                确定要删除用户 <span className="font-medium text-gray-800">{deleteUserName}</span> 吗？
                此操作不可撤销，该用户的所有数据将被永久删除。
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setDeleteUserId(null);
                    setDeleteUserName("");
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

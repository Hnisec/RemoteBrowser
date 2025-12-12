import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  RefreshCw,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Calendar,
  User,
  Activity,
  Info,
} from "lucide-react";
import { auditLogService } from "@/services/audit-log.service";
import { userService } from "@/services/user.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import { Input } from "@/components/ui/input";
import type { AuditLog, AuditLogListParams } from "@/types/audit-log";
import type { AdminUser } from "@/types/user";

export function AdminAuditLogListPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [resourceTypes, setResourceTypes] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);

  // Filters
  const [filters, setFilters] = useState<AuditLogListParams>({
    limit: 20,
    offset: 0,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDetail, setSelectedDetail] = useState<AuditLog | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const result = await auditLogService.getAuditLogs(filters);
      setLogs(result.logs);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载审计日志失败");
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  // Load initial data
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const [actionsData, typesData, usersData] = await Promise.all([
          auditLogService.getActions(),
          auditLogService.getResourceTypes(),
          userService.getUsers({ limit: 100 }),
        ]);
        setActions(actionsData.actions);
        setResourceTypes(typesData.resourceTypes);
        setUsers(usersData.users);
      } catch (err) {
        console.error("Failed to load filter options:", err);
      }
    };
    loadInitialData();
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const getUserName = (userId: string | null) => {
    if (!userId) return "系统";
    const user = users.find((u) => u.id === userId);
    return user?.username || userId.slice(0, 8);
  };

  const handlePageChange = (newOffset: number) => {
    setFilters((prev) => ({ ...prev, offset: newOffset }));
  };

  const handleFilterChange = (key: keyof AuditLogListParams, value: string | undefined) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value || undefined,
      offset: 0, // Reset to first page when filter changes
    }));
  };

  const currentPage = Math.floor((filters.offset || 0) / (filters.limit || 20)) + 1;
  const totalPages = Math.ceil(total / (filters.limit || 20));

  // Filter logs by search query (client-side)
  const filteredLogs = searchQuery
    ? logs.filter(
        (log) =>
          log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.resource_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          getUserName(log.user_id).toLowerCase().includes(searchQuery.toLowerCase())
      )
    : logs;

  if (isLoading && logs.length === 0) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] p-5">
        <div className="max-w-7xl mx-auto">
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
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8 p-5 bg-white rounded-lg shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              <FileText className="inline-block mr-2 h-6 w-6" />
              审计日志
            </h1>
            <p className="text-sm text-gray-500">
              共 {total} 条记录
            </p>
          </div>
          <button
            onClick={() => loadData()}
            disabled={isLoading}
            className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-3 rounded-md font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            刷新
          </button>
        </div>

        {/* Filters */}
        <div className="mb-5 bg-white rounded-lg shadow-sm p-4">
          <div className="flex items-center gap-2 mb-4 text-sm text-gray-500">
            <Filter className="h-4 w-4" />
            筛选条件
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="搜索..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filters.userId || ""}
              onChange={(e) => handleFilterChange("userId", e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部用户</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.username}
                </option>
              ))}
            </select>
            <select
              value={filters.action || ""}
              onChange={(e) => handleFilterChange("action", e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部操作</option>
              {actions.map((action) => (
                <option key={action} value={action}>
                  {auditLogService.formatAction(action)}
                </option>
              ))}
            </select>
            <select
              value={filters.resourceType || ""}
              onChange={(e) => handleFilterChange("resourceType", e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">全部资源类型</option>
              {resourceTypes.map((type) => (
                <option key={type} value={type}>
                  {auditLogService.formatResourceType(type)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
        )}

        {/* Logs Table or Empty State */}
        {filteredLogs.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-lg shadow-sm">
            <div className="text-6xl mb-5">
              <FileText className="h-16 w-16 mx-auto text-gray-300" />
            </div>
            <div className="text-lg text-gray-500">
              {searchQuery || filters.userId || filters.action || filters.resourceType
                ? "未找到匹配的日志"
                : "暂无审计日志"}
            </div>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                      时间
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                      用户
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                      操作
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                      资源
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                      IP 地址
                    </th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">
                      详情
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-4 text-sm text-gray-500">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          {formatDate(log.created_at)}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2 text-sm">
                          <User className="h-4 w-4 text-gray-400" />
                          <span className="font-medium text-gray-800">
                            {getUserName(log.user_id)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                          <Activity className="h-3 w-3" />
                          {auditLogService.formatAction(log.action)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm">
                        <div className="text-gray-500">
                          {auditLogService.formatResourceType(log.resource_type)}
                        </div>
                        {log.resource_id && (
                          <div className="text-xs text-gray-400 font-mono">
                            {log.resource_id.slice(0, 8)}...
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-500 font-mono">
                        {log.ip_address || "-"}
                      </td>
                      <td className="px-4 py-4 text-right">
                        {log.details && Object.keys(log.details).length > 0 && (
                          <button
                            onClick={() => setSelectedDetail(log)}
                            className="p-2 hover:bg-gray-100 rounded-md transition-colors text-gray-500 hover:text-gray-700"
                            title="查看详情"
                          >
                            <Info className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-5 bg-white rounded-lg shadow-sm p-4">
                <div className="text-sm text-gray-500">
                  显示 {(filters.offset || 0) + 1} - {Math.min((filters.offset || 0) + (filters.limit || 20), total)} / {total} 条
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange((filters.offset || 0) - (filters.limit || 20))}
                    disabled={currentPage === 1}
                    className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-sm text-gray-600">
                    第 {currentPage} / {totalPages} 页
                  </span>
                  <button
                    onClick={() => handlePageChange((filters.offset || 0) + (filters.limit || 20))}
                    disabled={currentPage === totalPages}
                    className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Detail Modal */}
        {selectedDetail && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 max-w-lg mx-4 shadow-xl w-full">
              <h2 className="text-xl font-bold text-gray-800 mb-4">操作详情</h2>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-gray-500">操作:</span>{" "}
                  <span className="font-medium">{auditLogService.formatAction(selectedDetail.action)}</span>
                </div>
                <div>
                  <span className="text-gray-500">用户:</span>{" "}
                  <span className="font-medium">{getUserName(selectedDetail.user_id)}</span>
                </div>
                <div>
                  <span className="text-gray-500">时间:</span>{" "}
                  <span className="font-medium">{formatDate(selectedDetail.created_at)}</span>
                </div>
                {selectedDetail.ip_address && (
                  <div>
                    <span className="text-gray-500">IP 地址:</span>{" "}
                    <span className="font-mono">{selectedDetail.ip_address}</span>
                  </div>
                )}
                {selectedDetail.user_agent && (
                  <div>
                    <span className="text-gray-500">User Agent:</span>{" "}
                    <span className="font-mono text-xs break-all">{selectedDetail.user_agent}</span>
                  </div>
                )}
                {selectedDetail.details && Object.keys(selectedDetail.details).length > 0 && (
                  <div>
                    <span className="text-gray-500">详细信息:</span>
                    <pre className="mt-2 p-3 bg-gray-50 rounded-md text-xs overflow-auto max-h-48">
                      {JSON.stringify(selectedDetail.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setSelectedDetail(null)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md transition-colors"
                >
                  关闭
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

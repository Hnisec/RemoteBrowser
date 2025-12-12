import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Monitor,
  RefreshCw,
  Search,
  ExternalLink,
  StopCircle,
  User,
  FolderKanban,
  Clock,
  Activity,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { sessionService } from "@/services/session.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import { Input } from "@/components/ui/input";
import type { Session } from "@/types/session";

const PAGE_SIZE = 10;
const AUTO_REFRESH_INTERVAL = 30 * 1000; // 30 seconds

export function AdminSessionListPage() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [releasingSession, setReleasingSession] = useState<string | null>(null);
  const [confirmRelease, setConfirmRelease] = useState<{ id: string; name: string | null } | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Stats from all sessions
  const [allSessionsStats, setAllSessionsStats] = useState<{
    total: number;
    live: number;
    idle: number;
    released: number;
    failed: number;
  } | null>(null);

  // Load stats
  const loadStats = useCallback(async () => {
    try {
      const result = await sessionService.getSessions({
        limit: 100,
        viewAll: true,
      });
      setAllSessionsStats({
        total: result.total || result.sessions.length,
        live: result.sessions.filter((s) => s.status === "live").length,
        idle: result.sessions.filter((s) => s.status === "idle").length,
        released: result.sessions.filter((s) => s.status === "released").length,
        failed: result.sessions.filter((s) => s.status === "failed").length,
      });
    } catch {
      // Ignore stats loading error
    }
  }, []);

  const loadData = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) {
        setIsLoading(true);
      }
      setError(null);
      const result = await sessionService.getSessions({
        limit: PAGE_SIZE,
        offset: (currentPage - 1) * PAGE_SIZE,
        viewAll: true,
        status: statusFilter !== "all" ? statusFilter as any : undefined,
      });

      setSessions(result.sessions);
      setTotal(result.total || result.sessions.length);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载会话列表失败");
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, statusFilter]);

  // Initial load
  useEffect(() => {
    loadData();
    loadStats();
  }, [loadData, loadStats]);

  // Auto refresh every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadData(false); // Don't show loading spinner for auto refresh
      loadStats();
    }, AUTO_REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [loadData, loadStats]);

  // Reset to first page when status filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter]);

  // Client-side search filter
  const filteredSessions = searchQuery.trim()
    ? sessions.filter((session) => {
        const query = searchQuery.toLowerCase();
        return (
          session.id.toLowerCase().includes(query) ||
          session.name?.toLowerCase().includes(query) ||
          session.userName?.toLowerCase().includes(query) ||
          session.projectName?.toLowerCase().includes(query) ||
          session.targetUrl?.toLowerCase().includes(query)
        );
      })
    : sessions;

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const handleReleaseSession = async (sessionId: string) => {
    try {
      setReleasingSession(sessionId);
      await sessionService.releaseSession(sessionId);
      // Refresh the list
      await loadData();
      setConfirmRelease(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "释放会话失败");
    } finally {
      setReleasingSession(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("zh-CN", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  if (isLoading && sessions.length === 0) {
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
        {/* Header Card */}
        <div className="flex justify-between items-center mb-8 p-5 bg-white rounded-lg shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              <Monitor className="inline-block mr-2 h-6 w-6" />
              会话监控
            </h1>
            {lastUpdated && (
              <p className="text-sm text-gray-500 mb-4">
                上次更新: {lastUpdated.toLocaleTimeString("zh-CN")}
                <span className="ml-2 text-xs text-gray-400">(每30秒自动刷新)</span>
              </p>
            )}
            <div className="flex gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-800">{allSessionsStats?.total ?? total}</div>
                <div className="text-sm text-gray-500 mt-1">总会话</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-500">{allSessionsStats?.live ?? "-"}</div>
                <div className="text-sm text-gray-500 mt-1">运行中</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-yellow-500">{allSessionsStats?.idle ?? "-"}</div>
                <div className="text-sm text-gray-500 mt-1">空闲</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-400">{allSessionsStats?.released ?? "-"}</div>
                <div className="text-sm text-gray-500 mt-1">已释放</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-red-500">{allSessionsStats?.failed ?? "-"}</div>
                <div className="text-sm text-gray-500 mt-1">失败</div>
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => loadData()}
              disabled={isLoading}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-3 rounded-md font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              刷新
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-5 bg-white rounded-lg shadow-sm p-4">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="搜索会话ID、名称、用户或项目..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">全部状态</option>
              <option value="live">运行中</option>
              <option value="released">已释放</option>
            </select>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
        )}

        {/* Sessions Table or Empty State */}
        {filteredSessions.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-lg shadow-sm">
            <div className="text-6xl mb-5">
              <Monitor className="h-16 w-16 mx-auto text-gray-300" />
            </div>
            <div className="text-lg text-gray-500">
              {searchQuery || statusFilter !== "all" ? "未找到匹配的会话" : "暂无会话"}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    会话
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    用户
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    项目
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    状态
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    运行时长
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    创建时间
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSessions.map((session) => (
                  <tr
                    key={session.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-800 truncate max-w-[200px]">
                          {session.name || session.id.slice(0, 8)}
                        </span>
                        <span className="text-xs text-gray-400 font-mono">
                          {session.id.slice(0, 8)}...
                        </span>
                        {session.targetUrl && (
                          <span className="text-xs text-blue-500 truncate max-w-[200px]">
                            {session.targetUrl}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <User className="h-4 w-4" />
                        {session.userName || "-"}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <FolderKanban className="h-4 w-4" />
                        {session.projectName || "-"}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          session.status === "live"
                            ? "bg-green-100 text-green-700"
                            : session.status === "idle"
                            ? "bg-yellow-100 text-yellow-700"
                            : session.status === "failed"
                            ? "bg-red-100 text-red-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        <Activity className="h-3 w-3" />
                        {sessionService.getStatusLabel(session.status)}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {sessionService.formatDuration(session.duration)}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      {formatDate(session.createdAt)}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => navigate(`/sessions/${session.id}`)}
                          className="p-2 hover:bg-gray-100 rounded-md transition-colors text-gray-500 hover:text-gray-700"
                          title="查看详情"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </button>
                        {(session.status === "live" || session.status === "idle") && (
                          <button
                            onClick={() => setConfirmRelease({ id: session.id, name: session.name || null })}
                            disabled={releasingSession === session.id}
                            className="p-2 hover:bg-red-100 rounded-md transition-colors text-red-500 hover:text-red-700 disabled:opacity-50"
                            title="强制释放"
                          >
                            {releasingSession === session.id ? (
                              <LoadingSpinner className="h-4 w-4" />
                            ) : (
                              <StopCircle className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-500">
                显示 {(currentPage - 1) * PAGE_SIZE + 1} - {Math.min(currentPage * PAGE_SIZE, total)} / {total} 个会话
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevPage}
                  disabled={currentPage === 1}
                  className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-sm text-gray-600 px-3">
                  第 {currentPage} / {totalPages || 1} 页
                </span>
                <button
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Release Confirmation Dialog */}
        {confirmRelease && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 max-w-md mx-4 shadow-xl">
              <h2 className="text-xl font-bold text-gray-800 mb-2">强制释放会话</h2>
              <p className="text-gray-500 mb-6">
                确定要强制释放会话{" "}
                <span className="font-medium text-gray-800">
                  {confirmRelease.name || confirmRelease.id.slice(0, 8)}
                </span>{" "}
                吗？此操作将立即终止该会话的浏览器实例。
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setConfirmRelease(null)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={() => handleReleaseSession(confirmRelease.id)}
                  disabled={releasingSession === confirmRelease.id}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors disabled:opacity-50"
                >
                  {releasingSession === confirmRelease.id ? "释放中..." : "确认释放"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

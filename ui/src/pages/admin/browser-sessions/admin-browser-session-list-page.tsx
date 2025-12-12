import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Chrome,
  RefreshCw,
  Cpu,
  MemoryStick,
  Activity,
  ExternalLink,
  StopCircle,
  Search,
  User,
  FolderKanban,
  Clock,
} from "lucide-react";
import { systemService, type SystemStats, type BrowserSessionResource } from "@/services/system.service";
import { sessionService } from "@/services/session.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import { Input } from "@/components/ui/input";

export function AdminBrowserSessionListPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredSessions, setFilteredSessions] = useState<BrowserSessionResource[]>([]);
  const [releasingSession, setReleasingSession] = useState<string | null>(null);
  const [confirmRelease, setConfirmRelease] = useState<{ id: string; name: string | null } | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await systemService.getStats();
      setStats(data);
      setFilteredSessions(data.browserSessions || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载浏览器会话失败");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // Auto refresh every 30 seconds for real-time monitoring
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Filter sessions based on search query
  useEffect(() => {
    if (!stats?.browserSessions) {
      setFilteredSessions([]);
      return;
    }

    if (!searchQuery.trim()) {
      setFilteredSessions(stats.browserSessions);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = stats.browserSessions.filter(
        (session) =>
          session.sessionId.toLowerCase().includes(query) ||
          session.sessionName?.toLowerCase().includes(query) ||
          session.userName?.toLowerCase().includes(query) ||
          session.projectName?.toLowerCase().includes(query)
      );
      setFilteredSessions(filtered);
    }
  }, [searchQuery, stats?.browserSessions]);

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

  if (isLoading && !stats) {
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

  const browserSessions = stats?.browserSessions || [];
  const summary = stats?.browserResourceSummary;

  return (
    <div className="min-h-screen bg-[#f5f5f5] p-5">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8 p-5 bg-white rounded-lg shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              <Chrome className="inline-block mr-2 h-6 w-6" />
              浏览器会话
            </h1>
            {lastUpdated && (
              <p className="text-sm text-gray-500">
                上次更新: {lastUpdated.toLocaleTimeString("zh-CN")}
                <span className="ml-2 text-xs text-gray-400">(每30秒自动刷新)</span>
              </p>
            )}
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

        {/* Resource Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-3 bg-purple-100 rounded-lg">
                <Chrome className="h-6 w-6 text-purple-600" />
              </div>
              <span className="text-3xl font-bold text-gray-800">
                {browserSessions.length}
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-500">运行中会话</h3>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-3 bg-orange-100 rounded-lg">
                <Cpu className="h-6 w-6 text-orange-600" />
              </div>
              <span className="text-3xl font-bold text-gray-800">
                {summary?.totalCpu || 0}%
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-500">总 CPU 使用</h3>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-3 bg-blue-100 rounded-lg">
                <MemoryStick className="h-6 w-6 text-blue-600" />
              </div>
              <span className="text-3xl font-bold text-gray-800">
                {summary?.totalMemoryFormatted || "0 B"}
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-500">总内存占用</h3>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="p-3 bg-green-100 rounded-lg">
                <Activity className="h-6 w-6 text-green-600" />
              </div>
              <span className="text-3xl font-bold text-gray-800">
                {summary?.totalProcesses || 0}
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-500">总进程数</h3>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
        )}

        {/* Search Filter */}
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
          </div>
        </div>

        {/* Sessions Table */}
        {filteredSessions.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-lg shadow-sm">
            <Chrome className="h-16 w-16 mx-auto mb-4 text-gray-300" />
            <div className="text-lg text-gray-500">
              {searchQuery ? "未找到匹配的浏览器会话" : "当前没有运行中的浏览器会话"}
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
                    PID
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    CPU
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    内存
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    进程数
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    运行时长
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSessions.map((session) => (
                  <tr key={session.sessionId} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-gray-800 text-sm truncate max-w-[180px]">
                          {session.sessionName || "未命名会话"}
                        </span>
                        <span className="text-xs text-gray-400 font-mono">
                          {session.sessionId.slice(0, 8)}...
                        </span>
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
                    <td className="px-4 py-4 text-sm text-gray-600 font-mono">
                      {session.pid || "-"}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              session.cpu > 80
                                ? "bg-red-500"
                                : session.cpu > 50
                                ? "bg-yellow-500"
                                : "bg-green-500"
                            }`}
                            style={{ width: `${Math.min(session.cpu, 100)}%` }}
                          />
                        </div>
                        <span className="text-sm text-gray-600 w-12">{session.cpu}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600">
                      {session.memoryFormatted}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600">
                      {session.processCount}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {systemService.formatDuration(session.duration)}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => navigate(`/sessions/${session.sessionId}`)}
                          className="p-2 hover:bg-gray-100 rounded-md transition-colors text-gray-500 hover:text-gray-700"
                          title="查看详情"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setConfirmRelease({ id: session.sessionId, name: session.sessionName })}
                          disabled={releasingSession === session.sessionId}
                          className="p-2 hover:bg-red-100 rounded-md transition-colors text-red-500 hover:text-red-700 disabled:opacity-50"
                          title="强制释放"
                        >
                          {releasingSession === session.sessionId ? (
                            <LoadingSpinner className="h-4 w-4" />
                          ) : (
                            <StopCircle className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

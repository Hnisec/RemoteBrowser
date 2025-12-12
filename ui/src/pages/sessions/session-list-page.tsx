import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Play,
  StopCircle,
  Eye,
  MoreHorizontal,
  RefreshCw,
  Monitor,
  Folder,
  Users,
  User,
} from "lucide-react";
import { sessionService } from "@/services/session.service";
import { projectService } from "@/services/project.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/auth-context";
import type { Session } from "@/types/session";
import type { Project } from "@/types/project";

export function SessionListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const isAdmin = user?.role === "admin";

  const [sessions, setSessions] = useState<Session[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [releaseSessionId, setReleaseSessionId] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>(
    searchParams.get("status") || "live"
  );
  const [projectFilter, setProjectFilter] = useState<string>(
    searchParams.get("projectId") || ""
  );
  // Admin view toggle: "mine" or "all"
  const [viewMode, setViewMode] = useState<"mine" | "all">(
    searchParams.get("view") === "all" && isAdmin ? "all" : "mine"
  );

  // Pagination
  const limit = 20;
  const offset = parseInt(searchParams.get("offset") || "0");

  const fetchSessions = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await sessionService.getSessions({
        limit,
        offset,
        status: statusFilter as "live" | "released" | "timeout" | "error" | undefined,
        projectId: projectFilter || undefined,
        viewAll: viewMode === "all" && isAdmin ? true : undefined,
      });
      setSessions(response.sessions);
      setTotal(response.total || response.sessions.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sessions");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await projectService.getProjects();
      setProjects(response.projects);
    } catch (err) {
      console.error("Failed to load projects:", err);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [statusFilter, projectFilter, offset, viewMode]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (projectFilter) params.set("projectId", projectFilter);
    if (offset > 0) params.set("offset", String(offset));
    if (viewMode === "all" && isAdmin) params.set("view", "all");
    setSearchParams(params);
  }, [statusFilter, projectFilter, offset, viewMode, isAdmin, setSearchParams]);

  const handleReleaseSession = async (sessionId: string) => {
    try {
      await sessionService.releaseSession(sessionId);
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, status: "released" as const } : s))
      );
      setReleaseSessionId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to release session");
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const totalPages = Math.ceil(total / limit);
  const currentPage = Math.floor(offset / limit) + 1;

  const liveCount = sessions.filter((s) => s.status === "live").length;

  if (isLoading && sessions.length === 0) {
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
              <Monitor className="inline-block mr-2 h-6 w-6" />
              会话管理器
            </h1>
            <div className="flex gap-8">
              <div className="text-center">
                <div className="text-3xl font-bold text-[#4CAF50]">{liveCount}</div>
                <div className="text-sm text-gray-500 mt-1">活跃会话</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-600">{total}</div>
                <div className="text-sm text-gray-500 mt-1">会话总数</div>
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            {/* Admin View Toggle */}
            {isAdmin && (
              <div className="flex border border-gray-300 rounded-md overflow-hidden">
                <button
                  onClick={() => setViewMode("mine")}
                  className={`px-4 py-2 text-sm font-medium transition-colors flex items-center gap-2 ${
                    viewMode === "mine"
                      ? "bg-[#4CAF50] text-white"
                      : "bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <User className="h-4 w-4" />
                  我的会话
                </button>
                <button
                  onClick={() => setViewMode("all")}
                  className={`px-4 py-2 text-sm font-medium transition-colors flex items-center gap-2 ${
                    viewMode === "all"
                      ? "bg-[#4CAF50] text-white"
                      : "bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <Users className="h-4 w-4" />
                  所有会话
                </button>
              </div>
            )}
            <button
              onClick={() => fetchSessions()}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-3 rounded-md font-medium transition-colors flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              刷新
            </button>
            <button
              onClick={() => navigate("/sessions/new")}
              className="bg-[#4CAF50] hover:bg-[#45a049] text-white px-6 py-3 rounded-md font-medium transition-colors"
            >
              + 创建会话
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-4 mb-5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-md bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#4CAF50]"
          >
            <option value="">所有状态</option>
            <option value="live">运行中</option>
            <option value="released">已释放</option>
            <option value="timeout">超时</option>
            <option value="error">错误</option>
          </select>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-md bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#4CAF50]"
          >
            <option value="">所有项目</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
        )}

        {/* Sessions Table or Empty State */}
        {sessions.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-lg shadow-sm">
            <div className="text-6xl mb-5">
              <Monitor className="h-16 w-16 mx-auto text-gray-300" />
            </div>
            <div className="text-lg text-gray-500 mb-5">暂无会话</div>
            <button
              onClick={() => navigate("/sessions/new")}
              className="bg-[#4CAF50] hover:bg-[#45a049] text-white px-6 py-3 rounded-md font-medium transition-colors"
            >
              创建第一个会话
            </button>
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
                    状态
                  </th>
                  {viewMode === "all" && isAdmin && (
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                      用户
                    </th>
                  )}
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    项目
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    时长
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
                {sessions.map((session) => (
                  <tr
                    key={session.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-4">
                      <Link
                        to={`/sessions/${session.id}`}
                        className="text-[#2196F3] hover:underline font-medium"
                      >
                        {session.name || session.id.slice(0, 8)}
                      </Link>
                      {session.targetUrl && (
                        <div className="text-xs text-gray-400 truncate max-w-[200px]">
                          {session.targetUrl}
                        </div>
                      )}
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
                        <span
                          className={`w-2 h-2 rounded-full ${sessionService.getStatusColor(
                            session.status
                          )}`}
                        />
                        {sessionService.getStatusLabel(session.status)}
                      </span>
                    </td>
                    {viewMode === "all" && isAdmin && (
                      <td className="px-4 py-4 text-sm text-gray-600">
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3.5 w-3.5 text-gray-400" />
                          {session.userName || "-"}
                        </span>
                      </td>
                    )}
                    <td className="px-4 py-4">
                      {session.projectName ? (
                        <Link
                          to={`/projects/${session.projectId}`}
                          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-[#2196F3]"
                        >
                          <Folder className="h-3.5 w-3.5" />
                          {session.projectName}
                        </Link>
                      ) : (
                        <span className="text-sm text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600">
                      {sessionService.formatDuration(session.duration)}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      {formatDate(session.createdAt)}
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
                            onClick={() => navigate(`/sessions/${session.id}`)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            查看详情
                          </DropdownMenuItem>
                          {session.status === "live" && (
                            <>
                              <DropdownMenuItem
                                onClick={() =>
                                  window.open(`/ui/sessions/${session.id}/view`, '_blank')
                                }
                              >
                                <Play className="mr-2 h-4 w-4" />
                                实时预览
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-red-600 focus:text-red-600"
                                onClick={() => setReleaseSessionId(session.id)}
                              >
                                <StopCircle className="mr-2 h-4 w-4" />
                                释放会话
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-between items-center px-4 py-3 border-t border-gray-200">
                <div className="text-sm text-gray-500">
                  显示 {offset + 1} - {Math.min(offset + limit, total)} / 共{" "}
                  {total} 条
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      setSearchParams((prev) => {
                        prev.set("offset", String(Math.max(0, offset - limit)));
                        return prev;
                      })
                    }
                    disabled={offset === 0}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    上一页
                  </button>
                  <span className="px-3 py-1 text-sm text-gray-600">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() =>
                      setSearchParams((prev) => {
                        prev.set("offset", String(offset + limit));
                        return prev;
                      })
                    }
                    disabled={currentPage >= totalPages}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    下一页
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Release Confirmation Dialog */}
        {releaseSessionId && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 max-w-md mx-4 shadow-xl">
              <h2 className="text-xl font-bold text-gray-800 mb-2">释放会话</h2>
              <p className="text-gray-500 mb-6">
                确定要释放这个会话吗？浏览器实例将被关闭，此操作无法撤销。
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setReleaseSessionId(null)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={() => handleReleaseSession(releaseSessionId)}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors"
                >
                  释放
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

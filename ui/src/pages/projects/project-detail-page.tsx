import { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Star, ExternalLink, Clock, Trash2, StopCircle, Play } from "lucide-react";
import { projectService } from "@/services/project.service";
import { sessionService } from "@/services/session.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import { GlowingGreenDot } from "@/components/icons/GlowingGreenDot";
import type { Project } from "@/types/project";
import type { Session } from "@/types/session";

export function ProjectDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [project, setProject] = useState<Project | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [releaseSessionId, setReleaseSessionId] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;

      try {
        setIsLoading(true);
        setError(null);
        const projectData = await projectService.getProject(id);
        setProject(projectData);

        // Fetch sessions for this project
        const sessionsData = await sessionService.getSessions({ projectId: id });
        setSessions(sessionsData.sessions);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load project");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleDeleteProject = async () => {
    if (!id) return;

    try {
      await projectService.deleteProject(id);
      navigate("/projects");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project");
    }
  };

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
    return new Date(dateString).toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (isLoading) {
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

  if (error || !project) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] p-5">
        <div className="max-w-6xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="text-red-500 mb-4">{error || "项目不存在"}</p>
            <button
              onClick={() => navigate("/projects")}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-md transition-colors inline-flex items-center"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回项目列表
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] p-5">
      <div className="max-w-6xl mx-auto">
        {/* Back Button */}
        <button
          onClick={() => navigate("/projects")}
          className="mb-4 text-gray-600 hover:text-gray-800 inline-flex items-center transition-colors"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回项目列表
        </button>

        {/* Project Header Card */}
        <div className="bg-white rounded-lg shadow-sm p-5 mb-5">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-bold text-gray-800">
                  📁 {project.name}
                </h1>
                {project.is_default && (
                  <span className="bg-green-50 text-[#2e7d32] px-3 py-1 rounded-full text-xs font-semibold uppercase flex items-center gap-1">
                    <Star className="h-3 w-3" />
                    默认
                  </span>
                )}
              </div>
              <p className="text-gray-500 mb-4">
                {project.description || "暂无描述"}
              </p>
              <div className="flex items-center gap-1 text-sm text-gray-400">
                <Clock className="h-4 w-4" />
                创建于 {formatDate(project.created_at)}
              </div>
            </div>
            <div className="flex gap-2">
              {!project.is_default && (
                <>
                  <button
                    onClick={() => navigate(`/projects/${id}/edit`)}
                    className="bg-[#2196F3] hover:bg-[#1976D2] text-white px-4 py-2 rounded-md text-sm font-medium transition-colors inline-flex items-center"
                  >
                    <Pencil className="mr-2 h-4 w-4" />
                    编辑
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors inline-flex items-center"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    删除
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-5">
          <div className="bg-white rounded-lg shadow-sm p-5 text-center">
            <div className="text-3xl font-bold text-[#4CAF50]">{sessions.length}</div>
            <div className="text-sm text-gray-500 mt-1">会话总数</div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-5 text-center">
            <div className="text-3xl font-bold text-[#4CAF50]">
              {sessions.filter(s => s.status === "live").length}
            </div>
            <div className="text-sm text-gray-500 mt-1">活跃会话</div>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-5 text-center">
            <div className="text-3xl font-bold text-[#4CAF50]">
              {sessions.filter(s => s.status !== "live").length}
            </div>
            <div className="text-sm text-gray-500 mt-1">已关闭会话</div>
          </div>
        </div>

        {/* Sessions Section */}
        <div className="bg-white rounded-lg shadow-sm p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">浏览器会话</h2>
              <p className="text-sm text-gray-500">此项目中的浏览器会话</p>
            </div>
            <button
              onClick={() => navigate(`/sessions/new?projectId=${id}`)}
              className="bg-[#4CAF50] hover:bg-[#45a049] text-white px-4 py-2 rounded-md text-sm font-medium transition-colors inline-flex items-center"
            >
              <Plus className="mr-2 h-4 w-4" />
              新建会话
            </button>
          </div>

          {sessions.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-5xl mb-4">🌐</div>
              <p className="text-gray-500 mb-2">此项目暂无会话</p>
              <p className="text-sm text-gray-400">创建一个新会话开始使用</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">会话</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">状态</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">时长</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">创建时间</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <tr key={session.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">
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
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {session.status === "live" && <GlowingGreenDot />}
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            session.status === "live"
                              ? "bg-green-100 text-green-700"
                              : session.status === "idle"
                              ? "bg-yellow-100 text-yellow-700"
                              : session.status === "failed"
                              ? "bg-red-100 text-red-700"
                              : "bg-gray-100 text-gray-600"
                          }`}>
                            {sessionService.getStatusLabel(session.status)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {sessionService.formatDuration(session.duration)}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {formatDate(session.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/sessions/${session.id}`}
                            className="text-gray-400 hover:text-[#2196F3] transition-colors"
                            title="查看详情"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                          {session.status === "live" && (
                            <>
                              <Link
                                to={`/sessions/${session.id}/view`}
                                className="text-gray-400 hover:text-[#4CAF50] transition-colors"
                                title="实时预览"
                              >
                                <Play className="h-4 w-4" />
                              </Link>
                              <button
                                onClick={() => setReleaseSessionId(session.id)}
                                className="text-gray-400 hover:text-red-500 transition-colors"
                                title="释放会话"
                              >
                                <StopCircle className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Delete Confirmation Dialog */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 max-w-md mx-4 shadow-xl">
              <h2 className="text-xl font-bold text-gray-800 mb-2">删除项目</h2>
              <p className="text-gray-500 mb-6">
                确定要删除 "{project.name}" 吗？此操作无法撤销。所有关联的会话将被移至默认项目。
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleDeleteProject}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Release Session Confirmation Dialog */}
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

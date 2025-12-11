import { useState, useEffect, useCallback } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Monitor,
  ExternalLink as ExternalLinkIcon,
  StopCircle,
  RefreshCw,
  Clock,
  Folder,
  ExternalLink,
  Copy,
  Check,
  Globe,
  Wifi,
} from "lucide-react";
import { sessionService } from "@/services/session.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import type { Session } from "@/types/session";

export function SessionDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showReleaseConfirm, setShowReleaseConfirm] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const fetchSession = useCallback(async () => {
    if (!id) return;

    try {
      setIsLoading(true);
      setError(null);
      const data = await sessionService.getSession(id);
      setSession(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  // Auto-refresh for live sessions
  useEffect(() => {
    if (session?.status === "live") {
      const interval = setInterval(fetchSession, 10000);
      return () => clearInterval(interval);
    }
  }, [session?.status, fetchSession]);

  const handleReleaseSession = async () => {
    if (!id) return;

    try {
      await sessionService.releaseSession(id);
      setSession((prev) => (prev ? { ...prev, status: "released" } : null));
      setShowReleaseConfirm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to release session");
    }
  };

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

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

  const handleConnectBrowser = () => {
    if (id) {
      window.open(`/ui/sessions/${id}/view`, '_blank');
    }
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

  if (error || !session) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] p-5">
        <div className="max-w-6xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="text-red-500 mb-4">{error || "会话不存在"}</p>
            <button
              onClick={() => navigate("/sessions")}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-md transition-colors inline-flex items-center"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回会话列表
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isLive = session.status === "live";

  return (
    <div className="min-h-screen bg-[#f5f5f5] p-5">
      <div className="max-w-7xl mx-auto">
        {/* Back Button */}
        <button
          onClick={() => navigate("/sessions")}
          className="mb-4 text-gray-600 hover:text-gray-800 inline-flex items-center transition-colors"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回会话列表
        </button>

        {/* Session Header */}
        <div className="bg-white rounded-lg shadow-sm p-5 mb-5">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                  <Monitor className="h-6 w-6" />
                  {session.name || `会话 ${session.id.slice(0, 8)}`}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                    isLive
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
              </div>
              {session.targetUrl && (
                <p className="text-gray-500 mb-2 flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  <a
                    href={session.targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#2196F3] hover:underline"
                  >
                    {session.targetUrl}
                  </a>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-400">
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  创建于 {formatDate(session.createdAt)}
                </span>
                {session.projectName && (
                  <Link
                    to={`/projects/${session.projectId}`}
                    className="flex items-center gap-1 text-gray-600 hover:text-[#2196F3]"
                  >
                    <Folder className="h-4 w-4" />
                    {session.projectName}
                  </Link>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={fetchSession}
                className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-md font-medium transition-colors inline-flex items-center"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                刷新
              </button>
              {isLive && (
                <>
                  <button
                    onClick={handleConnectBrowser}
                    className="bg-[#4CAF50] hover:bg-[#45a049] text-white px-4 py-2 rounded-md font-medium transition-colors inline-flex items-center"
                  >
                    <ExternalLinkIcon className="mr-2 h-4 w-4" />
                    连接浏览器
                  </button>
                  <button
                    onClick={() => setShowReleaseConfirm(true)}
                    className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-md font-medium transition-colors inline-flex items-center"
                  >
                    <StopCircle className="mr-2 h-4 w-4" />
                    释放
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Browser Status */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <div className="p-3 border-b border-gray-200 flex justify-between items-center">
                <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                  <Monitor className="h-4 w-4" />
                  浏览器状态
                </h2>
                {isLive && (
                  <span className="flex items-center gap-1.5 text-xs text-green-600">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    运行中
                  </span>
                )}
              </div>
              <div className="bg-gray-50 aspect-video relative flex flex-col items-center justify-center">
                {isLive ? (
                  <>
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-4">
                      <Monitor className="h-10 w-10 text-green-600" />
                    </div>
                    <p className="text-gray-700 font-medium mb-2">浏览器正在运行</p>
                    <p className="text-gray-500 text-sm mb-6">点击下方按钮在新标签页中连接到远程浏览器</p>
                    <button
                      onClick={handleConnectBrowser}
                      className="px-6 py-3 bg-[#4CAF50] hover:bg-[#45a049] text-white rounded-md font-medium transition-colors flex items-center gap-2"
                    >
                      <ExternalLinkIcon className="h-5 w-5" />
                      连接浏览器
                    </button>
                  </>
                ) : (
                  <>
                    <Monitor className="h-16 w-16 mb-4 text-gray-300" />
                    <p className="text-gray-500">会话已结束</p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Session Details */}
          <div className="space-y-5">
            {/* Stats */}
            <div className="bg-white rounded-lg shadow-sm p-5">
              <h2 className="font-semibold text-gray-800 mb-4">会话信息</h2>
              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-500">会话 ID</span>
                  <div className="flex items-center gap-2">
                    <code className="text-sm bg-gray-100 px-2 py-0.5 rounded">
                      {session.id.slice(0, 12)}...
                    </code>
                    <button
                      onClick={() => copyToClipboard(session.id, "id")}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      {copiedField === "id" ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-500">时长</span>
                  <span className="text-gray-800">
                    {sessionService.formatDuration(session.duration)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-500">分辨率</span>
                  <span className="text-gray-800">
                    {session.dimensions
                      ? `${session.dimensions.width} x ${session.dimensions.height}`
                      : "-"}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-gray-100">
                  <span className="text-gray-500">事件数</span>
                  <span className="text-gray-800">{session.eventCount}</span>
                </div>
              </div>
            </div>

            {/* Connection Info */}
            <div className="bg-white rounded-lg shadow-sm p-5">
              <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Wifi className="h-4 w-4" />
                连接信息
              </h2>
              <div className="space-y-3">
                {session.websocketUrl && (
                  <div>
                    <label className="block text-sm text-gray-500 mb-1">
                      WebSocket URL
                    </label>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-xs bg-gray-100 px-2 py-1.5 rounded truncate">
                        {session.websocketUrl}
                      </code>
                      <button
                        onClick={() => copyToClipboard(session.websocketUrl, "ws")}
                        className="text-gray-400 hover:text-gray-600 flex-shrink-0"
                      >
                        {copiedField === "ws" ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
                {session.debugUrl && (
                  <div>
                    <label className="block text-sm text-gray-500 mb-1">
                      Debug URL
                    </label>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-xs bg-gray-100 px-2 py-1.5 rounded truncate">
                        {session.debugUrl}
                      </code>
                      <a
                        href={session.debugUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-400 hover:text-[#2196F3] flex-shrink-0"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                )}
                {session.webViewerUrl && (
                  <div>
                    <label className="block text-sm text-gray-500 mb-1">
                      Web Viewer URL
                    </label>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-xs bg-gray-100 px-2 py-1.5 rounded truncate">
                        {session.webViewerUrl}
                      </code>
                      <a
                        href={session.webViewerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-400 hover:text-[#2196F3] flex-shrink-0"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Network Stats */}
            {(session.proxyTxBytes > 0 || session.proxyRxBytes > 0) && (
              <div className="bg-white rounded-lg shadow-sm p-5">
                <h2 className="font-semibold text-gray-800 mb-4">网络流量</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-[#4CAF50]">
                      {sessionService.formatBytes(session.proxyTxBytes)}
                    </div>
                    <div className="text-sm text-gray-500">发送</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-[#2196F3]">
                      {sessionService.formatBytes(session.proxyRxBytes)}
                    </div>
                    <div className="text-sm text-gray-500">接收</div>
                  </div>
                </div>
              </div>
            )}

            {/* Browser Config */}
            {(session.userAgent || session.proxy) && (
              <div className="bg-white rounded-lg shadow-sm p-5">
                <h2 className="font-semibold text-gray-800 mb-4">浏览器配置</h2>
                <div className="space-y-3 text-sm">
                  {session.userAgent && (
                    <div>
                      <label className="block text-gray-500 mb-1">User Agent</label>
                      <p className="text-gray-800 break-all">{session.userAgent}</p>
                    </div>
                  )}
                  {session.proxy && (
                    <div>
                      <label className="block text-gray-500 mb-1">代理</label>
                      <p className="text-gray-800">{session.proxy}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Release Confirmation Dialog */}
        {showReleaseConfirm && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 max-w-md mx-4 shadow-xl">
              <h2 className="text-xl font-bold text-gray-800 mb-2">释放会话</h2>
              <p className="text-gray-500 mb-6">
                确定要释放这个会话吗？浏览器实例将被关闭，此操作无法撤销。
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowReleaseConfirm(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleReleaseSession}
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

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
  Chrome,
  Cpu,
  MemoryStick,
  Activity,
} from "lucide-react";
import { sessionService, type UserBrowserSessionResource } from "@/services/session.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import type { Session } from "@/types/session";

export function SessionDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [session, setSession] = useState<Session | null>(null);
  const [browserResource, setBrowserResource] = useState<UserBrowserSessionResource | null>(null);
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

      // If session is live, fetch browser resource info from user stats API
      if (data.status === "live") {
        try {
          const stats = await sessionService.getUserStats();
          const resource = stats.browserSessions?.find(s => s.sessionId === id);
          setBrowserResource(resource || null);
        } catch {
          // Ignore error for browser resource fetch
          setBrowserResource(null);
        }
      } else {
        setBrowserResource(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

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
          {/* Left Column - Main Info */}
          <div className="lg:col-span-2 space-y-5">
            {/* Chrome Resource Info (for live sessions) */}
            {isLive && browserResource && (
              <div className="bg-white rounded-lg shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                    <Chrome className="h-5 w-5" />
                    Chrome 实例资源
                  </h2>
                  <span className="flex items-center gap-1.5 text-xs text-green-600">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    运行中
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-sm mb-2">
                      <Activity className="h-4 w-4" />
                      进程 PID
                    </div>
                    <div className="text-2xl font-bold text-gray-800 font-mono">
                      {browserResource.pid || "-"}
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-sm mb-2">
                      <Cpu className="h-4 w-4" />
                      CPU 使用率
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-2xl font-bold text-orange-600">
                        {browserResource.cpu}%
                      </div>
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${
                            browserResource.cpu > 80
                              ? "bg-red-500"
                              : browserResource.cpu > 50
                              ? "bg-yellow-500"
                              : "bg-green-500"
                          }`}
                          style={{ width: `${Math.min(browserResource.cpu, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-sm mb-2">
                      <MemoryStick className="h-4 w-4" />
                      内存占用
                    </div>
                    <div className="text-2xl font-bold text-blue-600">
                      {browserResource.memoryFormatted}
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 text-gray-500 text-sm mb-2">
                      <Chrome className="h-4 w-4" />
                      进程数量
                    </div>
                    <div className="text-2xl font-bold text-purple-600">
                      {browserResource.processCount}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Connection Info */}
            {isLive && (session.websocketUrl || session.debugUrl || session.webViewerUrl || session.cdpWsEndpoint) && (
              <div className="bg-white rounded-lg shadow-sm p-5">
                <h2 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <Wifi className="h-4 w-4" />
                  连接信息
                </h2>
                <div className="space-y-3">
                  {session.cdpWsEndpoint && (
                    <div>
                      <label className="block text-sm text-gray-500 mb-1">
                        CDP WebSocket Endpoint
                        <span className="ml-2 text-xs text-blue-500">(Chrome DevTools Protocol)</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 text-xs bg-gray-100 px-2 py-1.5 rounded truncate">
                          {session.cdpWsEndpoint}
                        </code>
                        <button
                          onClick={() => copyToClipboard(session.cdpWsEndpoint!, "cdp")}
                          className="text-gray-400 hover:text-gray-600 flex-shrink-0"
                        >
                          {copiedField === "cdp" ? (
                            <Check className="h-4 w-4 text-green-500" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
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
            )}

            {/* Session ended info for non-live sessions */}
            {!isLive && (
              <div className="bg-white rounded-lg shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                    <Monitor className="h-5 w-5" />
                    会话状态
                  </h2>
                </div>
                <div className="text-center py-6 text-gray-500">
                  <Monitor className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                  <p>此会话已结束，浏览器实例已释放</p>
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
                      <p className="text-gray-800 break-all bg-gray-50 p-2 rounded">{session.userAgent}</p>
                    </div>
                  )}
                  {session.proxy && (
                    <div>
                      <label className="block text-gray-500 mb-1">代理</label>
                      <p className="text-gray-800 bg-gray-50 p-2 rounded">{session.proxy}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Session Details */}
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
                  <span className="text-gray-500">状态</span>
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                    isLive
                      ? "bg-green-100 text-green-700"
                      : session.status === "failed"
                      ? "bg-red-100 text-red-700"
                      : "bg-gray-100 text-gray-600"
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${sessionService.getStatusColor(session.status)}`} />
                    {sessionService.getStatusLabel(session.status)}
                  </span>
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
                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-500">事件数</span>
                  <span className="text-gray-800">{session.eventCount}</span>
                </div>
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

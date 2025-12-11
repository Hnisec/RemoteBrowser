import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Minimize2,
  StopCircle,
  RefreshCw,
  Info,
  Copy,
  Check,
} from "lucide-react";
import { sessionService } from "@/services/session.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import type { Session } from "@/types/session";

export function SessionViewPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showReleaseConfirm, setShowReleaseConfirm] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Initial fetch on mount
  useEffect(() => {
    const loadSession = async () => {
      if (!id) return;

      try {
        setIsLoading(true);
        setError(null);
        const data = await sessionService.getSession(id);
        setSession(data);

        // Redirect if session is not live
        if (data.status !== "live") {
          navigate(`/sessions/${id}`);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load session");
      } finally {
        setIsLoading(false);
      }
    };

    loadSession();
  }, [id, navigate]);

  const handleRefresh = async () => {
    if (!id) return;
    try {
      const data = await sessionService.getSession(id);
      setSession(data);
      if (data.status !== "live") {
        navigate(`/sessions/${id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session");
    }
  };

  const handleReleaseSession = async () => {
    if (!id || isReleasing) return;

    try {
      setIsReleasing(true);
      await sessionService.releaseSession(id);
      // 释放成功后关闭当前标签页
      window.close();
      // 如果 window.close() 不生效（例如不是通过脚本打开的标签页），则导航到详情页
      navigate(`/ui/sessions/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to release session");
      setShowReleaseConfirm(false);
    } finally {
      setIsReleasing(false);
    }
  };

  const copyWebViewerUrl = async () => {
    if (!session?.webViewerUrl) return;
    try {
      await navigator.clipboard.writeText(session.webViewerUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch (err) {
      console.error("Failed to copy URL:", err);
    }
  };

  // Clipboard bridge handler
  const handleMessage = useCallback(async (event: MessageEvent) => {
    if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) {
      return;
    }
    try {
      switch (event.data.type) {
        case "requestClipboardRead":
          try {
            const text = await navigator.clipboard.readText();
            iframeRef.current.contentWindow?.postMessage(
              {
                type: "clipboardReadResponse",
                text: text,
                requestId: event.data.requestId,
              },
              "*"
            );
          } catch {
            iframeRef.current.contentWindow?.postMessage(
              {
                type: "clipboardReadResponse",
                error: "Failed to read clipboard",
                requestId: event.data.requestId,
              },
              "*"
            );
          }
          break;

        case "requestClipboardWrite":
          try {
            await navigator.clipboard.writeText(event.data.text);
            iframeRef.current.contentWindow?.postMessage(
              {
                type: "clipboardWriteResponse",
                success: true,
                requestId: event.data.requestId,
              },
              "*"
            );
          } catch {
            iframeRef.current.contentWindow?.postMessage(
              {
                type: "clipboardWriteResponse",
                success: false,
                error: "Failed to write to clipboard",
                requestId: event.data.requestId,
              },
              "*"
            );
          }
          break;
      }
    } catch (error) {
      console.error("Error handling clipboard bridge message:", error);
    }
  }, []);

  // Keyboard event handler for copy/paste
  const handleKeyDown = useCallback(async (event: KeyboardEvent) => {
    if (!containerRef.current?.contains(document.activeElement)) {
      return;
    }

    const isCtrlOrCmd = event.ctrlKey || event.metaKey;

    if (isCtrlOrCmd && (event.key === "c" || event.key === "C")) {
      event.preventDefault();
      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage({ type: "triggerCopy" }, "*");
      }
    } else if (isCtrlOrCmd && (event.key === "v" || event.key === "V")) {
      event.preventDefault();
      try {
        const text = await navigator.clipboard.readText();
        if (text && iframeRef.current?.contentWindow) {
          iframeRef.current.contentWindow.postMessage(
            { type: "triggerPaste", text: text },
            "*"
          );
        }
      } catch (error) {
        console.error("Failed to read clipboard for paste:", error);
      }
    }
  }, []);

  useEffect(() => {
    window.addEventListener("message", handleMessage);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("message", handleMessage);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [handleMessage, handleKeyDown]);

  // ESC key to exit fullscreen
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        navigate(`/sessions/${id}`);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate, id]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-gray-900 flex items-center justify-center">
        <div className="text-center text-white">
          <LoadingSpinner className="h-12 w-12 mx-auto mb-4" />
          <p>加载中...</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="fixed inset-0 bg-gray-900 flex items-center justify-center">
        <div className="text-center text-white max-w-md">
          <p className="text-red-400 mb-4">{error || "会话不存在"}</p>
          <button
            onClick={() => navigate("/sessions")}
            className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-md transition-colors inline-flex items-center"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            返回会话列表
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 bg-gray-900 flex flex-col"
      tabIndex={0}
      style={{ outline: "none" }}
    >
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 text-white">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/sessions/${id}`)}
            className="p-2 hover:bg-gray-700 rounded-md transition-colors"
            title="返回详情页 (ESC)"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            <span className="font-medium">
              {session.name || `会话 ${session.id.slice(0, 8)}`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {session.webViewerUrl && (
            <button
              onClick={copyWebViewerUrl}
              className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 rounded-md transition-colors"
              title="复制分享链接"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-4 w-4 text-green-400" />
                  <span>已复制</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>分享链接</span>
                </>
              )}
            </button>
          )}
          <button
            onClick={() => setShowInfo(!showInfo)}
            className={`p-2 rounded-md transition-colors ${
              showInfo ? "bg-gray-600" : "hover:bg-gray-700"
            }`}
            title="会话信息"
          >
            <Info className="h-5 w-5" />
          </button>
          <button
            onClick={handleRefresh}
            className="p-2 hover:bg-gray-700 rounded-md transition-colors"
            title="刷新"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
          <button
            onClick={() => navigate(`/sessions/${id}`)}
            className="p-2 hover:bg-gray-700 rounded-md transition-colors"
            title="退出全屏"
          >
            <Minimize2 className="h-5 w-5" />
          </button>
          <button
            onClick={() => setShowReleaseConfirm(true)}
            className="p-2 hover:bg-red-600 bg-red-500 rounded-md transition-colors"
            title="释放会话"
          >
            <StopCircle className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Info Panel */}
      {showInfo && (
        <div className="absolute top-14 right-4 w-72 bg-gray-800 text-white rounded-lg shadow-xl border border-gray-700 p-4 z-10">
          <h3 className="font-semibold mb-3">会话信息</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">ID</span>
              <span className="font-mono">{session.id.slice(0, 12)}...</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">状态</span>
              <span className="text-green-400">
                {sessionService.getStatusLabel(session.status)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">时长</span>
              <span>{sessionService.formatDuration(session.duration)}</span>
            </div>
            {session.dimensions && (
              <div className="flex justify-between">
                <span className="text-gray-400">分辨率</span>
                <span>
                  {session.dimensions.width} x {session.dimensions.height}
                </span>
              </div>
            )}
            {session.projectName && (
              <div className="flex justify-between">
                <span className="text-gray-400">项目</span>
                <span>{session.projectName}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Browser View */}
      <div className="flex-1 overflow-hidden">
        {session.debugUrl ? (
          <iframe
            ref={iframeRef}
            src={`${session.debugUrl}${
              session.debugUrl.includes("?") ? "&" : "?"
            }clipboardBridge=true`}
            sandbox="allow-same-origin allow-scripts allow-clipboard-write allow-clipboard-read allow-forms allow-modals allow-popups"
            className="w-full h-full border-0"
            allow="clipboard-read; clipboard-write"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400">
            <p>无法加载浏览器视图</p>
          </div>
        )}
      </div>

      {/* Release Confirmation Dialog */}
      {showReleaseConfirm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-gray-800 text-white rounded-lg p-6 max-w-md mx-4 shadow-xl border border-gray-700">
            <h2 className="text-xl font-bold mb-2">释放会话</h2>
            <p className="text-gray-400 mb-6">
              确定要释放这个会话吗？浏览器实例将被关闭，此操作无法撤销。
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowReleaseConfirm(false)}
                disabled={isReleasing}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-md transition-colors disabled:opacity-50"
              >
                取消
              </button>
              <button
                onClick={handleReleaseSession}
                disabled={isReleasing}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 rounded-md transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isReleasing && <LoadingSpinner className="h-4 w-4" />}
                释放
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

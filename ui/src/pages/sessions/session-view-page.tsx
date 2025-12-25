import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { sessionService } from "@/services/session.service";
import { authService } from "@/services/auth.service";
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

  // Update document title with session name
  useEffect(() => {
    if (session) {
      const sessionName = session.name || `会话 ${session.id.slice(0, 8)}`;
      document.title = `${sessionName} - 远程浏览器`;
    }
    return () => {
      document.title = "Steel Browser";
    };
  }, [session]);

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
            className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-md transition-colors"
          >
            返回会话列表
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0"
      tabIndex={0}
      style={{ outline: "none" }}
    >
      {/* Full-screen Browser View */}
      {session.debugUrl ? (
        <iframe
          ref={iframeRef}
          src={`${session.debugUrl}${
            session.debugUrl.includes("?") ? "&" : "?"
          }clipboardBridge=true&token=${encodeURIComponent(authService.getCachedToken() || "")}`}
          sandbox="allow-same-origin allow-scripts allow-clipboard-write allow-clipboard-read allow-forms allow-modals allow-popups"
          className="w-full h-full border-0"
          allow="clipboard-read; clipboard-write"
        />
      ) : (
        <div className="flex items-center justify-center h-full bg-gray-900 text-gray-400">
          <p>无法加载浏览器视图</p>
        </div>
      )}
    </div>
  );
}

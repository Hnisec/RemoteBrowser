import { env } from "@/env";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ExternalLink, Loader2 } from "lucide-react";

export default function SessionDevTools() {
  const { id: sessionId } = useParams();
  const [pageId, setPageId] = useState<string | null>(null);
  const [devtoolsUrl, setDevtoolsUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!sessionId) return;

    const wsUrl = `${env.VITE_WS_URL}/v1/sessions/pageId?sessionId=${sessionId}`;
    const ws = new WebSocket(wsUrl);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setPageId(data.pageId);
      } catch (e) {
        console.error("Failed to parse pageId message:", e);
      }
    };

    ws.onerror = (error) => {
      console.error("PageId WebSocket error:", error);
      setIsLoading(false);
    };

    return () => {
      ws.close();
    };
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;

    const url = pageId
      ? `${env.VITE_API_URL}/v1/devtools/inspector.html?sessionId=${sessionId}&pageId=${pageId}`
      : `${env.VITE_API_URL}/v1/devtools/inspector.html?sessionId=${sessionId}`;

    setDevtoolsUrl(url);
    setIsLoading(false);
  }, [sessionId, pageId]);

  const openDevTools = () => {
    if (devtoolsUrl) {
      window.open(devtoolsUrl, "_blank", "width=1200,height=800");
    }
  };

  if (!sessionId) {
    return <div className="flex items-center justify-center h-full">No session selected</div>;
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">正在加载 DevTools...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-semibold">Chrome DevTools</h2>
        <p className="text-muted-foreground max-w-md">
          由于浏览器安全限制，Chrome DevTools 无法在 iframe 中嵌入。点击下方按钮在新窗口中打开 DevTools。
        </p>
      </div>

      <Button
        onClick={openDevTools}
        size="lg"
        className="gap-2"
        disabled={!devtoolsUrl}
      >
        <ExternalLink className="h-4 w-4" />
        在新窗口打开 DevTools
      </Button>

      {devtoolsUrl && (
        <div className="text-xs text-muted-foreground">
          <p>或直接访问:</p>
          <a
            href={devtoolsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 hover:underline break-all"
          >
            {devtoolsUrl}
          </a>
        </div>
      )}
    </div>
  );
}

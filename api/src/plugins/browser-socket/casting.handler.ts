import { IncomingMessage } from "http";
import puppeteer, { Browser, CDPSession, Page } from "puppeteer-core";
import { Duplex } from "stream";
import WebSocket, { Server } from "ws";

import { env } from "../../env.js";
import { SessionService } from "../../services/session.service.js";
import {
  CloseTabEvent,
  GetSelectedTextEvent,
  KeyEvent,
  MouseEvent,
  NavigationEvent,
  PageInfo,
} from "../../types/casting.js";
import { getPageFavicon, getPageTitle, navigatePage } from "../../utils/casting.js";

export async function handleCastSession(
  request: IncomingMessage,
  socket: Duplex,
  head: Buffer,
  wss: Server,
  sessionService: SessionService,
  params: Record<string, string> | undefined,
): Promise<void> {
  // Parse query parameters to get sessionId
  const queryParams = new URLSearchParams(request.url?.split("?")[1] || "");
  const sessionId = queryParams.get("sessionId");

  if (!sessionId) {
    console.error("Cast Session ID not found in query params");
    socket.destroy();
    return;
  }

  // Get session by ID
  const session = await sessionService.getSession(sessionId);
  if (!session) {
    console.error(`Cast Session ${sessionId} not found`);
    socket.destroy();
    return;
  }

  // Check if session has a browser
  if (!session.sessionBrowser || !session.sessionBrowser.isRunning()) {
    console.error(`Session ${sessionId} does not have a running browser`);
    socket.destroy();
    return;
  }

  const requestedPageId = params?.pageId || queryParams.get("pageId") || null;
  const requestedPageIndex = params?.pageIndex || queryParams.get("pageIndex") || null;

  const tabDiscoveryMode =
    queryParams.get("tabInfo") === "true" || (!requestedPageId && !requestedPageIndex);

  const { height, width } = (session.dimensions as { width: number; height: number }) ?? {
    width: 1920,
    height: 1080,
  };

  wss.handleUpgrade(request, socket, head, async (ws) => {
    let browser: Browser | null = null;
    let targetPage: Page | null = null;
    let targetClient: CDPSession | null = null;
    let targetPageId: string | null = null;

    const activePages = new Map<string, Page>();

    let heartbeatInterval: NodeJS.Timeout | null = null;

    // Register this WebSocket connection with the session
    session.websocketConnections = session.websocketConnections || new Set();
    session.websocketConnections.add(ws);

    const handleSessionCleanup = () => {
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
      }

      if (targetPage) {
        targetPage.removeAllListeners("framenavigated");
      }

      // Clean up screencast
      if (targetClient) {
        try {
          targetClient.send("Page.stopScreencast").catch((err) => {
            // Ignore errors about closed targets or invalid sessions
            const errMsg = err.message?.toLowerCase() || "";
            if (!errMsg.includes("target closed") && !errMsg.includes("session with given id")) {
              console.error("Error stopping screencast:", err);
            }
          });

          targetClient.detach().catch((err) => {
            // Ignore errors about closed targets or invalid sessions
            const errMsg = err.message?.toLowerCase() || "";
            if (!errMsg.includes("target closed") && !errMsg.includes("session with given id")) {
              console.error("Error detaching client:", err);
            }
          });

          targetClient = null;
        } catch (err) {
          console.error("Error during screencast cleanup:", err);
        }
      }

      // Unregister this WebSocket connection from the session
      session.websocketConnections?.delete(ws);

      // Note: We don't disconnect the browser because it's owned by the session
      // The session will manage browser lifecycle
      browser = null;

      // Force garbage collection if available (Node.js with --expose-gc flag)
      if (global.gc) {
        try {
          global.gc();
        } catch (err) {
          console.error("Error during garbage collection:", err);
        }
      }
    };

    const sendTabList = async () => {
      try {
        if (ws.readyState !== WebSocket.OPEN || !tabDiscoveryMode) return;

        const tabList: PageInfo[] = [];

        for (const [pageId, page] of activePages.entries()) {
          tabList.push({
            id: pageId,
            url: page.url(),
            title: await getPageTitle(page),
            favicon: await getPageFavicon(page),
          });
        }

        ws.send(
          JSON.stringify({
            type: "tabList",
            tabs: tabList,
            firstTabId: tabList.length > 0 ? tabList[0].id : null,
          }),
        );
      } catch (error) {
        console.error("Error sending tab list:", error);
      }
    };

    const findTargetPage = async (
      pages: Page[],
    ): Promise<{ page: Page; pageId: string } | null> => {
      if (tabDiscoveryMode) return null; // No target page in tab discovery mode

      if (requestedPageId) {
        for (const page of pages) {
          try {
            //@ts-expect-error
            const pageId = page.target()._targetId;
            if (pageId === requestedPageId) {
              return { page, pageId };
            }
          } catch (err) {
            console.error("Error accessing page target ID:", err);
          }
        }
      } else if (requestedPageIndex) {
        const index = parseInt(requestedPageIndex, 10);
        if (index >= 0 && index < pages.length) {
          const page = pages[index];
          //@ts-expect-error
          const pageId = page.target()._targetId;
          return { page, pageId };
        }
      }

      return null;
    };

    try {
      // Get browser from session
      browser = session.sessionBrowser.getBrowser();

      if (!browser) {
        console.error("Failed to get browser from session");
        socket.destroy();
        return;
      }

      const pages = await browser.pages();

      if (tabDiscoveryMode) {
        for (const page of pages) {
          //@ts-expect-error
          const pageId = page.target()._targetId;
          activePages.set(pageId, page);
        }

        // Initial tab list
        await sendTabList();

        // Setup page creation/deletion tracking
        browser.on("targetcreated", async (target) => {
          if (target.type() === "page") {
            try {
              const page = await target.asPage();
              //@ts-expect-error
              const pageId = target._targetId;
              activePages.set(pageId, page);

              // Get the target URL - this is the URL the page is supposed to navigate to
              const targetUrl = target.url();
              const currentPageUrl = page.url();

              console.log(
                `[TabDiscovery] New page created: pageId=${pageId}, targetUrl=${targetUrl}, currentPageUrl=${currentPageUrl}`,
              );

              // If the page is about:blank but has a target URL, wait for navigation
              // This handles cases where links with target="_blank" create new tabs
              if (
                (currentPageUrl === "about:blank" || currentPageUrl === "") &&
                targetUrl &&
                targetUrl !== "about:blank" &&
                targetUrl !== ""
              ) {
                console.log(
                  `[TabDiscovery] Page is blank but has target URL, waiting for navigation to: ${targetUrl}`,
                );

                // Wait for navigation to start (with timeout)
                try {
                  await Promise.race([
                    page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 5000 }),
                    new Promise((resolve) => setTimeout(resolve, 5000)),
                  ]);
                } catch (navErr) {
                  // Navigation might already be complete or timed out
                  console.log(
                    `[TabDiscovery] Navigation wait completed or timed out for page ${pageId}`,
                  );

                  // Check if the page is still blank after waiting
                  const urlAfterWait = page.url();
                  if (urlAfterWait === "about:blank" || urlAfterWait === "") {
                    console.log(
                      `[TabDiscovery] Page still blank after wait, attempting to navigate to: ${targetUrl}`,
                    );
                    // Try to navigate to the target URL if page is still blank
                    try {
                      await page.goto(targetUrl, {
                        waitUntil: "domcontentloaded",
                        timeout: 10000,
                      });
                    } catch (gotoErr) {
                      console.error(`[TabDiscovery] Failed to navigate to ${targetUrl}:`, gotoErr);
                    }
                  }
                }
              } else if (currentPageUrl === "about:blank" || currentPageUrl === "") {
                // For pages that are still about:blank without a target URL,
                // wait a short time to see if they start loading, then check opener
                await new Promise((resolve) => setTimeout(resolve, 500));

                // After waiting, check if page has started loading
                const urlAfterWait = page.url();
                if (urlAfterWait === "about:blank" || urlAfterWait === "") {
                  // Try to get the intended URL from the page's opener
                  try {
                    const openerUrl = await page.evaluate(() => {
                      // Check if the page has opener information
                      if (window.opener) {
                        return window.opener.location?.href || null;
                      }
                      return null;
                    });
                    console.log(`[TabDiscovery] Page opener URL: ${openerUrl}`);
                  } catch {
                    // Ignore errors accessing opener
                  }
                }
              }

              await sendTabList();

              // Notify frontend that the new tab should be activated
              // When a link opens a new tab, the browser usually activates it
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: "activeTabChange",
                    pageId,
                  }),
                );
              }
            } catch (err) {
              console.error("Error handling new target:", err);
            }
          }
        });

        browser.on("targetdestroyed", async (target) => {
          if (target.type() === "page") {
            try {
              //@ts-expect-error
              const pageId = target._targetId;
              console.log(
                `[TabDiscovery] Target destroyed: pageId=${pageId}, wasTracked=${activePages.has(
                  pageId,
                )}`,
              );
              if (activePages.has(pageId)) {
                activePages.delete(pageId);

                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(
                    JSON.stringify({
                      type: "tabClosed",
                      pageId,
                    }),
                  );

                  await sendTabList();
                }
              }
            } catch (err) {
              console.error("Error handling destroyed target:", err);
            }
          }
        });

        // Setup heartbeat to detect dead connections
        heartbeatInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.ping();
            } catch (err) {
              console.error("Error sending ping:", err);
              handleSessionCleanup();
            }
          } else {
            handleSessionCleanup();
          }
        }, 30000);

        ws.on("close", () => {
          handleSessionCleanup();
        });

        ws.on("error", (err) => {
          console.error("Tab discovery WebSocket error:", err);
          handleSessionCleanup();
        });

        return;
      } else {
        // Re-fetch pages to ensure we have the latest list (handles race conditions with new tabs)
        const currentPages = await browser.pages();
        const targetResult = await findTargetPage(currentPages);

        if (!targetResult) {
          console.error(
            `Target page not found for ${
              requestedPageId ? `pageId=${requestedPageId}` : `pageIndex=${requestedPageIndex}`
            }`,
          );
          socket.destroy();
          return;
        }

        targetPage = targetResult.page;
        targetPageId = targetResult.pageId;

        await targetPage.bringToFront();

        // Setup screencast for the target page
        targetClient = await targetPage.target().createCDPSession();

        ws.on("message", async (message) => {
          try {
            const data:
              | MouseEvent
              | KeyEvent
              | NavigationEvent
              | CloseTabEvent
              | GetSelectedTextEvent = JSON.parse(message.toString());
            const { type } = data;

            if (!targetClient || !targetPage) {
              console.error("No target page or client available for input handling");
              return;
            }

            switch (type) {
              case "mouseEvent": {
                const { event } = data as MouseEvent;
                try {
                  await targetClient.send("Input.dispatchMouseEvent", {
                    type: event.type,
                    x: event.x,
                    y: event.y,
                    button: event.button,
                    buttons: event.button === "none" ? 0 : 1,
                    clickCount: event.clickCount || 1,
                    modifiers: event.modifiers || 0,
                    deltaX: event.deltaX,
                    deltaY: event.deltaY,
                  });
                } catch (inputError) {
                  // Ignore TargetCloseError - page was closed during input
                  if (inputError instanceof Error && inputError.name !== "TargetCloseError") {
                    console.error("Mouse event error:", inputError.message);
                  }
                }
                break;
              }
              case "keyEvent": {
                const { event } = data as KeyEvent;
                try {
                  await targetClient.send("Input.dispatchKeyEvent", {
                    type: event.type,
                    text: event.text,
                    unmodifiedText: event.text ? event.text.toLowerCase() : undefined,
                    code: event.code,
                    key: event.key,
                    windowsVirtualKeyCode: event.keyCode,
                    nativeVirtualKeyCode: event.keyCode,
                    modifiers: event.modifiers || 0,
                    autoRepeat: false,
                    isKeypad: false,
                    isSystemKey: false,
                  });
                } catch (inputError) {
                  // Ignore TargetCloseError - page was closed during input
                  if (inputError instanceof Error && inputError.name !== "TargetCloseError") {
                    console.error("Key event error:", inputError.message);
                  }
                }
                break;
              }
              case "navigation": {
                const { event } = data as NavigationEvent;
                try {
                  await navigatePage(event, targetPage);
                } catch (navError) {
                  console.error("Navigation error (non-fatal):", navError);
                  // Navigation errors should not break the connection
                  // Just log and continue
                }
                break;
              }
              case "closeTab": {
                const { pageId } = data as CloseTabEvent;
                await targetPage?.close();
                if (activePages.has(pageId)) {
                  activePages.delete(pageId);
                }
                break;
              }
              case "getSelectedText": {
                try {
                  const selectedText = await targetPage.evaluate(() => {
                    const selection = window.getSelection();
                    return selection ? selection.toString() : "";
                  });

                  // Send the selected text back to the client
                  ws.send(
                    JSON.stringify({
                      type: "selectedTextResponse",
                      pageId: (data as GetSelectedTextEvent).pageId,
                      text: selectedText,
                    }),
                  );
                } catch (error) {
                  console.error("Failed to get selected text:", error);
                  ws.send(
                    JSON.stringify({
                      type: "selectedTextResponse",
                      pageId: (data as GetSelectedTextEvent).pageId,
                      text: "",
                      error: error instanceof Error ? error.message : "Unknown error",
                    }),
                  );
                }
                break;
              }

              default:
                console.warn("Unknown event type:", type);
            }
          } catch (err) {
            // Silently ignore TargetCloseError - expected when page closes during operation
            if (err instanceof Error && err.name === "TargetCloseError") {
              return;
            }
            console.error("Error handling WebSocket message:", err);
          }
        });

        // Setup device metrics and start screencast
        console.log(
          `[Cast] Setting up screencast for session ${sessionId}, page ${targetPageId}, url=${targetPage.url()}`,
        );

        await targetClient.send("Page.setDeviceMetricsOverride", {
          screenHeight: height,
          screenWidth: width,
          width,
          height,
          mobile: false,
          screenOrientation: { angle: 90, type: "landscapePrimary" },
          deviceScaleFactor: 1,
        });

        console.log(`[Cast] Starting screencast for session ${sessionId}`);
        await targetClient.send("Page.startScreencast", {
          format: "jpeg",
          quality: 75,
          maxWidth: width,
          maxHeight: height,
        });
        console.log(`[Cast] Screencast started successfully for session ${sessionId}`);

        // If the page is still loading or is about:blank, wait for it to be ready
        // and force a visual update to trigger screencast frames
        const currentUrl = targetPage.url();
        if (currentUrl === "about:blank" || currentUrl === "") {
          console.log(`[Cast] Page is blank, waiting for navigation...`);
          // Wait a bit for the page to start loading
          await new Promise((resolve) => setTimeout(resolve, 500));
        }

        // Force a visual update by triggering a small viewport change
        // This helps Chrome start sending screencast frames
        try {
          await targetClient.send("Page.bringToFront");
        } catch (e) {
          // Ignore errors
        }

        // Listen for page navigation to ensure screencast updates after navigation
        targetPage.on("framenavigated", async (frame) => {
          // Only care about main frame navigation
          if (frame === targetPage?.mainFrame()) {
            console.log(`[Cast] Main frame navigated to: ${frame.url()}`);
            // Force a visual update after navigation
            try {
              await targetClient?.send("Page.bringToFront");
            } catch (e) {
              // Ignore errors
            }
          }
        });

        // Handle screencast frames
        let frameCount = 0;
        targetClient.on("Page.screencastFrame", async ({ data, sessionId: frameSessionId }) => {
          try {
            frameCount++;
            if (frameCount <= 3) {
              console.log(
                `[Cast] Received screencast frame #${frameCount} for page ${targetPageId}`,
              );
            }

            // Acknowledge the frame right away to free up memory
            await targetClient?.send("Page.screencastFrameAck", { sessionId: frameSessionId });

            if (ws.readyState === WebSocket.OPEN) {
              // Get page metadata
              const title = await getPageTitle(targetPage!);
              const favicon = await getPageFavicon(targetPage!);

              // Send frame data
              ws.send(
                JSON.stringify({
                  pageId: targetPageId,
                  url: targetPage?.url(),
                  title,
                  favicon,
                  data,
                }),
              );
            }
          } catch (err) {
            console.error("Error in Page.screencastFrame handler:", err);
          }
        });

        // Cleanup when target is destroyed
        browser.on("targetdestroyed", async (target) => {
          if (target.type() === "page") {
            try {
              //@ts-expect-error
              const pageId = target._targetId;
              console.log(
                `[Cast] Target destroyed: pageId=${pageId}, targetPageId=${targetPageId}`,
              );

              if (pageId === targetPageId) {
                console.log(`[Cast] Current target page was destroyed, sending targetClosed event`);
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(
                    JSON.stringify({
                      type: "targetClosed",
                      pageId: targetPageId,
                    }),
                  );
                }

                // Cleanup and close connection
                handleSessionCleanup();
                ws.close();
              }
            } catch (err) {
              console.error("Error handling destroyed target:", err);
            }
          }
        });

        // Setup heartbeat to detect dead connections
        heartbeatInterval = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.ping();
            } catch (err) {
              console.error("Error sending ping:", err);
              handleSessionCleanup();
            }
          } else {
            handleSessionCleanup();
          }
        }, 30000);

        // Cleanup on WebSocket closure
        ws.on("close", () => {
          handleSessionCleanup();
        });

        // Handle errors
        ws.on("error", (err) => {
          console.error("Cast WebSocket error:", err);
          handleSessionCleanup();
        });
      }
    } catch (err) {
      // Silently handle TargetCloseError - expected when page closes
      if (!(err instanceof Error && err.name === "TargetCloseError")) {
        console.error("Error in cast session:", err);
      }
      handleSessionCleanup();
      socket.destroy();
    }
  });
}

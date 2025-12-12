import { FastifyBaseLogger } from "fastify";
import { mkdir, rm } from "fs/promises";
import os from "os";
import path, { dirname } from "path";
import { fileURLToPath } from "url";
import { v4 as uuidv4 } from "uuid";
import { env } from "../env.js";
import { BrowserFingerprintWithHeaders } from "fingerprint-generator";
import { CredentialsOptions, SessionDetails } from "../modules/sessions/sessions.schema.js";
import { BrowserLauncherOptions, OptimizeBandwidthOptions } from "../types/index.js";
import { IProxyServer, ProxyServer } from "../utils/proxy.js";
import { getBaseUrl, getUrl } from "../utils/url.js";
import { CDPService } from "./cdp/cdp.service.js";
import { CookieData } from "./context/types.js";
import { FileService } from "./file.service.js";
import { TimezoneFetcher } from "./timezone-fetcher.service.js";
import { deepMerge } from "../utils/context.js";
import { ISessionStore, RuntimeSession } from "./session-store.interface.js";
import { InMemorySessionStore } from "./session-store.memory.js";
import { SessionBrowser } from "./session-browser.js";

const sessionStats = {
  duration: 0,
  eventCount: 0,
  timeout: 0,
  creditsUsed: 0,
  proxyTxBytes: 0,
  proxyRxBytes: 0,
};

const defaultSession = {
  status: "idle" as SessionDetails["status"],
  websocketUrl: getBaseUrl("ws"),
  debugUrl: getUrl("v1/sessions/debug"),
  debuggerUrl: getUrl("v1/devtools/inspector.html"),
  sessionViewerUrl: getBaseUrl(),
  dimensions: { width: 1920, height: 1080 },
  userAgent: "",
  isSelenium: false,
  proxy: "",
  solveCaptcha: false,
};

export type ProxyFactory = (proxyUrl: string) => Promise<IProxyServer> | IProxyServer;

/**
 * SessionService - Phase 1: Multi-session support (Fixed for独立浏览器)
 *
 * Key changes:
 * - Each session has its own independent Browser process (SessionBrowser)
 * - Dynamic port allocation to avoid conflicts
 * - Shared CDPService only for default configs
 * - Automatic idle session cleanup
 */
export class SessionService {
  private logger: FastifyBaseLogger;
  private cdpService: CDPService; // Shared CDPService for defaults only
  private fileService: FileService;
  private timezoneFetcher: TimezoneFetcher;
  public proxyFactory: ProxyFactory = (proxyUrl) => new ProxyServer(proxyUrl);

  // Phase 1: Multi-session support
  private sessionStore: ISessionStore;
  private maxConcurrentSessions: number;
  private idleTimeoutMs: number;
  private cleanupIntervalId: NodeJS.Timeout | null = null;

  // Backward compatibility: pastSessions array
  public pastSessions: RuntimeSession[] = [];

  constructor(config: {
    cdpService: CDPService; // Required for default configs
    fileService: FileService;
    logger: FastifyBaseLogger;
    sessionStore?: ISessionStore;
    maxConcurrentSessions?: number;
    idleTimeoutMs?: number;
  }) {
    this.cdpService = config.cdpService;
    this.fileService = config.fileService;
    this.logger = config.logger;
    this.timezoneFetcher = new TimezoneFetcher(config.logger);

    // Initialize session store (default to in-memory)
    this.sessionStore = config.sessionStore || new InMemorySessionStore(this.logger);
    this.maxConcurrentSessions = config.maxConcurrentSessions || env.MAX_CONCURRENT_SESSIONS;
    this.idleTimeoutMs = config.idleTimeoutMs || 30 * 60 * 1000; // 30 minutes default

    this.logger.info(
      {
        maxConcurrentSessions: this.maxConcurrentSessions,
        idleTimeoutMs: this.idleTimeoutMs,
        storeType: this.sessionStore.constructor.name,
      },
      "[SessionService] Initialized with multi-session support (独立浏览器 mode)",
    );

    // Start idle session cleanup monitor
    this.startIdleSessionMonitor();
  }

  /**
   * Backward compatibility: get the most recently created session
   * @deprecated Use getSession(sessionId) instead
   */
  public get activeSession(): RuntimeSession {
    // For backward compatibility, return a mock idle session
    // In Phase 1, clients should use sessionId explicitly
    return {
      id: "default",
      createdAt: new Date().toISOString(),
      ...defaultSession,
      ...sessionStats,
      userAgent: "",
      dimensions: { width: 1920, height: 1080 },
      completion: Promise.resolve(),
      complete: () => {},
      proxyServer: undefined,
      sessionBrowser: null as any,
      lastActivityAt: Date.now(),
    };
  }

  /**
   * Get a session by ID
   */
  public async getSession(sessionId: string): Promise<RuntimeSession | null> {
    const session = await this.sessionStore.get(sessionId);
    if (session) {
      await this.sessionStore.updateActivity(sessionId);
    }
    return session;
  }

  /**
   * Get all active sessions
   */
  public async getAllSessions(): Promise<RuntimeSession[]> {
    return this.sessionStore.getAll();
  }

  /**
   * Get session count
   */
  public async getSessionCount(): Promise<number> {
    return this.sessionStore.size();
  }

  /**
   * Get metrics for monitoring
   */
  public async getMetrics() {
    const count = await this.sessionStore.size();
    return {
      activeSessions: count,
      maxSessions: this.maxConcurrentSessions,
      utilizationPercent: (count / this.maxConcurrentSessions) * 100,
      memoryUsage: process.memoryUsage(),
      pastSessionsCount: this.pastSessions.length,
    };
  }

  public async startSession(options: {
    sessionId?: string;
    proxyUrl?: string;
    userAgent?: string;
    sessionContext?: {
      cookies?: CookieData[];
      localStorage?: Record<string, Record<string, any>>;
    };
    isSelenium?: boolean;
    fingerprint?: BrowserFingerprintWithHeaders;
    logSinkUrl?: string;
    userDataDir?: string;
    persist?: boolean;
    blockAds?: boolean;
    optimizeBandwidth?: boolean | OptimizeBandwidthOptions;
    extensions?: string[];
    timezone?: string;
    dimensions?: { width: number; height: number };
    extra?: Record<string, Record<string, string>>;
    credentials: CredentialsOptions;
    skipFingerprintInjection?: boolean;
    userPreferences?: Record<string, any>;
    deviceConfig?: { device: "desktop" | "mobile" };
    headless?: boolean;
    userId?: string; // Optional: for multi-tenant support
    projectId?: string; // Optional: project association
    name?: string; // Optional: session name
    targetUrl?: string; // Optional: target URL for the session
  }): Promise<SessionDetails> {
    const {
      sessionId,
      proxyUrl,
      isSelenium,
      userDataDir,
      persist,
      headless,
      dimensions,
      userId,
      projectId,
      name,
      targetUrl,
    } = options;

    // Check concurrent session limit
    const currentCount = await this.sessionStore.size();
    if (currentCount >= this.maxConcurrentSessions) {
      throw new Error(
        `Maximum concurrent sessions (${this.maxConcurrentSessions}) reached. ` +
          `Please release an existing session or increase the limit.`,
      );
    }

    if (isSelenium) {
      throw new Error("Selenium mode is not supported in multi-session mode (Phase 1)");
    }

    const newSessionId = sessionId || uuidv4();

    // Create session object with Promise (Node.js 20 compatible)
    let complete: (value: void) => void = () => {};
    const completion = new Promise<void>((resolve) => {
      complete = resolve;
    });

    const finalDimensions = dimensions || this.cdpService.getDimensions();

    // Create independent browser for this session
    const sessionBrowser = new SessionBrowser(this.logger);

    const session: RuntimeSession = {
      id: newSessionId,
      createdAt: new Date().toISOString(),
      ...defaultSession,
      ...sessionStats,
      status: "live",
      proxy: proxyUrl,
      solveCaptcha: false,
      dimensions: finalDimensions,
      isSelenium: false,
      userAgent: this.cdpService.getUserAgent() || "",
      completion,
      complete,
      proxyServer: undefined,
      sessionBrowser,
      lastActivityAt: Date.now(),
      userId,
      projectId,
      name,
      targetUrl,
      userDataDir: undefined, // Will be set after creating directory
      persist: persist ?? false,
      websocketConnections: new Set(), // Initialize WebSocket connection set
    };

    // Set up user data directory (each session has its own)
    const finalUserDataDir =
      userDataDir || persist === true
        ? path.join(
            dirname(fileURLToPath(import.meta.url)),
            "..",
            "..",
            "user-data-dir",
            newSessionId,
          )
        : path.join(os.tmpdir(), "steel-chrome", newSessionId);
    await mkdir(finalUserDataDir, { recursive: true });

    // Save userDataDir to session for cleanup
    session.userDataDir = finalUserDataDir;

    // Set up proxy if needed
    if (proxyUrl) {
      try {
        session.proxyServer = await this.proxyFactory(proxyUrl);
        await session.proxyServer.listen();
      } catch (error) {
        this.logger.error({ sessionId: newSessionId, error }, "Failed to start proxy");
        throw error;
      }
    }

    try {
      // Launch independent browser for this session
      this.logger.info(
        {
          sessionId: newSessionId,
          userDataDir: finalUserDataDir,
          proxyUrl: session.proxyServer?.url,
        },
        "[SessionService] Launching independent browser",
      );

      await sessionBrowser.launch({
        headless: headless ?? env.CHROME_HEADLESS,
        proxyUrl: session.proxyServer?.url,
        userDataDir: finalUserDataDir,
        dimensions: finalDimensions,
      });

      // Register callback for unexpected browser disconnect
      sessionBrowser.onDisconnect(() => {
        this.handleBrowserDisconnect(newSessionId);
      });

      // Navigate to target URL if provided
      if (targetUrl) {
        const browser = sessionBrowser.getBrowser();
        if (browser) {
          const pages = await browser.pages();
          const page = pages[0] || (await browser.newPage());
          try {
            this.logger.info(
              { sessionId: newSessionId, targetUrl },
              "[SessionService] Navigating to target URL",
            );
            await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
          } catch (navError) {
            this.logger.warn(
              { sessionId: newSessionId, targetUrl, error: navError },
              "[SessionService] Failed to navigate to target URL, continuing with blank page",
            );
          }
        }
      }

      // Update session with browser details
      const browser = sessionBrowser.getBrowser();

      // Get the actual CDP WebSocket endpoint from the browser instance
      const cdpWsEndpoint = sessionBrowser.getWsEndpoint();

      Object.assign(session, {
        websocketUrl: getUrl("v1/sessions/cast") + `?sessionId=${newSessionId}`,
        debugUrl: getUrl("v1/sessions/debug") + `?sessionId=${newSessionId}`,
        debuggerUrl: getUrl("v1/devtools/inspector.html") + `?sessionId=${newSessionId}`,
        sessionViewerUrl: getUrl("ui/sessions") + `/${newSessionId}`,
        cdpWsEndpoint, // Actual Chrome DevTools Protocol WebSocket endpoint
        userAgent: this.cdpService.getUserAgent() || session.userAgent,
        dimensions: finalDimensions,
      });

      // Store session
      await this.sessionStore.set(newSessionId, session);

      this.logger.info(
        {
          sessionId: newSessionId,
          userId,
          totalSessions: await this.sessionStore.size(),
          browserPid: browser?.process()?.pid,
        },
        "[SessionService] Session started successfully with independent browser",
      );

      return session;
    } catch (error) {
      // Clean up on failure
      await sessionBrowser.shutdown();
      await session.proxyServer?.close(true);

      this.logger.error(
        {
          sessionId: newSessionId,
          error,
        },
        "[SessionService] Failed to start session",
      );

      throw error;
    }
  }

  /**
   * Handle unexpected browser disconnect
   * Updates session status and cleans up resources without trying to close the already-disconnected browser
   */
  private async handleBrowserDisconnect(sessionId: string): Promise<void> {
    this.logger.warn({ sessionId }, "[SessionService] Handling unexpected browser disconnect");

    const session = await this.sessionStore.get(sessionId);
    if (!session) {
      this.logger.warn(
        { sessionId },
        "[SessionService] Session not found during disconnect handling, may have been already cleaned up",
      );
      return;
    }

    try {
      // Update session status to "failed" to indicate unexpected termination
      session.status = "failed";
      session.complete();
      session.duration = new Date().getTime() - new Date(session.createdAt).getTime();

      if (session.proxyServer) {
        session.proxyTxBytes = session.proxyServer.txBytes;
        session.proxyRxBytes = session.proxyServer.rxBytes;
      }

      // Close all active WebSocket connections with error message
      if (session.websocketConnections && session.websocketConnections.size > 0) {
        this.logger.info(
          {
            sessionId,
            connectionCount: session.websocketConnections.size,
          },
          "[SessionService] Closing WebSocket connections due to browser disconnect",
        );

        for (const ws of session.websocketConnections) {
          try {
            if (ws.readyState === 1) {
              // WebSocket.OPEN
              // Send a message to inform clients about the disconnect
              ws.send(
                JSON.stringify({
                  type: "browserDisconnected",
                  sessionId,
                  message: "Browser process terminated unexpectedly",
                }),
              );
              ws.close(1011, "Browser disconnected");
            }
          } catch (error) {
            this.logger.warn(
              { sessionId, error },
              "[SessionService] Error closing WebSocket connection during disconnect handling",
            );
          }
        }
        session.websocketConnections.clear();
      }

      // Close proxy
      await session.proxyServer?.close(true);

      // Clean up temporary user data directory if not persisting
      if (session.userDataDir && !session.persist) {
        await this.cleanupUserDataDir(sessionId, session.userDataDir);
      }

      // Remove from active sessions store
      await this.sessionStore.delete(sessionId);

      // Add to past sessions for history (if needed)
      this.pastSessions.push(session);

      this.logger.info(
        {
          sessionId,
          duration: session.duration,
          remainingSessions: await this.sessionStore.size(),
        },
        "[SessionService] Session cleaned up after unexpected browser disconnect",
      );
    } catch (error) {
      this.logger.error(
        { sessionId, error },
        "[SessionService] Error during browser disconnect handling",
      );

      // Force remove from store even if cleanup fails
      try {
        await this.sessionStore.delete(sessionId);
      } catch (deleteError) {
        this.logger.error(
          { sessionId, error: deleteError },
          "[SessionService] Failed to delete session from store",
        );
      }
    }
  }

  /**
   * End a specific session by ID
   */
  public async endSession(sessionId?: string): Promise<SessionDetails> {
    // Backward compatibility: if no sessionId provided, end the "first" session
    if (!sessionId) {
      const sessions = await this.sessionStore.getAll();
      if (sessions.length === 0) {
        throw new Error("No active sessions to end");
      }
      sessionId = sessions[0].id;
    }

    const session = await this.sessionStore.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    try {
      // Mark as released
      session.complete();
      session.status = "released";
      session.duration = new Date().getTime() - new Date(session.createdAt).getTime();

      if (session.proxyServer) {
        session.proxyTxBytes = session.proxyServer.txBytes;
        session.proxyRxBytes = session.proxyServer.rxBytes;
      }

      // Shutdown independent browser
      if (session.sessionBrowser) {
        await session.sessionBrowser.shutdown();
      }

      // Close all active WebSocket connections
      if (session.websocketConnections && session.websocketConnections.size > 0) {
        this.logger.info(
          {
            sessionId,
            connectionCount: session.websocketConnections.size,
          },
          "[SessionService] Closing active WebSocket connections",
        );

        for (const ws of session.websocketConnections) {
          try {
            if (ws.readyState === 1) {
              // WebSocket.OPEN
              ws.close(1000, "Session released");
            }
          } catch (error) {
            this.logger.warn(
              {
                sessionId,
                error,
              },
              "[SessionService] Error closing WebSocket connection",
            );
          }
        }
        session.websocketConnections.clear();
      }

      // Close proxy
      await session.proxyServer?.close(true);

      // Clean up temporary user data directory if not persisting
      // Note: In the new multi-session architecture, all session-related files
      // (downloads, screenshots, recordings) are stored in userDataDir and will
      // be cleaned up together. FileService is only used by legacy CDPService.
      if (session.userDataDir && !session.persist) {
        await this.cleanupUserDataDir(sessionId, session.userDataDir);
      }

      // Remove from store
      await this.sessionStore.delete(sessionId);

      // Note: In Phase 1, we don't keep past sessions in memory
      // If history is needed, it should be implemented via logging/database

      this.logger.info(
        {
          sessionId,
          duration: session.duration,
          remainingSessions: await this.sessionStore.size(),
        },
        "[SessionService] Session ended successfully",
      );

      return session;
    } catch (error) {
      this.logger.error(
        {
          sessionId,
          error,
        },
        "[SessionService] Error ending session",
      );
      throw error;
    }
  }

  /**
   * Clean up user data directory with retry and verification
   */
  private async cleanupUserDataDir(sessionId: string, userDataDir: string): Promise<void> {
    const maxRetries = 3;
    const retryDelayMs = 1000;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Attempt to remove the directory
        await rm(userDataDir, { recursive: true, force: true });

        // Verify the directory was actually deleted
        try {
          await mkdir(userDataDir, { recursive: false });
          // If we can create it, it was deleted. Clean up the test dir.
          await rm(userDataDir, { recursive: true, force: true });

          this.logger.debug(
            {
              sessionId,
              userDataDir,
              attempt,
            },
            "[SessionService] User data directory cleaned successfully",
          );
          return; // Success
        } catch (verifyError: any) {
          // If mkdir fails with EEXIST, directory still exists
          if (verifyError.code === "EEXIST") {
            throw new Error("Directory still exists after deletion attempt");
          }
          // Other errors mean directory is gone (good)
          this.logger.debug(
            {
              sessionId,
              userDataDir,
              attempt,
            },
            "[SessionService] User data directory verified as deleted",
          );
          return; // Success
        }
      } catch (error) {
        const isLastAttempt = attempt === maxRetries;

        if (isLastAttempt) {
          // Log error but don't fail the session release
          this.logger.error(
            {
              sessionId,
              userDataDir,
              error,
              attempts: maxRetries,
            },
            "[SessionService] Failed to clean up user data directory after all retries",
          );
        } else {
          this.logger.warn(
            {
              sessionId,
              userDataDir,
              error,
              attempt,
              nextRetryIn: retryDelayMs,
            },
            "[SessionService] Failed to clean up user data directory, retrying",
          );
          // Wait before retry
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        }
      }
    }
  }

  /**
   * Start monitoring for idle sessions and clean them up
   */
  private startIdleSessionMonitor() {
    if (this.cleanupIntervalId) {
      return; // Already running
    }

    this.cleanupIntervalId = setInterval(async () => {
      try {
        const idleSessions = await this.sessionStore.getIdleSessions(this.idleTimeoutMs);

        if (idleSessions.length > 0) {
          this.logger.info(
            {
              count: idleSessions.length,
              idleTimeoutMs: this.idleTimeoutMs,
            },
            "[SessionService] Found idle sessions, cleaning up",
          );

          for (const session of idleSessions) {
            try {
              await this.endSession(session.id);
              this.logger.info(
                {
                  sessionId: session.id,
                  idleTime: Date.now() - session.lastActivityAt,
                },
                "[SessionService] Cleaned up idle session",
              );
            } catch (error) {
              this.logger.error(
                {
                  sessionId: session.id,
                  error,
                },
                "[SessionService] Error cleaning up idle session",
              );
            }
          }
        }
      } catch (error) {
        this.logger.error({ error }, "[SessionService] Error in idle session monitor");
      }
    }, 60000); // Check every minute

    this.logger.info("[SessionService] Idle session monitor started");
  }

  /**
   * Stop the idle session monitor
   */
  private stopIdleSessionMonitor() {
    if (this.cleanupIntervalId) {
      clearInterval(this.cleanupIntervalId);
      this.cleanupIntervalId = null;
      this.logger.info("[SessionService] Idle session monitor stopped");
    }
  }

  /**
   * Shutdown all sessions and cleanup
   */
  public async shutdown() {
    this.stopIdleSessionMonitor();

    const sessions = await this.sessionStore.getAll();
    this.logger.info(
      {
        count: sessions.length,
      },
      "[SessionService] Shutting down all sessions",
    );

    // Shutdown all sessions with timeout protection
    const shutdownPromises = sessions.map(async (session) => {
      try {
        // Add 10 second timeout for each session shutdown
        await Promise.race([
          this.endSession(session.id),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Session shutdown timeout")), 10000),
          ),
        ]);
      } catch (error) {
        this.logger.error(
          {
            sessionId: session.id,
            error,
          },
          "[SessionService] Error shutting down session",
        );

        // Force cleanup if shutdown fails
        try {
          if (session.sessionBrowser) {
            const browser = session.sessionBrowser.getBrowser();
            if (browser) {
              const browserProcess = browser.process();
              if (browserProcess && browserProcess.pid) {
                process.kill(browserProcess.pid, "SIGKILL");
                this.logger.warn(
                  { sessionId: session.id, pid: browserProcess.pid },
                  "[SessionService] Force killed browser process after shutdown failure",
                );
              }
            }
          }
        } catch (killError) {
          this.logger.error(
            {
              sessionId: session.id,
              error: killError,
            },
            "[SessionService] Failed to force kill browser process",
          );
        }
      }
    });

    // Wait for all shutdowns to complete with overall timeout
    try {
      await Promise.race([
        Promise.all(shutdownPromises),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Overall shutdown timeout")), 30000),
        ),
      ]);
      this.logger.info("[SessionService] All sessions shut down successfully");
    } catch (error) {
      this.logger.error({ error }, "[SessionService] Shutdown completed with errors or timeout");
    }
  }

  public setProxyFactory(factory: ProxyFactory) {
    this.proxyFactory = factory;
  }
}

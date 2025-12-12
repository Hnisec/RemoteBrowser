import { FastifyBaseLogger } from "fastify";
import puppeteer, { Browser } from "puppeteer-core";
import { getChromeExecutablePath } from "../utils/browser.js";
import { env } from "../env.js";

export type BrowserDisconnectCallback = () => void;

/**
 * Lightweight Browser wrapper for multi-session support
 * Each instance manages its own independent Browser process with dynamic port
 */
export class SessionBrowser {
  private browser: Browser | null = null;
  private logger: FastifyBaseLogger;
  private chromeExecPath: string;
  private onDisconnectCallback: BrowserDisconnectCallback | null = null;
  private intentionalShutdown = false;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.chromeExecPath = getChromeExecutablePath();
  }

  /**
   * Set callback to be called when browser disconnects unexpectedly
   */
  onDisconnect(callback: BrowserDisconnectCallback): void {
    this.onDisconnectCallback = callback;
  }

  async launch(options: {
    headless?: boolean;
    proxyUrl?: string;
    userDataDir?: string;
    dimensions?: { width: number; height: number };
  }): Promise<Browser> {
    const { headless = env.CHROME_HEADLESS, proxyUrl, userDataDir, dimensions } = options;

    const args = [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-blink-features=AutomationControlled",
      "--remote-debugging-port=0", // 👈 Dynamic port allocation
      `--window-size=${dimensions?.width ?? 1920},${dimensions?.height ?? 1080}`,
    ];

    // Use new headless mode directly via Chrome args for better DevTools support
    if (headless) {
      args.push("--headless=new");
    }

    if (proxyUrl) {
      args.push(`--proxy-server=${proxyUrl}`);
    }

    if (!dimensions) {
      args.push("--start-maximized");
    }

    this.logger.debug({ args, headless, userDataDir }, "[SessionBrowser] Launching browser");

    this.browser = await puppeteer.launch({
      executablePath: this.chromeExecPath,
      headless: false, // Use Chrome args instead (--headless=new)
      args,
      userDataDir,
      ignoreDefaultArgs: ["--enable-automation"],
      defaultViewport: dimensions ? { width: dimensions.width, height: dimensions.height } : null,
    });

    // Listen for browser disconnect
    this.browser.on("disconnected", () => {
      this.logger.info("[SessionBrowser] Browser disconnected");
      if (!this.intentionalShutdown && this.onDisconnectCallback) {
        this.logger.warn("[SessionBrowser] Browser disconnected unexpectedly, calling callback");
        this.onDisconnectCallback();
      }
      this.browser = null;
    });

    this.logger.info(
      {
        pid: this.browser.process()?.pid,
        wsEndpoint: this.browser.wsEndpoint(),
      },
      "[SessionBrowser] Browser launched",
    );

    return this.browser;
  }

  async shutdown(): Promise<void> {
    this.intentionalShutdown = true;
    if (this.browser) {
      try {
        // Try graceful shutdown first
        await this.browser.close();
        this.logger.info("[SessionBrowser] Browser closed gracefully");
      } catch (error) {
        this.logger.warn(
          { error },
          "[SessionBrowser] Failed to close browser gracefully, attempting force kill",
        );

        // If graceful shutdown fails, force kill the process
        try {
          const browserProcess = this.browser.process();
          if (browserProcess && browserProcess.pid) {
            process.kill(browserProcess.pid, "SIGKILL");
            this.logger.info(
              { pid: browserProcess.pid },
              "[SessionBrowser] Browser process force killed",
            );
          }
        } catch (killError) {
          this.logger.error(
            { error: killError },
            "[SessionBrowser] Failed to force kill browser process",
          );
        }
      } finally {
        this.browser = null;
      }
    }
  }

  getBrowser(): Browser | null {
    return this.browser;
  }

  /**
   * Get the browser process PID
   */
  getPid(): number | undefined {
    return this.browser?.process()?.pid;
  }

  /**
   * Get the browser WebSocket endpoint URL (for CDP connections)
   */
  getWsEndpoint(): string | undefined {
    return this.browser?.wsEndpoint();
  }

  isRunning(): boolean {
    return this.browser !== null && this.browser.connected;
  }
}

import { FastifyBaseLogger } from "fastify";
import puppeteer, { Browser } from "puppeteer-core";
import { getChromeExecutablePath } from "../utils/browser.js";
import { env } from "../env.js";

/**
 * Lightweight Browser wrapper for multi-session support
 * Each instance manages its own independent Browser process with dynamic port
 */
export class SessionBrowser {
  private browser: Browser | null = null;
  private logger: FastifyBaseLogger;
  private chromeExecPath: string;

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.chromeExecPath = getChromeExecutablePath();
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
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.logger.info("[SessionBrowser] Browser closed");
    }
  }

  getBrowser(): Browser | null {
    return this.browser;
  }

  isRunning(): boolean {
    return this.browser !== null && this.browser.connected;
  }
}

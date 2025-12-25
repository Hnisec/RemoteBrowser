<br />
<h3 align="center"><b>Steel Browser</b></h3>
<p align="center">
    <b>The open-source browser API for AI agents & apps.</b> <br />
    Build live web agents and browser automation tools with enterprise-grade features.
</p>

<div align="center">

[![Version](https://img.shields.io/badge/version-0.5.0-yellow)](https://github.com/steel-dev/steel-browser/releases)
[![Commit Activity](https://img.shields.io/github/commit-activity/m/steel-dev/steel-browser?color=yellow)](https://github.com/steel-dev/steel-browser/commits/main)
[![License](https://img.shields.io/github/license/steel-dev/steel-browser?color=yellow)](https://github.com/steel-dev/steel-browser/blob/main/LICENSE)
[![Discord](https://img.shields.io/discord/1285696350117167226?label=discord)](https://discord.gg/steel-dev)
[![Twitter Follow](https://img.shields.io/twitter/follow/steeldotdev)](https://twitter.com/steeldotdev)
[![GitHub stars](https://img.shields.io/github/stars/steel-dev/steel-browser)](https://github.com/steel-dev/steel-browser)

</div>

<h4 align="center">
    <a href="https://app.steel.dev/sign-up" target="_blank">
      Get Started
  </a>  ·
    <a href="https://docs.steel.dev/" target="_blank">
      Documentation
  </a>  ·
  <a href="https://steel.dev/" target="_blank">
      Website
  </a> ·
  <a href="https://github.com/steel-dev/steel-cookbook" target="_blank">
      Cookbook
  </a>
</h4>

## 📸 Screenshots

<table>
  <tr>
    <td align="center"><b>Sessions Management</b></td>
    <td align="center"><b>Session Details</b></td>
  </tr>
  <tr>
    <td><img src="images/sessions.png" alt="Sessions" width="400"></td>
    <td><img src="images/session_info.png" alt="Session Info" width="400"></td>
  </tr>
  <tr>
    <td align="center"><b>Browser Control</b></td>
    <td align="center"><b>Request Logs</b></td>
  </tr>
  <tr>
    <td><img src="images/browser_act.png" alt="Browser Control" width="400"></td>
    <td><img src="images/logs.png" alt="Logs" width="400"></td>
  </tr>
  <tr>
    <td align="center"><b>Projects</b></td>
    <td align="center"><b>System Info</b></td>
  </tr>
  <tr>
    <td><img src="images/projects.png" alt="Projects" width="400"></td>
    <td><img src="images/systeminfo.png" alt="System Info" width="400"></td>
  </tr>
</table>

### Admin Dashboard

<table>
  <tr>
    <td align="center"><b>User Management</b></td>
    <td align="center"><b>Project Management</b></td>
  </tr>
  <tr>
    <td><img src="images/users.png" alt="Users" width="400"></td>
    <td><img src="images/admin_projects.png" alt="Admin Projects" width="400"></td>
  </tr>
  <tr>
    <td align="center"><b>Session Management</b></td>
    <td align="center"><b>Browser Sessions</b></td>
  </tr>
  <tr>
    <td><img src="images/admin_sessions.png" alt="Admin Sessions" width="400"></td>
    <td><img src="images/admin_chrome.png" alt="Admin Chrome" width="400"></td>
  </tr>
</table>

## ✨ Highlights

[Steel Browser](https://steel.dev) is an open-source browser API that makes it easy to build AI apps and agents that interact with the web. Instead of building automation infrastructure from scratch, you can focus on your AI application while Steel handles the complexity.

**Enterprise-Grade Features**:
- **Multi-Session Support**: Run multiple concurrent browser sessions with complete isolation
- **Full Browser Control**: Uses Puppeteer and CDP for complete control over Chrome instances
- **Session Management**: Maintains browser state, cookies, and local storage across requests
- **Proxy Support**: Built-in proxy chain management for IP rotation
- **Extension Support**: Load custom Chrome extensions for enhanced functionality
- **Debugging Tools**: Built-in request logging and a UI to view/debug sessions
- **Anti-Detection**: Includes stealth plugins and fingerprint management
- **Resource Management**: Automatic cleanup and browser lifecycle management
- **Browser Tools**: Exposes APIs to convert pages to markdown, readability, screenshots, or PDFs
- **Plugin Architecture**: Extensible plugin system for custom functionality

For detailed API documentation and examples, check out our [API reference](https://docs.steel.dev/api-reference) or explore the Swagger UI directly at `http://0.0.0.0:3000/documentation`.

> Steel Browser is actively developed and evolving. Your suggestions, ideas, and reported bugs help us immensely. Join the conversation on [Discord](https://discord.gg/steel-dev) or raise a GitHub issue.

If you love open-source, AI, and dev tools, [we're hiring across the stack](https://steel-dev.notion.site/jobs-at-steel?pvs=74)!

## 🏗️ Architecture Overview

Steel Browser follows a modular, plugin-based architecture designed for extensibility:

```
┌─────────────────────────────────────────────────────────────┐
│                        Steel Browser                        │
├─────────────────────────────────────────────────────────────┤
│  Frontend (React UI)           │  Backend (Fastify API)     │
│  ├── Session Management        │  ├── CDP Service           │
│  ├── Real-time Viewing         │  ├── Session Management    │
│  ├── DevTools Integration      │  ├── File Storage          │
│  └── Configuration UI          │  └── Plugin System         │
├─────────────────────────────────────────────────────────────┤
│                    Chrome/Chromium Browser                  │
│  ├── Chrome DevTools Protocol (CDP)                         │
│  ├── Browser Extensions                                     │
│  └── Page Contexts                                          │
└─────────────────────────────────────────────────────────────┘
```

**Key Components**:
- **CDP Service**: Manages Chrome DevTools Protocol connections and browser lifecycle
- **Plugin System**: Extensible architecture for custom browser automation logic
- **Session Management**: Multi-session support with resource isolation
- **File Storage**: Session-scoped file management with automatic cleanup

For detailed architecture documentation, see [ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 🛠️ Getting Started

The easiest way to get started with Steel is by creating a [Steel Cloud](https://app.steel.dev) account. Otherwise, you can deploy this Steel browser instance to a cloud provider or run it locally.

## ⚡ Quick Deploy

If you're looking to deploy to a cloud provider, we've got you covered.

| Deployment methods | Link |
| -------------------- | ----- |
| Pre-built Docker Image (combined API + UI) | [![Deploy with Github Container Registry](https://img.shields.io/badge/GHCR-478CFF?style=for-the-badge&labelColor=478CFF&logo=github&logoColor=white)](https://github.com/steel-dev/steel-browser/pkgs/container/steel-browser) |
| 1-click deploy to Railway | [![Deploy on Railway](https://img.shields.io/badge/Railway-B039CB?style=for-the-badge&labelColor=B039CB&logo=railway&logoColor=white)](https://railway.app/deploy/steelbrowser) |
| 1-click deploy to Render | [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy) |


## 💻 Running Locally

### Docker

The simplest way to deploy/run a Steel browser instance locally is to run the pre-built Docker image:

```bash
# Pull and run the Docker image
docker run -p 3000:3000 -p 9223:9223 ghcr.io/steel-dev/steel-browser
```

This will start the Steel browser server on port 3000 (http://localhost:3000) and the UI at http://localhost:3000/ui. The 9223 port is used for the console debugger.

You can now create sessions, scrape pages, take screenshots, and more. Jump to the [Usage](#usage) section for some quick examples on how you can do that.

Alternatively, you can run the API and UI separately with docker compose:

```bash
docker compose up
```

For Mac Silicon users, you will need to pass this env flag to the Docker compose command to run the images on the correct platform:
```bash
DOCKER_DEFAULT_PLATFORM=linux/arm64 docker compose up
```

## Quickstart for Contributors
When developing locally, you will need to run the [`docker-compose.dev.yml`](./docker-compose.dev.yml) file instead of the default [`docker-compose.yml`](./docker-compose.yml) file so that your local changes are reflected. Doing this will build the Docker images from the [`api`](./api) and [`ui`](./ui) directories and run the server and UI on port 3000 and 5173 respectively.

```bash
docker compose -f docker-compose.dev.yml up
```

You will also need to run it with `--build` to ensure the Docker images are re-built every time you make changes:

```bash
docker compose -f docker-compose.dev.yml up --build
```

If you run on a custom host, create a `.env` file (see `docs/DEVELOPMENT_SETUP.md` for variables) or modify the environment variables used by `docker-compose.dev.yml` to use your host.

### Node.js
Alternatively, if you have Node.js and Chrome installed, you can run both the server and the UI directly:

```bash
npm install
npm run dev
```

This will also start the Steel server on port 3000 and the UI on port 5173.

Make sure you have the Chrome executable installed and in one of these paths:

- **Linux**:
  `/usr/bin/google-chrome`

- **MacOS**:
  `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`

- **Windows**:
  - `C:\Program Files\Google\Chrome\Application\chrome.exe` OR
  - `C:\Program Files (x86)\Google\Chrome\Application\chrome.exe`

#### Custom Chrome Executable

If you have a custom Chrome executable or a different path, you can set the `CHROME_EXECUTABLE_PATH` environment variable to the path of your Chrome executable:

```bash
export CHROME_EXECUTABLE_PATH=/path/to/your/chrome
npm run dev
```

For more details on where this is checked look at [`api/src/utils/browser.ts`](./api/src/utils/browser.ts).

## 🚀 One-Click Startup Script

For the easiest way to get started, use our one-click startup script:

```bash
# Make the script executable (first time only)
chmod +x start.sh

# Start Steel Browser with Docker Compose (production)
./start.sh

# Start development environment (requires Node.js)
./start.sh --dev

# Start with single Docker container
./start.sh --single

# Stop all services
./start.sh --stop

# Show help and all options
./start.sh --help
```

**Features of the startup script**:
- ✅ Automatic dependency checking (Docker, Node.js, ports)
- ✅ Multiple startup modes (production, development, single container)
- ✅ Real-time status monitoring
- ✅ Automatic log collection
- ✅ Easy service management (start/stop/cleanup)
- ✅ Cross-platform support (Linux, macOS, Windows with WSL)

**Quick Start Examples**:
```bash
# Production mode (recommended for most users)
./start.sh

# Development mode (for contributors)
./start.sh --dev

# Check if services are running
curl http://localhost:3000/v1/health
```

## 🏄🏽‍♂️ Usage
> If you're looking for quick examples on how to use Steel, check out the [Cookbook](https://github.com/steel-dev/steel-cookbook).
>
> Alternatively you can play with the [REPL package](./repl/README.md) too `cd repl` and `npm run start`

There are two main ways to interact with the Steel browser API:
1. [Using Sessions](#sessions)
2. [Using the Quick Actions Endpoints](#quick-actions-api)

In these examples, we assume your custom Steel API endpoint is `http://localhost:3000`.

The full REST OpenAPI documentation can be found [on our site](https://docs.steel.dev/api-reference) and on your local Steel instance at `http://localhost:3000/documentation`.

#### Using the SDKs
If you prefer to use the our Python and Node SDKs, you can install the `steel-sdk` package for Node or Python.

These SDKs are built on top of the REST API and provide a more convenient way to interact with the Steel browser API. They are fully typed, and are compatible with both Steel Cloud and self-hosted Steel instances (changeable using the `baseURL` option on Node and `base_url` on Python).

For more details on installing and using the SDKs, please see the [Node SDK Reference](https://github.com/steel-dev/steel-node/blob/main/api.md) and the [Python SDK Reference](https://github.com/steel-dev/steel-python/blob/main/api.md).


### Sessions
The `/sessions` endpoint lets you relaunch the browser with custom options or extensions (e.g. with a custom proxy) and also reset the browser state. Perfect for complex, stateful workflows that need fine-grained control.

**Multi-Session Support**: Steel Browser supports multiple concurrent sessions with complete isolation. Each session runs in its own browser process with dynamic port allocation to avoid conflicts.

Once you have a session, you can use the session ID or the root URL to interact with the browser. To do this, you will need to use Puppeteer or Playwright. You can find some examples of how to use Puppeteer and Playwright with Steel in the docs below:
* [Puppeteer Integration](https://docs.steel.dev/overview/guides/connect-with-puppeteer)
* [Playwright with Node](https://docs.steel.dev/overview/guides/connect-with-playwright-node)
* [Playwright with Python](https://docs.steel.dev/overview/guides/connect-with-playwright-python)

<details open>
<summary><b>Creating a Session using the Node SDK</b></summary>
<br>

```typescript
import Steel from 'steel-sdk';

const client = new Steel({
  baseURL: "http://localhost:3000", // Custom API Base URL override
});

(async () => {
  try {
    // Create a new browser session with current API fields
    const session = await client.sessions.create({
      blockAds: true,
      proxyUrl: "user:pass@host:port", // optional
      dimensions: { width: 1280, height: 800 }, // optional
    });
    console.log("Created session with ID:", session.id);
  } catch (error) {
    console.error("Error creating session:", error);
  }
})();
````
</details>

<details>
<summary><b>Creating a Session using the Python SDK</b></summary>
<br>

````python
import os
from steel import Steel

client = Steel(
    base_url="http://localhost:3000",  # Custom API Base URL override
)

try:
    # Create a new browser session with custom options
    session = client.sessions.create(
        block_ads=True,
        proxy_url="user:pass@host:port",  # optional
        dimensions={"width": 1280, "height": 800},  # optional
    )
    print("Created session with ID:", session.id)
except Exception as e:
    print("Error creating session:", e)
````
</details>

<details>
<summary><b>Creating a Session using Curl</b></summary>
<br>

```bash
# Launch a new browser session
curl -X POST http://localhost:3000/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "proxyUrl": "user:pass@host:port",
    "blockAds": true,
    "dimensions": { "width": 1280, "height": 800 }
  }'
```
</details>


#### Selenium Sessions
>**Note:** This integration does not support all the features of the CDP-based browser sessions API.

For teams with existing Selenium workflows, the Steel browser provides a drop-in replacement that adds enhanced features while maintaining compatibility. You can simply use the `isSelenium` option to create a Selenium session:

```typescript
// Using the Node SDK
const session = await client.sessions.create({ isSelenium: true });
```
```python
# Using the Python SDK
session = client.sessions.create(is_selenium=True)
```
<details>
<summary><b>Using Curl</b></summary>
<br>

```bash
# Launch a Selenium session
curl -X POST http://localhost:3000/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "isSelenium": true
  }'
```
</details>
<br>

The Selenium API is fully compatible with Selenium's WebDriver protocol, so you can use any existing Selenium clients to connect to the Steel browser. **For more details on using Selenium with Steel, refer to the [Selenium Docs](https://docs.steel.dev/overview/guides/connect-with-selenium).**

### Quick Actions API
The `/scrape`, `/screenshot`, and `/pdf` endpoints let you quickly extract clean, well-formatted data from any webpage using the running Steel server. Ideal for simple, read-only, on-demand jobs:

<details open>
<summary><b>Scrape a Web Page</b></summary>
<br>

Extract the HTML content of a web page.

```bash
# Example using the Actions API
curl -X POST http://0.0.0.0:3000/v1/scrape \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com",
    "delay": 1000
  }'
```
</details>

<details>
<summary><b>Take a Screenshot</b></summary>
<br>

Take a screenshot of a web page.
```bash
# Example using the Actions API
curl -X POST http://0.0.0.0:3000/v1/screenshot \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com",
    "fullPage": true
  }' --output screenshot.png
```
</details>

<details>
<summary><b>Download a PDF</b></summary>
<br>

Download a PDF of a web page.
```bash
# Example using the Actions API
curl -X POST http://0.0.0.0:3000/v1/pdf \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com"
  }' --output output.pdf
```
</details>

## 📚 Documentation

- [**Architecture Guide**](docs/ARCHITECTURE.md) - Detailed system architecture and design decisions
- [**Development Setup**](docs/DEVELOPMENT_SETUP.md) - Complete development environment setup
- [**Contributing Guide**](CONTRIBUTING.md) - How to contribute to Steel Browser
- [**Plugin Development**](docs/PLUGIN_DEVELOPMENT.md) - Guide to developing custom plugins
- [**Multi-Session Testing**](docs/MULTI_SESSION_TESTING.md) - Testing multi-session functionality
- [**Troubleshooting**](docs/TROUBLESHOOTING.md) - Common issues and solutions

## 🤝 Get Involved
Steel Browser is an open-source project, and we welcome contributions!

- **Questions/ideas/feedback?** Come hangout on [Discord](https://discord.gg/steel-dev)
- **Found a bug?** Open an issue on [GitHub](https://github.com/steel-dev/steel-browser/issues)
- **Want to contribute?** Check out our [Contributing Guide](CONTRIBUTING.md) to get started
- **Looking for good first issues?** Check issues labeled `good first issue` on GitHub

## 📄 License
[Apache 2.0](./LICENSE)

---

Made with ❤️ by the Steel team.

export { logsHandler } from "./logs.handler.js";
export { castHandler } from "./cast.handler.js";
export { pageIdHandler } from "./pageId.handler.js";
export { recordingHandler } from "./recording.handler.js";
export { devtoolsProxyHandler } from "./devtools-proxy.handler.js";

import { WebSocketHandler } from "../../../types/websocket.js";
import { logsHandler } from "./logs.handler.js";
import { castHandler } from "./cast.handler.js";
import { pageIdHandler } from "./pageId.handler.js";
import { recordingHandler } from "./recording.handler.js";
import { devtoolsProxyHandler } from "./devtools-proxy.handler.js";

export const defaultHandlers: WebSocketHandler[] = [
  devtoolsProxyHandler, // Add first to match before other handlers
  logsHandler,
  castHandler,
  pageIdHandler,
  recordingHandler,
];

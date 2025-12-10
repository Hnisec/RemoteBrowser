# Chrome 浏览器进程自动清理机制

## 概述

实现了在 API 服务结束或崩溃时自动清理所有 Chrome 浏览器进程的功能，避免造成僵尸 Chrome 浏览器堆积。

## 实现的功能

### 1. 优雅关闭 (Graceful Shutdown)

在 `api/src/index.ts` 中实现了完整的优雅关闭机制：

- **SIGTERM/SIGINT 信号处理**：捕获正常的进程终止信号（Ctrl+C, kill 命令等）
- **异常处理**：捕获未处理的异常和 Promise rejection
- **自动清理**：在任何情况下都会尝试清理所有浏览器会话

### 2. 多层级清理策略

#### 第一层：SessionService.shutdown()
- 并行关闭所有 session
- 每个 session 有 10 秒超时保护
- 总体关闭有 30 秒超时保护
- 超时或失败后会尝试强制清理

#### 第二层：SessionBrowser.shutdown()
- 优先尝试优雅关闭 (`browser.close()`)
- 失败时获取浏览器进程 PID 并发送 SIGKILL 信号强制终止
- 确保浏览器进程一定被清理

#### 第三层：进程级强制清理
- 在 SessionService 中，如果单个 session 关闭超时
- 会直接通过 PID 强制 kill 浏览器进程

## 代码更改

### 1. api/src/index.ts

```typescript
// 添加了信号处理和优雅关闭
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("uncaughtException", async (err) => {...});
process.on("unhandledRejection", async (reason, promise) => {...});
```

### 2. api/src/services/session-browser.ts

```typescript
async shutdown(): Promise<void> {
  try {
    // 优雅关闭
    await this.browser.close();
  } catch (error) {
    // 失败时强制 kill
    const browserProcess = this.browser.process();
    if (browserProcess && browserProcess.pid) {
      process.kill(browserProcess.pid, "SIGKILL");
    }
  }
}
```

### 3. api/src/services/session.service.ts

```typescript
public async shutdown() {
  // 并行关闭所有 session，带超时保护
  const shutdownPromises = sessions.map(async (session) => {
    await Promise.race([
      this.endSession(session.id),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Session shutdown timeout")), 10000)
      ),
    ]);
  });

  // 总体超时 30 秒
  await Promise.race([
    Promise.all(shutdownPromises),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Overall shutdown timeout")), 30000)
    ),
  ]);
}
```

## 测试方法

### 1. 正常关闭测试

```bash
# 启动服务器
npm start

# 创建几个 session
curl -X POST http://localhost:3000/v1/sessions

# 检查 Chrome 进程
ps aux | grep chrome

# 正常关闭服务器 (Ctrl+C)
# 观察日志，应该看到：
# - "Received SIGINT, starting graceful shutdown..."
# - "Cleaning up all browser sessions..."
# - "All sessions shut down successfully"

# 再次检查 Chrome 进程，应该全部被清理
ps aux | grep chrome
```

### 2. 强制终止测试

```bash
# 启动服务器并创建 session
npm start
curl -X POST http://localhost:3000/v1/sessions

# 获取 Node.js 进程 PID
lsof -ti:3000

# 强制终止服务器进程
kill -9 <PID>

# 检查 Chrome 进程
# 注意：kill -9 是最强制的方式，无法触发清理逻辑
# 这种情况下可能会留下僵尸进程
# 正常情况下应使用 kill (SIGTERM) 而不是 kill -9
```

### 3. 异常崩溃测试

通过代码主动抛出异常来测试：

```bash
# 触发异常后观察日志
# 应该看到异常被捕获并执行清理
```

## 日志输出示例

```
INFO: Received SIGINT, starting graceful shutdown...
INFO: Cleaning up all browser sessions...
INFO: [SessionService] Shutting down all sessions (count: 3)
INFO: [SessionBrowser] Browser closed gracefully (sessionId: xxx-xxx-xxx)
INFO: [SessionService] Session ended successfully (sessionId: xxx-xxx-xxx)
INFO: [SessionService] All sessions shut down successfully
INFO: Server closed successfully
```

## 注意事项

1. **kill -9 无法被捕获**：如果使用 `kill -9` 或系统强制终止，优雅关闭机制不会被触发
2. **超时设置**：单个 session 超时 10 秒，总体超时 30 秒，可根据需要调整
3. **并行清理**：所有 session 并行清理，提高关闭速度
4. **强制清理**：即使优雅关闭失败，也会强制 kill 浏览器进程

## 环境变量

无需额外配置，默认自动启用。

## 相关文件

- `api/src/index.ts` - 主入口，信号处理
- `api/src/services/session.service.ts` - Session 管理和清理
- `api/src/services/session-browser.ts` - 浏览器进程管理
- `api/src/steel-browser-plugin.ts` - Fastify 插件配置

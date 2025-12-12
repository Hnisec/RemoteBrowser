import { useState, useEffect, useCallback } from "react";
import {
  LayoutDashboard,
  RefreshCw,
  Users,
  FolderKanban,
  Monitor,
  Server,
  Clock,
  HardDrive,
  Gauge,
  Shield,
  User,
  Activity,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { systemService, type SystemStats } from "@/services/system.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";

export function AdminDashboardPage() {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await systemService.getStats();
      setStats(data);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载系统状态失败");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // Auto refresh every 30 seconds
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  if (isLoading && !stats) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] p-5">
        <div className="max-w-6xl mx-auto">
          <div className="text-center py-10 text-lg text-gray-500">
            <LoadingSpinner className="h-8 w-8 mx-auto mb-4" />
            加载中...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] p-5">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8 p-5 bg-white rounded-lg shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              <LayoutDashboard className="inline-block mr-2 h-6 w-6" />
              系统概览
            </h1>
            {lastUpdated && (
              <p className="text-sm text-gray-500">
                上次更新: {lastUpdated.toLocaleTimeString("zh-CN")}
              </p>
            )}
          </div>
          <button
            onClick={() => loadData()}
            disabled={isLoading}
            className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-3 rounded-md font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            刷新
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
        )}

        {stats && (
          <>
            {/* Main Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
              {/* Users Card */}
              <div className="bg-white rounded-lg shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                  <span className="text-3xl font-bold text-gray-800">
                    {stats.users.total}
                  </span>
                </div>
                <h3 className="text-sm font-medium text-gray-500 mb-3">用户总数</h3>
                <div className="flex gap-4 text-xs">
                  <div className="flex items-center gap-1">
                    <Shield className="h-3 w-3 text-blue-500" />
                    <span className="text-gray-500">{stats.users.admins} 管理员</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <User className="h-3 w-3 text-gray-400" />
                    <span className="text-gray-500">{stats.users.regularUsers} 普通</span>
                  </div>
                </div>
              </div>

              {/* Projects Card */}
              <div className="bg-white rounded-lg shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <FolderKanban className="h-6 w-6 text-green-600" />
                  </div>
                  <span className="text-3xl font-bold text-gray-800">
                    {stats.projects.total}
                  </span>
                </div>
                <h3 className="text-sm font-medium text-gray-500 mb-3">项目总数</h3>
                <div className="text-xs text-gray-500">
                  平均每用户 {stats.users.total > 0 ? (stats.projects.total / stats.users.total).toFixed(1) : 0} 个项目
                </div>
              </div>

              {/* Active Sessions Card */}
              <div className="bg-white rounded-lg shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-3 bg-purple-100 rounded-lg">
                    <Monitor className="h-6 w-6 text-purple-600" />
                  </div>
                  <span className="text-3xl font-bold text-gray-800">
                    {stats.sessions.active}
                  </span>
                </div>
                <h3 className="text-sm font-medium text-gray-500 mb-3">活跃会话</h3>
                <div className="flex items-center gap-2 text-xs">
                  <Activity className="h-3 w-3 text-green-500" />
                  <span className="text-gray-500">
                    {stats.sessions.total} 历史会话
                  </span>
                </div>
              </div>

              {/* Server Status Card */}
              <div className="bg-white rounded-lg shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="p-3 bg-amber-100 rounded-lg">
                    <Server className="h-6 w-6 text-amber-600" />
                  </div>
                  <span className="text-sm font-medium text-green-600 bg-green-100 px-2 py-1 rounded">
                    在线
                  </span>
                </div>
                <h3 className="text-sm font-medium text-gray-500 mb-3">服务器状态</h3>
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <Clock className="h-3 w-3" />
                  运行 {systemService.formatUptime(stats.system.uptime)}
                </div>
              </div>
            </div>

            {/* Secondary Stats */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-8">
              {/* User Status */}
              <div className="bg-white rounded-lg shadow-sm p-5">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  用户状态分布
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-green-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle className="h-5 w-5 text-green-500" />
                      <span className="text-sm font-medium text-gray-600">活跃用户</span>
                    </div>
                    <div className="text-2xl font-bold text-green-600">{stats.users.active}</div>
                  </div>
                  <div className="bg-red-50 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <XCircle className="h-5 w-5 text-red-500" />
                      <span className="text-sm font-medium text-gray-600">禁用用户</span>
                    </div>
                    <div className="text-2xl font-bold text-red-600">{stats.users.inactive}</div>
                  </div>
                </div>
              </div>

              {/* Quota Info */}
              <div className="bg-white rounded-lg shadow-sm p-5">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <Gauge className="h-5 w-5" />
                  配额配置
                </h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-500">全局最大并发会话</span>
                      <span className="font-medium text-gray-800">
                        {stats.sessions.active} / {stats.quotas.maxGlobalSessions}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${
                          stats.sessions.active / stats.quotas.maxGlobalSessions > 0.8
                            ? "bg-red-500"
                            : stats.sessions.active / stats.quotas.maxGlobalSessions > 0.5
                            ? "bg-yellow-500"
                            : "bg-green-500"
                        }`}
                        style={{
                          width: `${Math.min((stats.sessions.active / stats.quotas.maxGlobalSessions) * 100, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="text-sm text-gray-500">
                    每用户最大并发: <span className="font-medium text-gray-800">{stats.quotas.maxUserSessions}</span> 个会话
                  </div>
                </div>
              </div>
            </div>

            {/* System Info */}
            <div className="bg-white rounded-lg shadow-sm p-5">
              <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <HardDrive className="h-5 w-5" />
                系统资源
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-500">内存使用</span>
                    <span className="font-medium text-gray-800">
                      {stats.system.memoryUsage.percentage}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div
                      className={`h-3 rounded-full ${
                        stats.system.memoryUsage.percentage > 80
                          ? "bg-red-500"
                          : stats.system.memoryUsage.percentage > 60
                          ? "bg-yellow-500"
                          : "bg-blue-500"
                      }`}
                      style={{ width: `${stats.system.memoryUsage.percentage}%` }}
                    />
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {systemService.formatBytes(stats.system.memoryUsage.used)} /{" "}
                    {systemService.formatBytes(stats.system.memoryUsage.total)}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div>
                    <div className="text-sm text-gray-500">Node.js 版本</div>
                    <div className="text-lg font-medium text-gray-800">
                      {stats.system.nodeVersion}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div>
                    <div className="text-sm text-gray-500">服务器运行时间</div>
                    <div className="text-lg font-medium text-gray-800">
                      {systemService.formatUptime(stats.system.uptime)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

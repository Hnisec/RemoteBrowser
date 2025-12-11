import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Monitor, ExternalLink, Check } from "lucide-react";
import { sessionService } from "@/services/session.service";
import { projectService } from "@/services/project.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import type { Project } from "@/types/project";
import type { CreateSessionRequest, Session } from "@/types/session";

export function SessionFormPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedProjectId = searchParams.get("projectId");

  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createdSession, setCreatedSession] = useState<Session | null>(null);

  // Form state
  const [formData, setFormData] = useState<CreateSessionRequest>({
    name: "",
    projectId: preselectedProjectId || "",
    targetUrl: "",
    blockAds: false,
    headless: true, // 默认使用 headless 模式
  });

  // Advanced options visibility
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const response = await projectService.getProjects();
        setProjects(response.projects);
        // Set project from URL param or default project
        if (preselectedProjectId) {
          setFormData((prev) => ({ ...prev, projectId: preselectedProjectId }));
        } else {
          const defaultProject = response.projects.find((p) => p.is_default);
          if (defaultProject) {
            setFormData((prev) => ({ ...prev, projectId: defaultProject.id }));
          }
        }
      } catch (err) {
        console.error("Failed to load projects:", err);
      } finally {
        setIsLoadingProjects(false);
      }
    };

    fetchProjects();
  }, [preselectedProjectId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const session = await sessionService.createSession({
        ...formData,
        name: formData.name || undefined,
        projectId: formData.projectId || undefined,
        targetUrl: formData.targetUrl || undefined,
      });

      setCreatedSession(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create session");
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnectBrowser = () => {
    if (createdSession) {
      window.open(`/ui/sessions/${createdSession.id}/view`, '_blank');
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  if (isLoadingProjects) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] p-5">
        <div className="max-w-2xl mx-auto">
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
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="p-2 hover:bg-white rounded-md transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <h1 className="text-2xl font-bold text-gray-800">
            <Monitor className="inline-block mr-2 h-6 w-6" />
            {createdSession ? "会话已创建" : "创建新会话"}
          </h1>
        </div>

        {/* Success State */}
        {createdSession ? (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">
                会话创建成功！
              </h2>
              <p className="text-gray-500 mb-6">
                {createdSession.name || `会话 ${createdSession.id.slice(0, 8)}`}
              </p>

              <div className="flex justify-center gap-3">
                <button
                  onClick={handleConnectBrowser}
                  className="px-6 py-3 bg-[#4CAF50] hover:bg-[#45a049] text-white rounded-md font-medium transition-colors flex items-center gap-2"
                >
                  <ExternalLink className="h-5 w-5" />
                  连接浏览器
                </button>
                <button
                  onClick={() => navigate(`/sessions/${createdSession.id}`)}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-md font-medium hover:bg-gray-50 transition-colors"
                >
                  查看详情
                </button>
                <button
                  onClick={() => {
                    setCreatedSession(null);
                    setFormData({
                      name: "",
                      projectId: formData.projectId,
                      targetUrl: "",
                      blockAds: false,
                      headless: true,
                    });
                  }}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-md font-medium hover:bg-gray-50 transition-colors"
                >
                  创建新会话
                </button>
              </div>
            </div>
          </div>
        ) : (
        /* Form */
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm p-6">
          {error && (
            <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
          )}

          {/* Basic Settings */}
          <div className="space-y-5">
            <div>
              <label
                htmlFor="projectId"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                所属项目 <span className="text-red-500">*</span>
              </label>
              <select
                id="projectId"
                name="projectId"
                value={formData.projectId}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-md bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent"
              >
                <option value="">选择项目</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                    {project.is_default ? " (默认)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                会话名称
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="可选，便于识别的名称"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent"
              />
            </div>

            <div>
              <label
                htmlFor="targetUrl"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                目标网址
              </label>
              <input
                type="url"
                id="targetUrl"
                name="targetUrl"
                value={formData.targetUrl}
                onChange={handleChange}
                placeholder="https://example.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent"
              />
              <p className="text-xs text-gray-500 mt-1">
                浏览器启动后将自动导航到此地址
              </p>
            </div>
          </div>

          {/* Advanced Options Toggle */}
          <div className="mt-6 border-t pt-6">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-sm text-[#2196F3] hover:underline"
            >
              {showAdvanced ? "隐藏高级选项" : "显示高级选项"}
            </button>
          </div>

          {/* Advanced Options */}
          {showAdvanced && (
            <div className="mt-4 space-y-5">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="blockAds"
                  name="blockAds"
                  checked={formData.blockAds}
                  onChange={handleChange}
                  className="w-4 h-4 text-[#4CAF50] border-gray-300 rounded focus:ring-[#4CAF50]"
                />
                <label htmlFor="blockAds" className="text-sm text-gray-700">
                  屏蔽广告
                </label>
              </div>

              <div>
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="headless"
                    name="headless"
                    checked={formData.headless}
                    onChange={handleChange}
                    className="w-4 h-4 text-[#4CAF50] border-gray-300 rounded focus:ring-[#4CAF50]"
                  />
                  <label htmlFor="headless" className="text-sm text-gray-700">
                    无头模式（推荐）
                  </label>
                </div>
                <p className="text-xs text-gray-500 mt-1 ml-7">
                  无头模式下浏览器在后台运行，不会弹出窗口
                </p>
              </div>

              <div>
                <label
                  htmlFor="timezone"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  时区
                </label>
                <input
                  type="text"
                  id="timezone"
                  name="timezone"
                  value={formData.timezone || ""}
                  onChange={handleChange}
                  placeholder="如: Asia/Shanghai"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent"
                />
              </div>

              <div>
                <label
                  htmlFor="proxyUrl"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  代理服务器
                </label>
                <input
                  type="text"
                  id="proxyUrl"
                  name="proxyUrl"
                  value={formData.proxyUrl || ""}
                  onChange={handleChange}
                  placeholder="如: http://user:pass@proxy.example.com:8080"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent"
                />
              </div>

              <div>
                <label
                  htmlFor="userAgent"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  User Agent
                </label>
                <input
                  type="text"
                  id="userAgent"
                  name="userAgent"
                  value={formData.userAgent || ""}
                  onChange={handleChange}
                  placeholder="自定义 User Agent"
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="width"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    宽度
                  </label>
                  <input
                    type="number"
                    id="width"
                    value={formData.dimensions?.width || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        dimensions: {
                          width: parseInt(e.target.value) || 1920,
                          height: prev.dimensions?.height || 1080,
                        },
                      }))
                    }
                    placeholder="1920"
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent"
                  />
                </div>
                <div>
                  <label
                    htmlFor="height"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    高度
                  </label>
                  <input
                    type="number"
                    id="height"
                    value={formData.dimensions?.height || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        dimensions: {
                          width: prev.dimensions?.width || 1920,
                          height: parseInt(e.target.value) || 1080,
                        },
                      }))
                    }
                    placeholder="1080"
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Submit Buttons */}
          <div className="flex justify-end gap-3 mt-8">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={isLoading || !formData.projectId}
              className="px-6 py-2 bg-[#4CAF50] hover:bg-[#45a049] text-white rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isLoading && <LoadingSpinner className="h-4 w-4" />}
              创建会话
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}

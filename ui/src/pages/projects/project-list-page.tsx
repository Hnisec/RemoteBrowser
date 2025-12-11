import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Pencil, Trash2, Star, MoreHorizontal } from "lucide-react";
import { projectService } from "@/services/project.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Project } from "@/types/project";

export function ProjectListPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteProjectId, setDeleteProjectId] = useState<string | null>(null);

  const fetchProjects = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await projectService.getProjects();
      setProjects(response.projects);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load projects");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleDeleteProject = async (projectId: string) => {
    try {
      await projectService.deleteProject(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setDeleteProjectId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project");
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  if (isLoading) {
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
        {/* Header Card */}
        <div className="flex justify-between items-center mb-8 p-5 bg-white rounded-lg shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mb-4">
              📁 项目管理器
            </h1>
            <div className="flex gap-8">
              <div className="text-center">
                <div className="text-3xl font-bold text-[#4CAF50]">
                  {projects.length}
                </div>
                <div className="text-sm text-gray-500 mt-1">项目总数</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-[#4CAF50]">
                  {projects.filter(p => p.is_default).length}
                </div>
                <div className="text-sm text-gray-500 mt-1">默认项目</div>
              </div>
            </div>
          </div>
          <button
            onClick={() => navigate("/projects/new")}
            className="bg-[#4CAF50] hover:bg-[#45a049] text-white px-6 py-3 rounded-md font-medium transition-colors"
          >
            + 新建项目
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">
            {error}
          </div>
        )}

        {/* Projects Grid or Empty State */}
        {projects.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-lg shadow-sm">
            <div className="text-6xl mb-5">📭</div>
            <div className="text-lg text-gray-500 mb-5">暂无项目</div>
            <button
              onClick={() => navigate("/projects/new")}
              className="bg-[#4CAF50] hover:bg-[#45a049] text-white px-6 py-3 rounded-md font-medium transition-colors"
            >
              创建第一个项目
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map((project) => (
              <div
                key={project.id}
                className="bg-white rounded-lg p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                <div className="flex justify-between items-start mb-4">
                  <Link to={`/projects/${project.id}`} className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold text-gray-800 hover:text-[#4CAF50] transition-colors truncate">
                        {project.name}
                      </h3>
                      {project.is_default && (
                        <span className="bg-green-50 text-[#2e7d32] px-3 py-1 rounded-full text-xs font-semibold uppercase flex items-center gap-1">
                          <Star className="h-3 w-3" />
                          默认
                        </span>
                      )}
                    </div>
                  </Link>
                  {!project.is_default && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="p-2 hover:bg-gray-100 rounded-md transition-colors">
                          <MoreHorizontal className="h-4 w-4 text-gray-500" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => navigate(`/projects/${project.id}/edit`)}
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          编辑
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-red-600 focus:text-red-600"
                          onClick={() => setDeleteProjectId(project.id)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          删除
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>

                <div className="text-sm text-gray-500 mb-4">
                  <div className="mb-2 line-clamp-2">
                    {project.description || "暂无描述"}
                  </div>
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                  <span className="text-xs text-gray-400">
                    创建于 {formatDate(project.created_at)}
                  </span>
                  <Link
                    to={`/projects/${project.id}`}
                    className="bg-[#2196F3] hover:bg-[#1976D2] text-white px-4 py-2 rounded-md text-sm font-medium transition-colors"
                  >
                    查看详情
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Delete Confirmation Dialog */}
        {deleteProjectId && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 max-w-md mx-4 shadow-xl">
              <h2 className="text-xl font-bold text-gray-800 mb-2">删除项目</h2>
              <p className="text-gray-500 mb-6">
                确定要删除这个项目吗？此操作无法撤销。所有关联的会话将被移至默认项目。
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setDeleteProjectId(null)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={() => handleDeleteProject(deleteProjectId)}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

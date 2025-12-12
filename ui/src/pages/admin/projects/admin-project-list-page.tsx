import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  FolderKanban,
  RefreshCw,
  Search,
  ExternalLink,
  User,
  Star,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { projectService } from "@/services/project.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import { Input } from "@/components/ui/input";
import type { AdminProject } from "@/types/project";

const PAGE_SIZE = 10;

export function AdminProjectListPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [total, setTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);

  // Stats from all projects (fetched once)
  const [allProjectsStats, setAllProjectsStats] = useState<{
    total: number;
    defaultProjects: number;
    customProjects: number;
    uniqueOwners: number;
  } | null>(null);

  // Load stats on mount
  useEffect(() => {
    const loadStats = async () => {
      try {
        const result = await projectService.getAllProjects({ limit: 100 });
        setAllProjectsStats({
          total: result.total,
          defaultProjects: result.projects.filter((p) => p.is_default).length,
          customProjects: result.projects.filter((p) => !p.is_default).length,
          uniqueOwners: new Set(result.projects.map((p) => p.owner_id)).size,
        });
      } catch {
        // Ignore stats loading error
      }
    };
    loadStats();
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1); // Reset to first page when search changes
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const result = await projectService.getAllProjects({
        limit: PAGE_SIZE,
        offset: (currentPage - 1) * PAGE_SIZE,
        search: debouncedSearch || undefined,
      });
      setProjects(result.projects);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载项目列表失败");
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, debouncedSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  if (isLoading && projects.length === 0 && currentPage === 1) {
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
              <FolderKanban className="inline-block mr-2 h-6 w-6" />
              项目管理
            </h1>
            <div className="flex gap-8">
              <div className="text-center">
                <div className="text-3xl font-bold text-[#4CAF50]">
                  {allProjectsStats?.total ?? total}
                </div>
                <div className="text-sm text-gray-500 mt-1">项目总数</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-[#FF9800]">
                  {allProjectsStats?.defaultProjects ?? "-"}
                </div>
                <div className="text-sm text-gray-500 mt-1">默认项目</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-[#2196F3]">
                  {allProjectsStats?.customProjects ?? "-"}
                </div>
                <div className="text-sm text-gray-500 mt-1">自定义项目</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-600">
                  {allProjectsStats?.uniqueOwners ?? "-"}
                </div>
                <div className="text-sm text-gray-500 mt-1">项目拥有者</div>
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => loadData()}
              disabled={isLoading}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-3 rounded-md font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              刷新
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="mb-5 bg-white rounded-lg shadow-sm p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="搜索项目名称、拥有者或描述..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
        )}

        {/* Projects Table or Empty State */}
        {projects.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-lg shadow-sm">
            <div className="text-6xl mb-5">
              <FolderKanban className="h-16 w-16 mx-auto text-gray-300" />
            </div>
            <div className="text-lg text-gray-500">
              {searchQuery ? "未找到匹配的项目" : "暂无项目"}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    项目名称
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    描述
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    拥有者
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    类型
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">
                    创建时间
                  </th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {projects.map((project) => (
                  <tr
                    key={project.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <FolderKanban className="h-4 w-4 text-[#4CAF50]" />
                        <span className="font-medium text-gray-800">
                          {project.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600 max-w-xs truncate">
                      {project.description || "-"}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <User className="h-4 w-4" />
                        {project.owner_username}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {project.is_default ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                          <Star className="h-3 w-3" />
                          默认项目
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                          自定义
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500">
                      {formatDate(project.created_at)}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <button
                        onClick={() => navigate(`/projects/${project.id}`)}
                        className="p-2 hover:bg-gray-100 rounded-md transition-colors text-gray-500 hover:text-gray-700"
                        title="查看详情"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-500">
                显示 {(currentPage - 1) * PAGE_SIZE + 1} - {Math.min(currentPage * PAGE_SIZE, total)} / {total} 个项目
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevPage}
                  disabled={currentPage === 1}
                  className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-sm text-gray-600 px-3">
                  第 {currentPage} / {totalPages} 页
                </span>
                <button
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages}
                  className="p-2 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

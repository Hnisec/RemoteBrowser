import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { projectService } from "@/services/project.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import type { Project } from "@/types/project";

const projectFormSchema = z.object({
  name: z
    .string()
    .min(1, "项目名称不能为空")
    .max(100, "项目名称不能超过100个字符"),
  description: z.string().max(500, "描述不能超过500个字符").optional(),
});

type ProjectFormValues = z.infer<typeof projectFormSchema>;

export function ProjectFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;

  const [project, setProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  useEffect(() => {
    if (isEditMode && id) {
      const fetchProject = async () => {
        try {
          setIsLoading(true);
          const data = await projectService.getProject(id);
          setProject(data);
          form.reset({
            name: data.name,
            description: data.description || "",
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : "加载项目失败");
        } finally {
          setIsLoading(false);
        }
      };
      fetchProject();
    }
  }, [id, isEditMode, form]);

  const onSubmit = async (values: ProjectFormValues) => {
    setError(null);
    setIsSubmitting(true);

    try {
      if (isEditMode && id) {
        await projectService.updateProject(id, values);
      } else {
        await projectService.createProject(values);
      }
      navigate("/projects");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存项目失败");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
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

  if (isEditMode && project?.is_default) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] p-5">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="text-gray-500 mb-4">默认项目不能编辑</p>
            <button
              onClick={() => navigate("/projects")}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-md transition-colors inline-flex items-center"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回项目列表
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] p-5">
      <div className="max-w-2xl mx-auto">
        {/* Back Button */}
        <button
          onClick={() => navigate("/projects")}
          className="mb-4 text-gray-600 hover:text-gray-800 inline-flex items-center transition-colors"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回项目列表
        </button>

        {/* Form Card */}
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              {isEditMode ? "📝 编辑项目" : "📁 新建项目"}
            </h1>
            <p className="text-gray-500">
              {isEditMode
                ? "更新项目信息"
                : "创建一个新项目来组织您的浏览器会话"}
            </p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {error && (
              <div className="bg-red-50 text-red-700 p-4 rounded-md">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                项目名称 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="输入项目名称"
                disabled={isSubmitting}
                className="w-full px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
                {...form.register("name")}
              />
              {form.formState.errors.name && (
                <p className="mt-1 text-sm text-red-500">
                  {form.formState.errors.name.message}
                </p>
              )}
              <p className="mt-1 text-sm text-gray-400">
                为项目设置一个唯一的名称
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                项目描述
              </label>
              <textarea
                placeholder="输入项目描述（可选）"
                disabled={isSubmitting}
                rows={4}
                className="w-full px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent transition-all disabled:bg-gray-100 disabled:cursor-not-allowed resize-none"
                {...form.register("description")}
              />
              {form.formState.errors.description && (
                <p className="mt-1 text-sm text-red-500">
                  {form.formState.errors.description.message}
                </p>
              )}
              <p className="mt-1 text-sm text-gray-400">
                帮助您和团队了解此项目的用途
              </p>
            </div>

            <div className="flex gap-3 justify-end pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => navigate("/projects")}
                disabled={isSubmitting}
                className="px-6 py-3 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-3 bg-[#4CAF50] hover:bg-[#45a049] text-white rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center"
              >
                {isSubmitting ? (
                  <>
                    <LoadingSpinner className="mr-2 h-4 w-4" />
                    {isEditMode ? "保存中..." : "创建中..."}
                  </>
                ) : isEditMode ? (
                  "保存修改"
                ) : (
                  "创建项目"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

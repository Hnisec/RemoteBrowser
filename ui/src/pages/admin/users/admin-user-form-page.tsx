import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, UserPlus, UserCog, Check } from "lucide-react";
import { userService } from "@/services/user.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";

const createUserSchema = z.object({
  username: z
    .string()
    .min(3, "用户名至少需要3个字符")
    .max(50, "用户名不能超过50个字符")
    .regex(/^[a-zA-Z0-9_-]+$/, "用户名只能包含字母、数字、下划线和连字符"),
  email: z.string().email("请输入有效的邮箱地址").optional().or(z.literal("")),
  password: z
    .string()
    .min(6, "密码至少需要6个字符")
    .max(100, "密码不能超过100个字符"),
  role: z.enum(["user", "admin"]),
});

const updateUserSchema = z.object({
  username: z
    .string()
    .min(3, "用户名至少需要3个字符")
    .max(50, "用户名不能超过50个字符")
    .regex(/^[a-zA-Z0-9_-]+$/, "用户名只能包含字母、数字、下划线和连字符"),
  email: z.string().email("请输入有效的邮箱地址").optional().or(z.literal("")),
  password: z
    .string()
    .min(6, "密码至少需要6个字符")
    .max(100, "密码不能超过100个字符")
    .optional()
    .or(z.literal("")),
  role: z.enum(["user", "admin"]),
  is_active: z.boolean(),
});

type CreateFormValues = z.infer<typeof createUserSchema>;
type UpdateFormValues = z.infer<typeof updateUserSchema>;

export function AdminUserFormPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;

  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const form = useForm<CreateFormValues | UpdateFormValues>({
    resolver: zodResolver(isEditMode ? updateUserSchema : createUserSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      role: "user",
      ...(isEditMode ? { is_active: true } : {}),
    },
  });

  useEffect(() => {
    if (!isEditMode) return;

    const loadUser = async () => {
      try {
        setIsLoading(true);
        const user = await userService.getUser(id);
        form.reset({
          username: user.username,
          email: user.email || "",
          password: "",
          role: user.role,
          is_active: user.is_active,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "加载用户信息失败");
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
  }, [id, isEditMode, form]);

  const onSubmit = async (values: CreateFormValues | UpdateFormValues) => {
    setError(null);
    setIsSubmitting(true);

    try {
      if (isEditMode) {
        const updateData: Record<string, unknown> = {
          username: values.username,
          email: values.email || undefined,
          role: values.role,
          is_active: (values as UpdateFormValues).is_active,
        };
        // Only include password if it's not empty
        if (values.password) {
          updateData.password = values.password;
        }
        await userService.updateUser(id, updateData);
      } else {
        await userService.createUser({
          username: values.username,
          email: values.email || undefined,
          password: values.password as string,
          role: values.role,
        });
      }
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : isEditMode ? "更新用户失败" : "创建用户失败");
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

  return (
    <div className="min-h-screen bg-[#f5f5f5] p-5">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => navigate("/admin/users")}
            className="p-2 hover:bg-white rounded-md transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <h1 className="text-2xl font-bold text-gray-800">
            {isEditMode ? (
              <>
                <UserCog className="inline-block mr-2 h-6 w-6" />
                编辑用户
              </>
            ) : (
              <>
                <UserPlus className="inline-block mr-2 h-6 w-6" />
                创建用户
              </>
            )}
          </h1>
        </div>

        {/* Success State */}
        {success ? (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">
                {isEditMode ? "用户更新成功！" : "用户创建成功！"}
              </h2>
              <p className="text-gray-500 mb-6">
                用户 {form.getValues("username")} 已{isEditMode ? "更新" : "创建"}
              </p>

              <div className="flex justify-center gap-3">
                <button
                  onClick={() => navigate("/admin/users")}
                  className="px-6 py-3 bg-[#4CAF50] hover:bg-[#45a049] text-white rounded-md font-medium transition-colors"
                >
                  返回用户列表
                </button>
                {!isEditMode && (
                  <button
                    onClick={() => {
                      setSuccess(false);
                      form.reset({
                        username: "",
                        email: "",
                        password: "",
                        role: "user",
                      });
                    }}
                    className="px-6 py-3 border border-gray-300 text-gray-700 rounded-md font-medium hover:bg-gray-50 transition-colors"
                  >
                    创建新用户
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Form */
          <form onSubmit={form.handleSubmit(onSubmit)} className="bg-white rounded-lg shadow-sm p-6">
            {error && (
              <div className="bg-red-50 text-red-700 p-4 rounded-md mb-5">{error}</div>
            )}

            <div className="space-y-5">
              {/* Username */}
              <div>
                <label
                  htmlFor="username"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  用户名 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="username"
                  placeholder="请输入用户名"
                  autoComplete="off"
                  disabled={isSubmitting}
                  {...form.register("username")}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
                <p className="text-xs text-gray-500 mt-1">
                  只能包含字母、数字、下划线和连字符
                </p>
                {form.formState.errors.username && (
                  <p className="text-xs text-red-500 mt-1">
                    {form.formState.errors.username.message}
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  邮箱（可选）
                </label>
                <input
                  type="email"
                  id="email"
                  placeholder="请输入邮箱地址"
                  autoComplete="off"
                  disabled={isSubmitting}
                  {...form.register("email")}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-red-500 mt-1">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  {isEditMode ? "新密码（留空则不修改）" : "密码"}{" "}
                  {!isEditMode && <span className="text-red-500">*</span>}
                </label>
                <input
                  type="password"
                  id="password"
                  placeholder={isEditMode ? "留空则保持原密码" : "请输入密码"}
                  autoComplete="new-password"
                  disabled={isSubmitting}
                  {...form.register("password")}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
                <p className="text-xs text-gray-500 mt-1">
                  密码至少需要6个字符
                </p>
                {form.formState.errors.password && (
                  <p className="text-xs text-red-500 mt-1">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              {/* Role */}
              <div>
                <label
                  htmlFor="role"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  角色 <span className="text-red-500">*</span>
                </label>
                <select
                  id="role"
                  disabled={isSubmitting}
                  {...form.register("role")}
                  className="w-full px-4 py-2 border border-gray-300 rounded-md bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="user">普通用户</option>
                  <option value="admin">管理员</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  管理员可以管理所有用户和项目
                </p>
              </div>

              {/* Is Active (Edit mode only) */}
              {isEditMode && (
                <div className="flex items-center gap-3 p-4 border border-gray-200 rounded-md">
                  <input
                    type="checkbox"
                    id="is_active"
                    {...form.register("is_active")}
                    disabled={isSubmitting}
                    className="w-4 h-4 text-[#4CAF50] border-gray-300 rounded focus:ring-[#4CAF50]"
                  />
                  <div>
                    <label htmlFor="is_active" className="text-sm font-medium text-gray-700">
                      账户启用
                    </label>
                    <p className="text-xs text-gray-500">
                      禁用后用户将无法登录系统
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Submit Buttons */}
            <div className="flex justify-end gap-3 mt-8">
              <button
                type="button"
                onClick={() => navigate("/admin/users")}
                disabled={isSubmitting}
                className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2 bg-[#4CAF50] hover:bg-[#45a049] text-white rounded-md font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isSubmitting && <LoadingSpinner className="h-4 w-4" />}
                {isEditMode ? "保存修改" : "创建用户"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

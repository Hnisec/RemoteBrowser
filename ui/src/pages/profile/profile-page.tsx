import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { User, Shield, Clock, Calendar, Lock, KeyRound, Mail, Pencil, X, Check } from "lucide-react";
import { authService } from "@/services/auth.service";
import { LoadingSpinner } from "@/components/icons/LoadingSpinner";
import type { UserProfile } from "@/types/auth";

const emailSchema = z.object({
  email: z.string().email("请输入有效的邮箱地址").optional().or(z.literal("")),
});

type EmailFormValues = z.infer<typeof emailSchema>;

export function ProfilePage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const emailForm = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      email: "",
    },
  });

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setIsLoading(true);
        const data = await authService.getProfile();
        setProfile(data);
        emailForm.reset({ email: data.email || "" });
      } catch (err) {
        setError(err instanceof Error ? err.message : "加载个人信息失败");
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, [emailForm]);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "从未";
    return new Date(dateString).toLocaleString("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleEditEmail = () => {
    setIsEditingEmail(true);
    setEmailError(null);
    emailForm.reset({ email: profile?.email || "" });
  };

  const handleCancelEmail = () => {
    setIsEditingEmail(false);
    setEmailError(null);
    emailForm.reset({ email: profile?.email || "" });
  };

  const handleSaveEmail = async (values: EmailFormValues) => {
    setEmailError(null);
    setIsSavingEmail(true);

    try {
      const result = await authService.updateEmail({ email: values.email || "" });
      setProfile((prev) => prev ? { ...prev, email: result.email } : null);
      setIsEditingEmail(false);
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : "修改邮箱失败");
    } finally {
      setIsSavingEmail(false);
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

  if (error) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] p-5">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="text-center text-red-600">{error}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] p-5">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800">
            <User className="inline-block mr-2 h-6 w-6" />
            个人中心
          </h1>
          <p className="text-gray-500 mt-1">管理您的账户信息和安全设置</p>
        </div>

        <div className="space-y-5">
          {/* Profile Info Card */}
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <User className="h-5 w-5 text-[#4CAF50]" />
                账户信息
              </h2>
              <p className="text-sm text-gray-500">查看和编辑您的基本账户信息</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between py-2">
                <span className="text-gray-500">用户名</span>
                <span className="font-medium text-gray-800">{profile?.username}</span>
              </div>
              <div className="border-t border-gray-100" />

              {/* Email - Editable */}
              <div className="py-2">
                {isEditingEmail ? (
                  <form onSubmit={emailForm.handleSubmit(handleSaveEmail)}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-gray-500 flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        邮箱
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="email"
                        placeholder="请输入邮箱地址"
                        disabled={isSavingEmail}
                        {...emailForm.register("email")}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#4CAF50] focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed text-sm"
                      />
                      <button
                        type="submit"
                        disabled={isSavingEmail}
                        className="p-2 bg-[#4CAF50] hover:bg-[#45a049] text-white rounded-md transition-colors disabled:opacity-50"
                      >
                        {isSavingEmail ? (
                          <LoadingSpinner className="h-4 w-4" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelEmail}
                        disabled={isSavingEmail}
                        className="p-2 border border-gray-300 hover:bg-gray-50 text-gray-600 rounded-md transition-colors disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {emailForm.formState.errors.email && (
                      <p className="text-xs text-red-500 mt-1">
                        {emailForm.formState.errors.email.message}
                      </p>
                    )}
                    {emailError && (
                      <p className="text-xs text-red-500 mt-1">{emailError}</p>
                    )}
                  </form>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500 flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      邮箱
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-800">
                        {profile?.email || "未设置"}
                      </span>
                      <button
                        onClick={handleEditEmail}
                        className="p-1.5 hover:bg-gray-100 rounded-md transition-colors text-gray-400 hover:text-gray-600"
                        title="编辑邮箱"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-gray-100" />
              <div className="flex items-center justify-between py-2">
                <span className="text-gray-500">角色</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                    profile?.role === "admin"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {profile?.role === "admin" ? (
                    <>
                      <Shield className="h-3 w-3" />
                      管理员
                    </>
                  ) : (
                    <>
                      <User className="h-3 w-3" />
                      普通用户
                    </>
                  )}
                </span>
              </div>
              <div className="border-t border-gray-100" />
              <div className="flex items-center justify-between py-2">
                <span className="text-gray-500">账户状态</span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                    profile?.is_active
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      profile?.is_active ? "bg-green-500" : "bg-red-500"
                    }`}
                  />
                  {profile?.is_active ? "活跃" : "已禁用"}
                </span>
              </div>
            </div>
          </div>

          {/* Activity Card */}
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#2196F3]" />
                账户活动
              </h2>
              <p className="text-sm text-gray-500">您的账户活动记录</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2 text-gray-500">
                  <Calendar className="h-4 w-4" />
                  注册时间
                </div>
                <span className="font-medium text-gray-800">
                  {formatDate(profile?.created_at || null)}
                </span>
              </div>
              <div className="border-t border-gray-100" />
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2 text-gray-500">
                  <Clock className="h-4 w-4" />
                  上次登录
                </div>
                <span className="font-medium text-gray-800">
                  {formatDate(profile?.last_login_at || null)}
                </span>
              </div>
            </div>
          </div>

          {/* Security Card */}
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <Lock className="h-5 w-5 text-[#FF9800]" />
                安全设置
              </h2>
              <p className="text-sm text-gray-500">管理您的账户安全</p>
            </div>
            <div className="p-6">
              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium text-gray-800 flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-gray-400" />
                    登录密码
                  </p>
                  <p className="text-sm text-gray-500 mt-1">
                    定期更改密码可以保护您的账户安全
                  </p>
                </div>
                <button
                  onClick={() => navigate("/profile/password")}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors text-sm font-medium"
                >
                  修改密码
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

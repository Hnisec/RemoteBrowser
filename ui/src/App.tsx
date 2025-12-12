import "@fontsource/inter";
import "@radix-ui/themes/styles.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/contexts/auth-context";
import { SessionsProvider } from "@/contexts/sessions-context";
import { queryClient } from "@/lib/query-client";
import { client } from "@/steel-client";
import { env } from "@/env";

// Pages
import { LoginPage } from "@/pages/login-page";
import {
  ProjectListPage,
  ProjectFormPage,
  ProjectDetailPage,
} from "@/pages/projects";
import {
  SessionListPage,
  SessionFormPage,
  SessionDetailPage,
  SessionViewPage,
} from "@/pages/sessions";
import {
  ProfilePage,
  PasswordChangePage,
} from "@/pages/profile";
import {
  AdminUserListPage,
  AdminUserFormPage,
  AdminProjectListPage,
  AdminSessionListPage,
  AdminDashboardPage,
  AdminAuditLogListPage,
  AdminBrowserSessionListPage,
} from "@/pages/admin";

// Layouts
import { MainLayout } from "@/components/layout/main-layout";

// Route Guards
import { PrivateRoute, PublicRoute, AdminRoute } from "@/components/auth/route-guards";

client.setConfig({
  baseUrl: env.VITE_API_URL,
});

function App() {
  return (
    <BrowserRouter basename="/ui">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="dark" storageKey="steel-ui-theme">
          <AuthProvider>
            <Routes>
              {/* Public Routes */}
              <Route
                path="/login"
                element={
                  <PublicRoute>
                    <LoginPage />
                  </PublicRoute>
                }
              />

              {/* Full-screen Session View (outside MainLayout) */}
              <Route
                path="/sessions/:id/view"
                element={
                  <PrivateRoute>
                    <SessionsProvider>
                      <SessionViewPage />
                    </SessionsProvider>
                  </PrivateRoute>
                }
              />

              {/* Protected Routes with MainLayout */}
              <Route
                element={
                  <PrivateRoute>
                    <SessionsProvider>
                      <MainLayout />
                    </SessionsProvider>
                  </PrivateRoute>
                }
              >
                {/* Default Route - Redirect to sessions */}
                <Route path="/" element={<Navigate to="/sessions" replace />} />

                {/* Sessions */}
                <Route path="/sessions" element={<SessionListPage />} />
                <Route path="/sessions/new" element={<SessionFormPage />} />
                <Route path="/sessions/:id" element={<SessionDetailPage />} />

                {/* Projects */}
                <Route path="/projects" element={<ProjectListPage />} />
                <Route path="/projects/new" element={<ProjectFormPage />} />
                <Route path="/projects/:id" element={<ProjectDetailPage />} />
                <Route path="/projects/:id/edit" element={<ProjectFormPage />} />

                {/* Profile */}
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/profile/password" element={<PasswordChangePage />} />

                {/* Admin Routes */}
                <Route
                  path="/admin/users"
                  element={
                    <AdminRoute>
                      <AdminUserListPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/users/new"
                  element={
                    <AdminRoute>
                      <AdminUserFormPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/users/:id/edit"
                  element={
                    <AdminRoute>
                      <AdminUserFormPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/dashboard"
                  element={
                    <AdminRoute>
                      <AdminDashboardPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/projects"
                  element={
                    <AdminRoute>
                      <AdminProjectListPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/sessions"
                  element={
                    <AdminRoute>
                      <AdminSessionListPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/browser-sessions"
                  element={
                    <AdminRoute>
                      <AdminBrowserSessionListPage />
                    </AdminRoute>
                  }
                />
                <Route
                  path="/admin/audit-logs"
                  element={
                    <AdminRoute>
                      <AdminAuditLogListPage />
                    </AdminRoute>
                  }
                />
              </Route>

              {/* Catch-all route - redirect to login */}
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </BrowserRouter>
  );
}

export default App;

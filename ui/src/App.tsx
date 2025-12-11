import "@fontsource/inter";
import "@radix-ui/themes/styles.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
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

// Layouts
import { MainLayout } from "@/components/layout/main-layout";

// Route Guards
import { PrivateRoute, PublicRoute } from "@/components/auth/route-guards";

// Containers
import { SessionContainer } from "@/containers/session-container";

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

              {/* Protected Routes */}
              <Route
                element={
                  <PrivateRoute>
                    <SessionsProvider>
                      <MainLayout />
                    </SessionsProvider>
                  </PrivateRoute>
                }
              >
                {/* Sessions */}
                <Route path="/" element={<SessionContainer />} />
                <Route path="/sessions/:id" element={<SessionContainer />} />

                {/* Projects */}
                <Route path="/projects" element={<ProjectListPage />} />
                <Route path="/projects/new" element={<ProjectFormPage />} />
                <Route path="/projects/:id" element={<ProjectDetailPage />} />
                <Route path="/projects/:id/edit" element={<ProjectFormPage />} />
              </Route>
            </Routes>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </BrowserRouter>
  );
}

export default App;

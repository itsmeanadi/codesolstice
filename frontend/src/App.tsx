import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { ActiveProjectProvider } from "./app/providers/ActiveProjectProvider";
import { AuthProvider, useAuth } from "./app/providers/AuthProvider";
import { AppShell } from "./components/layout/AppShell";
import { BrandIntro } from "./components/ui/BrandIntro";
import { LoadingSkeleton } from "./components/ui/States";
import { ToastProvider } from "./components/ui/Toast";
import { HelpPage } from "./features/help/HelpPage";
import { LandingPage } from "./features/landing/LandingPage";
import { ProjectsPage } from "./features/projects/ProjectsPage";
import { ProjectWorkspacePage } from "./features/projects/ProjectWorkspacePage";
import { SettingsPage } from "./features/settings/SettingsPage";

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-[1280px] px-6 py-12">
        <LoadingSkeleton lines={3} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <>
            <BrandIntro />
            <LandingPage />
          </>
        }
      />
      <Route
        path="/projects"
        element={
          <ProtectedRoute>
            <ProjectsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/projects/:projectId"
        element={
          <ProtectedRoute>
            <ProjectWorkspacePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/help"
        element={
          <ProtectedRoute>
            <HelpPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ActiveProjectProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </ActiveProjectProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

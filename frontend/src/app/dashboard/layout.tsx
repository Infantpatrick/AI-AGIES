"use client";

import type { ReactNode } from "react";
import ProtectedRoute from "@/components/protected-route";
import { ToastProvider } from "@/contexts/toast-context";
import { WorkspaceProvider } from "@/contexts/workspace-context";
import WorkspaceShell from "@/components/workspace/workspace-shell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <ToastProvider>
        <WorkspaceProvider>
          <WorkspaceShell>{children}</WorkspaceShell>
        </WorkspaceProvider>
      </ToastProvider>
    </ProtectedRoute>
  );
}

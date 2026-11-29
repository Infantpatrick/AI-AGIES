"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";

/**
 * Wrapper that redirects unauthenticated users to /login.
 * Shows a loading indicator while auth state is being determined.
 */
export default function ProtectedRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <div
        className="min-h-screen flex-1 flex items-center justify-center"
        style={{ background: "var(--bg-base)" }}
      >
        <div className="flex flex-col items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center glow animate-pulse"
            style={{
              background: "linear-gradient(135deg, rgba(168,85,247,0.28), rgba(139,92,246,0.16))",
              border: "1px solid rgba(196,181,253,0.28)",
            }}
          >
            <Sparkles size={18} style={{ color: "#C4B5FD" }} />
          </div>
          <p className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
            Loading AGEIS workspace…
          </p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return <>{children}</>;
}

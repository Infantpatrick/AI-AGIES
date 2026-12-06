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
        style={{ background: "#F7F4FF" }}
      >
        <div className="flex flex-col items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center glow animate-pulse"
            style={{
              background: "linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)",
              color: "#FFFFFF",
            }}
          >
            <Sparkles size={18} />
          </div>
          <p
            className="text-xs font-medium"
            style={{ color: "var(--text-secondary)" }}
          >
            Loading NOVA workspace…
          </p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return <>{children}</>;
}

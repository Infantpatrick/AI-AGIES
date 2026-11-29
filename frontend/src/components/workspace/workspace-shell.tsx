"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Bot,
  Brain,
  Calendar,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  Clock,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  Search,
  Settings,
  Sparkles,
  Trash2,
  User,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/dashboard/chat", label: "AI Assistant", Icon: Sparkles },
  { href: "/dashboard/agents", label: "Agents", Icon: Bot },
  { href: "/dashboard/tasks", label: "Tasks", Icon: CheckSquare },
  { href: "/dashboard/calendar", label: "Calendar", Icon: Calendar },
  { href: "/dashboard/memory", label: "Memory", Icon: Brain },
  { href: "/dashboard/conversations", label: "Conversations", Icon: MessagesSquare },
  { href: "/dashboard/knowledge", label: "Knowledge Base", Icon: BookOpen },
  { href: "/dashboard/tools", label: "Tools & Skills", Icon: Wrench },
  { href: "/dashboard/workflows", label: "Workflows", Icon: GitBranch },
  { href: "/dashboard/settings", label: "Settings", Icon: Settings },
] as const;

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const {
    backendState,
    backendMessage,
    tasks,
    memories,
    agents,
    docs,
    conversations,
    notifications,
    markAllNotificationsRead,
    clearNotifications,
  } = useWorkspace();
  const { toast } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Live clock (client-side only to avoid hydration mismatch)
  useEffect(() => {
    const initial = setTimeout(() => setNow(new Date()), 0);
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(id);
    };
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Global search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; label: string; meta: string; href: string }> = [];

    for (const item of NAV_ITEMS) {
      if (item.label.toLowerCase().includes(q)) {
        results.push({ id: `nav-${item.href}`, label: item.label, meta: "Page", href: item.href });
      }
    }
    for (const t of tasks) {
      if (t.title.toLowerCase().includes(q)) {
        results.push({
          id: `task-${t.id}`,
          label: t.title,
          meta: `Task · ${t.priority}`,
          href: "/dashboard/tasks",
        });
      }
    }
    for (const a of agents) {
      if (a.name.toLowerCase().includes(q) || a.role.toLowerCase().includes(q)) {
        results.push({
          id: `agent-${a.id}`,
          label: a.name,
          meta: `Agent · ${a.status}`,
          href: "/dashboard/agents",
        });
      }
    }
    for (const m of memories) {
      if (m.title.toLowerCase().includes(q) || m.content.toLowerCase().includes(q)) {
        results.push({
          id: `mem-${m.id}`,
          label: m.title,
          meta: `Memory · ${m.category}`,
          href: "/dashboard/memory",
        });
      }
    }
    for (const d of docs) {
      if (d.title.toLowerCase().includes(q)) {
        results.push({
          id: `doc-${d.id}`,
          label: d.title,
          meta: `Knowledge · ${d.folder}`,
          href: "/dashboard/knowledge",
        });
      }
    }
    for (const c of conversations) {
      if (c.title.toLowerCase().includes(q)) {
        results.push({
          id: `conv-${c.id}`,
          label: c.title,
          meta: "Conversation",
          href: "/dashboard/conversations",
        });
      }
    }
    return results.slice(0, 7);
  }, [searchQuery, tasks, agents, memories, docs, conversations]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const initials = user?.email?.slice(0, 2).toUpperCase() ?? "AG";
  const displayName = user?.email?.split("@")[0] ?? "Workspace User";

  const activeNav =
    NAV_ITEMS.find((item) =>
      item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href)
    ) ?? NAV_ITEMS[0];

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    toast({ title: "Signed out", description: "Your AGEIS session has ended.", variant: "info" });
    router.push("/login");
  };

  const formattedDate = now
    ? now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
    : "—";
  const formattedTime = now
    ? now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
    : "--:--";

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-1">
      <div
        className="text-[10px] font-semibold uppercase tracking-[0.14em] px-3 pb-2"
        style={{ color: "var(--text-muted)" }}
      >
        Workspace
      </div>
      {NAV_ITEMS.map(({ href, label, Icon }) => {
        const isActive =
          href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`nav-item ${isActive ? "active" : ""}`}
            style={{
              borderLeft: isActive ? "2.5px solid #8B5CF6" : "2.5px solid transparent",
            }}
          >
            <Icon
              size={16}
              style={{
                flexShrink: 0,
                color: isActive ? "#C4B5FD" : "var(--text-secondary)",
              }}
            />
            <span className="truncate flex-1">{label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="app-shell">
      {/* Desktop Left Sidebar */}
      <aside className="sidebar hidden md:flex">
        {/* Brand Header */}
        <div
          className="px-4 py-4 flex items-center gap-3"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <Link href="/dashboard" className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 glow"
              style={{
                background: "linear-gradient(135deg, rgba(168,85,247,0.32), rgba(139,92,246,0.18))",
                border: "1px solid rgba(196,181,253,0.3)",
              }}
            >
              <Sparkles size={17} style={{ color: "#C4B5FD" }} />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[15px] tracking-tight text-gradient leading-none">
                AGEIS
              </div>
              <div className="text-[11px] mt-1 truncate" style={{ color: "var(--text-secondary)" }}>
                Personal AI OS
              </div>
            </div>
          </Link>
        </div>

        {renderNavLinks()}

        {/* Sidebar Footer: User strip */}
        <div
          className="p-3"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <div
            className="flex items-center gap-2.5 p-2 rounded-xl"
            style={{ background: "rgba(41, 29, 64, 0.5)", border: "1px solid var(--border-subtle)" }}
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
              style={{
                background: "linear-gradient(135deg, rgba(168,85,247,0.35), rgba(139,92,246,0.22))",
                color: "#F5F0FF",
                border: "1px solid rgba(196,181,253,0.3)",
              }}
            >
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate" style={{ color: "var(--text-primary)" }}>
                {displayName}
              </div>
              <div className="text-[10px] truncate" style={{ color: "var(--text-secondary)" }}>
                {user?.email ?? "Signed in"}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg transition-colors"
              style={{ color: "var(--text-secondary)" }}
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className="relative z-10 w-64 h-full flex flex-col"
            style={{
              background: "var(--bg-sidebar)",
              borderRight: "1px solid var(--border-subtle)",
            }}
          >
            <div
              className="px-4 py-4 flex items-center justify-between"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{
                    background: "linear-gradient(135deg, rgba(168,85,247,0.3), rgba(139,92,246,0.18))",
                    border: "1px solid rgba(196,181,253,0.28)",
                  }}
                >
                  <Sparkles size={15} style={{ color: "#C4B5FD" }} />
                </div>
                <span className="font-bold text-sm text-gradient">AGEIS</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-lg"
                style={{ color: "var(--text-secondary)" }}
              >
                <X size={18} />
              </button>
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="main-area">
        {/* Top Header */}
        <header className="topbar justify-between">
          {/* Left: Mobile menu + Branding + Welcome Context */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="md:hidden p-2 rounded-lg"
              style={{
                background: "rgba(41, 29, 64, 0.7)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <Menu size={17} />
            </button>

            <div className="flex md:hidden items-center gap-2">
              <Sparkles size={16} style={{ color: "#C4B5FD" }} />
              <span className="font-bold text-sm text-gradient">AGEIS</span>
            </div>

            <div className="hidden sm:flex items-center gap-2.5 min-w-0">
              <span
                className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                style={{
                  background: "rgba(168, 85, 247, 0.14)",
                  color: "#C4B5FD",
                  border: "1px solid rgba(196, 181, 253, 0.2)",
                }}
              >
                {activeNav.label}
              </span>
              <span className="text-xs truncate hidden lg:inline" style={{ color: "var(--text-secondary)" }}>
                Welcome back, {displayName}
              </span>
            </div>
          </div>

          {/* Center: Search Bar */}
          <div ref={searchRef} className="relative flex-1 max-w-md mx-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                placeholder="Search tasks, agents, memory, docs..."
                aria-label="Global workspace search"
                className="input pl-9 pr-8 py-1.5 text-xs"
                style={{
                  background: "rgba(41, 29, 64, 0.65)",
                  borderRadius: 10,
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div
                className="absolute left-0 right-0 mt-2 rounded-xl overflow-hidden z-50 fade-in"
                style={{
                  background: "#211735",
                  border: "1px solid var(--border-default)",
                  boxShadow: "0 16px 40px rgba(8, 4, 18, 0.65)",
                }}
              >
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs" style={{ color: "var(--text-secondary)" }}>
                    No workspace matches for &ldquo;{searchQuery}&rdquo;
                  </div>
                ) : (
                  <div className="py-1.5">
                    {searchResults.map((res) => (
                      <button
                        key={res.id}
                        onClick={() => {
                          setSearchFocused(false);
                          setSearchQuery("");
                          router.push(res.href);
                        }}
                        className="w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors hover:bg-[#291D40]"
                      >
                        <span className="text-xs font-medium truncate" style={{ color: "var(--text-primary)" }}>
                          {res.label}
                        </span>
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full shrink-0"
                          style={{
                            background: "rgba(168, 85, 247, 0.14)",
                            color: "#C4B5FD",
                          }}
                        >
                          {res.meta}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Date/Clock, System Status, Notifications, Profile */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Date & Live Clock */}
            <div
              suppressHydrationWarning
              className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs"
              style={{
                background: "rgba(41, 29, 64, 0.55)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <Clock size={13} style={{ color: "#C4B5FD" }} />
              <span>{formattedDate}</span>
              <span style={{ color: "var(--border-default)" }}>·</span>
              <span className="font-mono font-medium" style={{ color: "var(--text-primary)" }}>
                {formattedTime}
              </span>
            </div>

            {/* System Status */}
            <div
              title={backendMessage}
              className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[11px]"
              style={{
                background: "rgba(41, 29, 64, 0.55)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <span
                className={`status-dot ${
                  backendState === "connected"
                    ? "online"
                    : backendState === "offline"
                    ? "offline"
                    : "loading"
                }`}
              />
              <span className="hidden lg:inline">
                {backendState === "connected"
                  ? "Connected"
                  : backendState === "offline"
                  ? "Demo Mode"
                  : "Checking"}
              </span>
            </div>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-xl transition-colors"
                style={{
                  background: "rgba(41, 29, 64, 0.6)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <Bell size={16} />
                {unreadCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center"
                    style={{ background: "#A855F7", color: "#FAF5FF" }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="absolute right-0 mt-2 w-80 rounded-2xl overflow-hidden z-50 fade-in"
                  style={{
                    background: "#211735",
                    border: "1px solid var(--border-default)",
                    boxShadow: "0 18px 42px rgba(8, 4, 18, 0.7)",
                  }}
                >
                  <div
                    className="px-4 py-3 flex items-center justify-between"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                      Notifications
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-[11px] flex items-center gap-1"
                        style={{ color: "#C4B5FD" }}
                      >
                        <CheckCheck size={12} />
                        Mark read
                      </button>
                      <button
                        onClick={clearNotifications}
                        className="text-[11px] flex items-center gap-1"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[rgba(196,181,253,0.08)]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                        All caught up — no notifications.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.href) router.push(n.href);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-[#291D40] transition-colors flex items-start gap-2.5"
                        >
                          <span
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{
                              background: n.read ? "transparent" : "#A855F7",
                              border: n.read ? "1px solid var(--text-muted)" : "none",
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium" style={{ color: "var(--text-primary)" }}>
                              {n.title}
                            </div>
                            <div className="text-[11px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                              {n.detail}
                            </div>
                            <div className="text-[10px] mt-1" style={{ color: "var(--text-muted)" }}>
                              {n.time}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Profile menu"
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl transition-colors"
                style={{
                  background: "rgba(41, 29, 64, 0.6)",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold"
                  style={{
                    background: "linear-gradient(135deg, #A855F7, #8B5CF6)",
                    color: "#FAF5FF",
                  }}
                >
                  {initials}
                </div>
                <ChevronDown size={13} style={{ color: "var(--text-secondary)" }} />
              </button>

              {profileOpen && (
                <div
                  className="absolute right-0 mt-2 w-60 rounded-2xl overflow-hidden z-50 fade-in"
                  style={{
                    background: "#211735",
                    border: "1px solid var(--border-default)",
                    boxShadow: "0 18px 42px rgba(8, 4, 18, 0.7)",
                  }}
                >
                  <div
                    className="px-4 py-3"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <div className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {displayName}
                    </div>
                    <div className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                      {user?.email}
                    </div>
                  </div>
                  <div className="p-1.5 flex flex-col gap-0.5">
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs hover:bg-[#291D40] transition-colors"
                      style={{ color: "var(--text-primary)" }}
                    >
                      <User size={14} style={{ color: "#C4B5FD" }} />
                      Account & Preferences
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs hover:bg-[#291D40] transition-colors text-left"
                      style={{ color: "var(--color-danger)" }}
                    >
                      <LogOut size={14} />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

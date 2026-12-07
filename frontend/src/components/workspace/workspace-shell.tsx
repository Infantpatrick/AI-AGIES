"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Brain,
  Calendar,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  FlaskConical,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
  Trash2,
  User,
  Workflow,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

/** Exact 7 left-sidebar items required by Part 3.B (Sandbox & Automations live exclusively in Top Nav). */
export const SIDEBAR_NAV = [
  { href: "/dashboard", label: "Home", Icon: Home },
  { href: "/dashboard/chat", label: "AI Assistant", Icon: Sparkles },
  { href: "/dashboard/tasks", label: "Tasks", Icon: CheckSquare },
  { href: "/dashboard/planner", label: "Planner", Icon: Calendar },
  { href: "/dashboard/library", label: "Personal Library", Icon: BookOpen },
  { href: "/dashboard/memory", label: "Memory", Icon: Brain },
  { href: "/dashboard/settings", label: "Settings & Privacy", Icon: Settings },
] as const;

const TOP_NAV_LINKS = [
  { href: "/dashboard/sandbox", label: "Sandbox", Icon: FlaskConical },
  { href: "/dashboard/automations", label: "Automations", Icon: Workflow },
  { href: "/dashboard/tasks", label: "Tasks", Icon: CheckSquare },
] as const;

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const {
    backendState,
    backendMessage,
    tasks,
    libraryItems,
    memories,
    plannerEvents,
    notifications,
    markAllNotificationsRead,
    clearNotifications,
    profilePrefs,
    setPendingChatPrompt,
  } = useWorkspace();
  const { toast } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const displayName =
    profilePrefs.displayName.trim() || user?.email?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const results: Array<{
      id: string;
      label: string;
      meta: string;
      href: string;
    }> = [];

    for (const t of tasks) {
      if (
        t.title.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q)
      ) {
        results.push({
          id: `task-${t.id}`,
          label: t.title,
          meta: `Task · ${t.priority}`,
          href: "/dashboard/tasks",
        });
      }
    }

    for (const item of libraryItems) {
      if (
        item.title.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q)
      ) {
        results.push({
          id: `lib-${item.id}`,
          label: item.title,
          meta: `Library · ${item.category}`,
          href: `/dashboard/library?category=${item.category}`,
        });
      }
    }

    for (const m of memories) {
      if (
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q)
      ) {
        results.push({
          id: `mem-${m.id}`,
          label: m.title,
          meta: `Memory · ${m.category}`,
          href: "/dashboard/memory",
        });
      }
    }

    for (const ev of plannerEvents) {
      if (ev.title.toLowerCase().includes(q)) {
        results.push({
          id: `evt-${ev.id}`,
          label: ev.title,
          meta: `Planner · ${ev.date}`,
          href: "/dashboard/planner",
        });
      }
    }

    const pages = [
      ...SIDEBAR_NAV.map((n) => ({ label: n.label, href: n.href })),
      ...TOP_NAV_LINKS.map((n) => ({ label: n.label, href: n.href })),
    ];
    for (const p of pages) {
      if (p.label.toLowerCase().includes(q)) {
        results.push({
          id: `page-${p.href}-${p.label}`,
          label: p.label,
          meta: "Page",
          href: p.href,
        });
      }
    }

    return results.slice(0, 8);
  }, [searchQuery, tasks, libraryItems, memories, plannerEvents]);

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    if (searchResults.length > 0) {
      const first = searchResults[0];
      setSearchOpen(false);
      setSearchQuery("");
      router.push(first.href);
      return;
    }
    setPendingChatPrompt(trimmed);
    setSearchOpen(false);
    setSearchQuery("");
    if (pathname !== "/dashboard/chat") {
      router.push("/dashboard/chat");
    }
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    toast({
      title: "Signed out",
      description: "Your NOVA session has ended.",
      variant: "info",
    });
    router.push("/login");
  };

  const renderSidebarLinks = (onNavigate?: () => void) => (
    <nav
      aria-label="Primary Sidebar"
      className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-1"
    >
      {SIDEBAR_NAV.map(({ href, label, Icon }) => {
        const isActive =
          href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`nav-item ${isActive ? "active" : ""}`}
          >
            <Icon
              size={17}
              style={{
                flexShrink: 0,
                color: isActive ? "#7C3AED" : "var(--text-muted)",
              }}
            />
            <span className="truncate flex-1">{label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="app-shell md:flex-row">
      {/* ── Desktop Left Sidebar (NOVA Logo -> Nav -> Status & Profile) ── */}
      <aside className="sidebar hidden md:flex">
        <div
          className="px-4 min-h-[68px] flex items-center gap-2.5 shrink-0"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center glow shrink-0"
              style={{
                background: "linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)",
                color: "#FFFFFF",
              }}
            >
              <Sparkles size={17} />
            </div>
            <div className="leading-tight min-w-0">
              <div className="font-bold text-[15px] tracking-tight text-gradient">
                NOVA
              </div>
              <div
                className="text-[10px] font-medium truncate"
                style={{ color: "var(--text-muted)" }}
              >
                Your Personal AI Assistant
              </div>
            </div>
          </Link>
        </div>

        {renderSidebarLinks()}

        {/* Sidebar Footer: Backend status + user profile */}
        <div
          className="p-3 flex flex-col gap-2"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <div
            title={backendMessage}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px]"
            style={{
              background: "#FFFFFF",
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
            <span className="truncate font-medium">
              {backendState === "connected"
                ? "NOVA Backend Ready"
                : backendState === "offline"
                  ? "Backend Offline"
                  : "Checking Service…"}
            </span>
          </div>

          <div
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl"
            style={{
              background: "#FFFFFF",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
              style={{
                background: "#EDE9FE",
                color: "#6D28D9",
              }}
            >
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div
                className="text-xs font-semibold truncate"
                style={{ color: "var(--text-primary)" }}
              >
                {displayName}
              </div>
              <div
                className="text-[10px] truncate"
                style={{ color: "var(--text-muted)" }}
              >
                {user?.email}
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg hover:bg-[#FFF1F2] transition-colors"
              style={{ color: "var(--text-muted)" }}
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Right Column Shell: Top Bar + Main Content ─────────── */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Persistent Global Top Navigation Bar */}
        <header className="topbar justify-between">
          {/* Mobile Drawer Trigger + Mobile Brand */}
          <div className="flex md:hidden items-center gap-2.5 shrink-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="p-2 rounded-xl"
              style={{
                background: "#F7F4FF",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <Menu size={17} />
            </button>
            <Link href="/dashboard" className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center glow shrink-0"
                style={{
                  background:
                    "linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)",
                  color: "#FFFFFF",
                }}
              >
                <Sparkles size={15} />
              </div>
              <span className="font-bold text-sm text-gradient">NOVA</span>
            </Link>
          </div>

          {/* Normal Global Search Bar */}
          <div ref={searchRef} className="relative flex-1 max-w-md">
            <form
              onSubmit={handleGlobalSearchSubmit}
              role="search"
              aria-label="Global workspace search"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all"
              style={{
                background: "#F7F4FF",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <Search
                size={15}
                style={{ color: "var(--text-muted)", flexShrink: 0 }}
              />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search tasks, library, memory, or pages..."
                aria-label="Search workspace"
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm outline-none"
                style={{ color: "var(--text-primary)" }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchOpen(false);
                  }}
                  aria-label="Clear search"
                  className="p-0.5 rounded"
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={13} />
                </button>
              )}
            </form>

            {searchOpen && searchQuery.trim() && (
              <div
                className="absolute left-0 right-0 mt-2 rounded-2xl overflow-hidden z-50 fade-in card"
                style={{ boxShadow: "0 16px 38px rgba(91, 33, 182, 0.14)" }}
              >
                {searchResults.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPendingChatPrompt(searchQuery.trim());
                      setSearchQuery("");
                      setSearchOpen(false);
                      router.push("/dashboard/chat");
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-[#F7F4FF] transition-colors flex items-center gap-2.5 text-xs"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <Sparkles size={14} style={{ color: "#7C3AED" }} />
                    <span>
                      Ask NOVA AI about{" "}
                      <strong>&ldquo;{searchQuery.trim()}&rdquo;</strong>
                    </span>
                  </button>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-[rgba(124,58,237,0.08)]">
                    {searchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery("");
                          router.push(res.href);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#F7F4FF] transition-colors flex items-center justify-between gap-3"
                      >
                        <span
                          className="text-xs font-semibold truncate"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {res.label}
                        </span>
                        <span
                          className="text-[11px] shrink-0"
                          style={{ color: "var(--text-muted)" }}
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

          {/* Right: Sandbox, Automations, Tasks, Notifications, User Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <nav
              aria-label="Quick Top Navigation"
              className="hidden lg:flex items-center gap-1"
            >
              {TOP_NAV_LINKS.map(({ href, label, Icon }) => {
                const isActive = pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      background: isActive ? "#EDE9FE" : "transparent",
                      color: isActive ? "#6D28D9" : "var(--text-secondary)",
                      border: "1px solid",
                      borderColor: isActive
                        ? "rgba(124, 58, 237, 0.22)"
                        : "transparent",
                    }}
                  >
                    <Icon size={14} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Compact icon shortcuts on medium screens */}
            <div className="flex lg:hidden items-center gap-1">
              {TOP_NAV_LINKS.slice(0, 2).map(({ href, label, Icon }) => {
                const isActive = pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    title={label}
                    aria-label={label}
                    className="p-2 rounded-xl transition-colors"
                    style={{
                      background: isActive ? "#EDE9FE" : "#F7F4FF",
                      color: isActive ? "#6D28D9" : "var(--text-secondary)",
                      border: "1px solid var(--border-subtle)",
                    }}
                  >
                    <Icon size={15} />
                  </Link>
                );
              })}
            </div>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-xl transition-colors hover:bg-[#EDE9FE]"
                style={{
                  background: "#F7F4FF",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <Bell size={16} />
                {unreadCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center"
                    style={{ background: "#7C3AED", color: "#FFFFFF" }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="absolute right-0 mt-2 w-80 rounded-2xl overflow-hidden z-50 fade-in card"
                  style={{ boxShadow: "0 16px 38px rgba(91, 33, 182, 0.14)" }}
                >
                  <div
                    className="px-4 py-3 flex items-center justify-between"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <span
                      className="text-xs font-semibold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Notifications
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium flex items-center gap-1"
                        style={{ color: "#7C3AED" }}
                      >
                        <CheckCheck size={12} />
                        Mark read
                      </button>
                      <button
                        onClick={clearNotifications}
                        aria-label="Clear notifications"
                        className="text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[rgba(124,58,237,0.08)]">
                    {notifications.length === 0 ? (
                      <div
                        className="p-6 text-center text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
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
                          className="w-full text-left px-4 py-3 hover:bg-[#F7F4FF] transition-colors flex items-start gap-2.5"
                        >
                          <span
                            className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                            style={{
                              background: n.read ? "transparent" : "#7C3AED",
                              border: n.read
                                ? "1px solid var(--text-disabled)"
                                : "none",
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div
                              className="text-xs font-semibold"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {n.title}
                            </div>
                            <div
                              className="text-[11px] mt-0.5"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {n.detail}
                            </div>
                            <div
                              className="text-[10px] mt-1"
                              style={{ color: "var(--text-muted)" }}
                            >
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

            {/* Profile & Account Menu */}
            <div ref={profileRef} className="relative">
              <button
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label="Account menu"
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl transition-colors hover:bg-[#EDE9FE]"
                style={{
                  background: "#F7F4FF",
                  border: "1px solid var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold"
                  style={{
                    background: "linear-gradient(135deg, #7C3AED, #A855F7)",
                    color: "#FFFFFF",
                  }}
                >
                  {initials}
                </div>
                <span className="hidden xl:inline text-xs font-medium max-w-[100px] truncate">
                  {displayName}
                </span>
                <ChevronDown
                  size={13}
                  style={{ color: "var(--text-secondary)" }}
                />
              </button>

              {profileOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 rounded-2xl overflow-hidden z-50 fade-in card"
                  style={{ boxShadow: "0 16px 38px rgba(91, 33, 182, 0.14)" }}
                >
                  <div
                    className="px-4 py-3"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <div
                      className="text-xs font-semibold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {displayName}
                    </div>
                    <div
                      className="text-[11px] truncate"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {user?.email}
                    </div>
                  </div>
                  <div className="p-1.5 flex flex-col gap-0.5">
                    <Link
                      href="/dashboard/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-[#F7F4FF] transition-colors"
                      style={{ color: "var(--text-primary)" }}
                    >
                      <User size={14} style={{ color: "#7C3AED" }} />
                      Settings &amp; Privacy
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium hover:bg-[#FFF1F2] transition-colors text-left"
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

        {/* Main Workspace Content */}
        <main className="main-area">{children}</main>
      </div>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs"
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
                    background:
                      "linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%)",
                    color: "#FFFFFF",
                  }}
                >
                  <Sparkles size={15} />
                </div>
                <span className="font-bold text-sm text-gradient">NOVA</span>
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
            {renderSidebarLinks(() => setMobileOpen(false))}
            <div
              className="p-3 flex flex-col gap-1"
              style={{ borderTop: "1px solid var(--border-subtle)" }}
            >
              <Link
                href="/dashboard/sandbox"
                onClick={() => setMobileOpen(false)}
                className="nav-item"
              >
                <FlaskConical size={16} style={{ color: "#7C3AED" }} />
                <span>Sandbox</span>
              </Link>
              <Link
                href="/dashboard/automations"
                onClick={() => setMobileOpen(false)}
                className="nav-item"
              >
                <Workflow size={16} style={{ color: "#7C3AED" }} />
                <span>Automations</span>
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

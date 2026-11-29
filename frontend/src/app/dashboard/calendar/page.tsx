"use client";

import { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace, type WorkspaceEvent } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

type CalendarView = "month" | "week";

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function CalendarPage() {
  const { events, addEvent, deleteEvent, tasks } = useWorkspace();
  const { toast } = useToast();

  const [view, setView] = useState<CalendarView>("month");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey(new Date()));

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [evtTitle, setEvtTitle] = useState("");
  const [evtDate, setEvtDate] = useState(() => toDateKey(new Date()));
  const [evtTime, setEvtTime] = useState("10:00");
  const [evtCategory, setEvtCategory] = useState<WorkspaceEvent["category"]>("focus");
  const [evtNotes, setEvtNotes] = useState("");

  const todayKey = toDateKey(new Date());

  // Build month grid (6 rows x 7 cols = 42 days)
  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay(); // 0 = Sun
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  // Build week days (Sun..Sat containing cursorDate)
  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const itemsForDay = (dateKey: string) => {
    const dayEvents = events.filter((e) => e.date === dateKey);
    const dayTasks = tasks.filter(
      (t) => t.due_at && t.due_at.slice(0, 10) === dateKey
    );
    return { dayEvents, dayTasks };
  };

  const navigate = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (view === "month") {
      next.setMonth(cursorDate.getMonth() + dir);
    } else {
      next.setDate(cursorDate.getDate() + dir * 7);
    }
    setCursorDate(next);
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    addEvent({
      title: evtTitle.trim(),
      date: evtDate,
      time: evtTime,
      category: evtCategory,
      notes: evtNotes.trim() || undefined,
    });
    toast({
      title: "Event scheduled",
      description: `${evtTitle.trim()} on ${evtDate} at ${evtTime}`,
      variant: "success",
    });
    setSelectedDate(evtDate);
    setEvtTitle("");
    setEvtNotes("");
    setModalOpen(false);
  };

  const selectedItems = itemsForDay(selectedDate);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Calendar &amp; Schedule</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
            Plan deep work blocks, meetings, and inspect upcoming task deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="flex p-1 rounded-xl text-xs font-medium"
            style={{ background: "var(--bg-card)", border: "1px solid var(--border-subtle)" }}
          >
            {(["month", "week"] as CalendarView[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 rounded-lg capitalize ${
                  view === v ? "bg-primary text-white" : ""
                }`}
                style={{ color: view === v ? "#FAF5FF" : "var(--text-secondary)" }}
              >
                {v}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              setEvtDate(selectedDate);
              setModalOpen(true);
            }}
            className="btn btn-primary btn-sm"
          >
            <Plus size={14} />
            Add Event
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 card p-4 sm:p-5">
          {/* Calendar Toolbar */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
              {cursorDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => navigate(-1)}
                aria-label="Previous"
                className="btn btn-ghost btn-xs p-1.5"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  setCursorDate(now);
                  setSelectedDate(toDateKey(now));
                }}
                className="btn btn-ghost btn-xs"
              >
                Today
              </button>
              <button
                onClick={() => navigate(1)}
                aria-label="Next"
                className="btn btn-ghost btn-xs p-1.5"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 mb-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div
                key={d}
                className="text-center text-[11px] font-semibold py-1"
                style={{ color: "var(--text-muted)" }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Month View */}
          {view === "month" ? (
            <div className="grid grid-cols-7 gap-1.5">
              {monthDays.map((day) => {
                const key = toDateKey(day);
                const inMonth = day.getMonth() === cursorDate.getMonth();
                const isToday = key === todayKey;
                const isSelected = key === selectedDate;
                const { dayEvents, dayTasks } = itemsForDay(key);
                const total = dayEvents.length + dayTasks.length;

                return (
                  <button
                    key={key}
                    onClick={() => setSelectedDate(key)}
                    className="min-h-[78px] p-2 rounded-xl text-left flex flex-col justify-between transition-all"
                    style={{
                      background: isSelected
                        ? "rgba(168, 85, 247, 0.18)"
                        : "rgba(41, 29, 64, 0.45)",
                      border: "1px solid",
                      borderColor: isSelected
                        ? "rgba(168, 85, 247, 0.55)"
                        : isToday
                        ? "rgba(196, 181, 253, 0.35)"
                        : "var(--border-subtle)",
                      opacity: inMonth ? 1 : 0.4,
                    }}
                  >
                    <span
                      className="text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center"
                      style={{
                        background: isToday ? "#A855F7" : "transparent",
                        color: isToday ? "#FAF5FF" : "var(--text-primary)",
                      }}
                    >
                      {day.getDate()}
                    </span>

                    <div className="flex flex-col gap-0.5 w-full overflow-hidden">
                      {dayEvents.slice(0, 1).map((ev) => (
                        <span
                          key={ev.id}
                          className="text-[10px] truncate px-1.5 py-0.5 rounded"
                          style={{
                            background: "rgba(168, 85, 247, 0.22)",
                            color: "#DDD6FE",
                          }}
                        >
                          {ev.title}
                        </span>
                      ))}
                      {total > 1 && (
                        <span className="text-[10px] pl-1" style={{ color: "#C4B5FD" }}>
                          +{total - 1} more
                        </span>
                      )}
                      {dayEvents.length === 0 && dayTasks.length > 0 && (
                        <span
                          className="text-[10px] truncate px-1.5 py-0.5 rounded"
                          style={{
                            background: "rgba(139, 92, 246, 0.2)",
                            color: "#C4B5FD",
                          }}
                        >
                          {dayTasks[0].title}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            /* Week View */
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {weekDays.map((day) => {
                const key = toDateKey(day);
                const isSelected = key === selectedDate;
                const isToday = key === todayKey;
                const { dayEvents, dayTasks } = itemsForDay(key);
                return (
                  <div
                    key={key}
                    onClick={() => setSelectedDate(key)}
                    className="min-h-[220px] p-2.5 rounded-xl flex flex-col gap-2 cursor-pointer transition-all"
                    style={{
                      background: isSelected
                        ? "rgba(168, 85, 247, 0.16)"
                        : "rgba(41, 29, 64, 0.45)",
                      border: "1px solid",
                      borderColor: isSelected
                        ? "rgba(168, 85, 247, 0.55)"
                        : "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-xs font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: isToday ? "#A855F7" : "transparent",
                          color: isToday ? "#FAF5FF" : "var(--text-primary)",
                        }}
                      >
                        {day.getDate()}
                      </span>
                      <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                        {day.toLocaleDateString(undefined, { weekday: "short" })}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="p-1.5 rounded-lg text-[11px]"
                          style={{
                            background: "rgba(168, 85, 247, 0.2)",
                            color: "#F5F0FF",
                          }}
                        >
                          <div className="font-semibold truncate">{ev.title}</div>
                          <div className="text-[10px]" style={{ color: "#C4B5FD" }}>
                            {ev.time}
                          </div>
                        </div>
                      ))}
                      {dayTasks.map((t) => (
                        <div
                          key={t.id}
                          className="p-1.5 rounded-lg text-[11px]"
                          style={{
                            background: "rgba(139, 92, 246, 0.14)",
                            border: "1px solid rgba(196, 181, 253, 0.18)",
                            color: "#C4B5FD",
                          }}
                        >
                          Due: {t.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Day Details Panel */}
        <aside className="lg:col-span-4 card p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarIcon size={16} style={{ color: "#C4B5FD" }} />
              <h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                {new Date(selectedDate + "T00:00:00").toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </h2>
            </div>
            <button
              onClick={() => {
                setEvtDate(selectedDate);
                setModalOpen(true);
              }}
              className="btn btn-ghost btn-xs"
            >
              <Plus size={12} />
              New
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            {selectedItems.dayEvents.length === 0 && selectedItems.dayTasks.length === 0 ? (
              <div className="panel-secondary p-6 text-center">
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  No events or deadlines scheduled for this day.
                </p>
              </div>
            ) : (
              <>
                {selectedItems.dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="panel-secondary p-3.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full"
                          style={{
                            background: "rgba(168, 85, 247, 0.18)",
                            color: "#C4B5FD",
                          }}
                        >
                          {ev.category}
                        </span>
                        <span className="text-[11px] flex items-center gap-1" style={{ color: "var(--text-muted)" }}>
                          <Clock size={11} />
                          {ev.time}
                        </span>
                      </div>
                      <p className="text-xs font-semibold mt-1.5" style={{ color: "var(--text-primary)" }}>
                        {ev.title}
                      </p>
                      {ev.notes && (
                        <p className="text-[11px] mt-1" style={{ color: "var(--text-secondary)" }}>
                          {ev.notes}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        deleteEvent(ev.id);
                        toast({ title: "Event removed", variant: "info" });
                      }}
                      title="Delete event"
                      style={{ color: "var(--color-danger)" }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}

                {selectedItems.dayTasks.map((t) => (
                  <div
                    key={t.id}
                    className="panel-secondary p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase" style={{ color: "#C4B5FD" }}>
                        Task Deadline
                      </span>
                      <p className="text-xs font-medium truncate mt-0.5" style={{ color: "var(--text-primary)" }}>
                        {t.title}
                      </p>
                    </div>
                    <span className={`badge badge-${t.priority}`}>{t.priority}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </aside>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                Schedule Event
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleAddEvent} className="flex flex-col gap-3.5">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={evtTitle}
                  onChange={(e) => setEvtTitle(e.target.value)}
                  placeholder="e.g. Deep Focus Session"
                  className="input"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={evtDate}
                    onChange={(e) => setEvtDate(e.target.value)}
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                    Time
                  </label>
                  <input
                    type="time"
                    required
                    value={evtTime}
                    onChange={(e) => setEvtTime(e.target.value)}
                    className="input text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Category
                </label>
                <select
                  value={evtCategory}
                  onChange={(e) => setEvtCategory(e.target.value as WorkspaceEvent["category"])}
                  className="input text-xs"
                >
                  <option value="focus">Deep Focus</option>
                  <option value="meeting">Meeting</option>
                  <option value="deadline">Deadline</option>
                  <option value="review">Review</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-secondary)" }}>
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={evtNotes}
                  onChange={(e) => setEvtNotes(e.target.value)}
                  className="input resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn btn-ghost btn-sm">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

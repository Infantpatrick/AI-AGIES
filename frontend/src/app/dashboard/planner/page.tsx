"use client";

import { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspace, type PlannerEvent } from "@/contexts/workspace-context";
import { useToast } from "@/contexts/toast-context";

type PlannerView = "month" | "week" | "day";

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function PlannerPage() {
  const {
    plannerEvents,
    addPlannerEvent,
    deletePlannerEvent,
    tasks,
    memories,
  } = useWorkspace();
  const { toast } = useToast();

  const [view, setView] = useState<PlannerView>("month");
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    toDateKey(new Date())
  );

  // Add Study / Deadline Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:30");
  const [kind, setKind] = useState<PlannerEvent["kind"]>("study");
  const [notes, setNotes] = useState("");

  const todayKey = toDateKey(new Date());

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [cursorDate]);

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
    const dayEvents = plannerEvents
      .filter((e) => e.date === dateKey)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const dayTasks = tasks.filter(
      (t) => t.due_at && t.due_at.slice(0, 10) === dateKey
    );
    return { dayEvents, dayTasks };
  };

  const navigate = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (view === "month") {
      next.setMonth(cursorDate.getMonth() + dir);
    } else if (view === "week") {
      next.setDate(cursorDate.getDate() + dir * 7);
    } else {
      next.setDate(cursorDate.getDate() + dir);
      setSelectedDate(toDateKey(next));
    }
    setCursorDate(next);
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addPlannerEvent({
      title: title.trim(),
      date,
      startTime,
      endTime,
      kind,
      notes: notes.trim() || undefined,
    });
    toast({
      title: "Added to Planner",
      description: `${title.trim()} on ${date} (${startTime}–${endTime})`,
      variant: "success",
    });
    setSelectedDate(date);
    setTitle("");
    setNotes("");
    setModalOpen(false);
  };

  const selectedItems = itemsForDay(selectedDate);
  const goals = memories.filter((m) => m.category === "goal");

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gradient">Planner</h1>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Monthly, weekly, and daily study schedule with integrated goals and
            task deadlines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="flex p-1 rounded-xl text-xs font-semibold"
            style={{
              background: "#FFFFFF",
              border: "1px solid var(--border-subtle)",
            }}
          >
            {(["month", "week", "day"] as PlannerView[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="px-3 py-1.5 rounded-lg capitalize transition-all"
                style={{
                  background: view === v ? "#7C3AED" : "transparent",
                  color: view === v ? "#FFFFFF" : "var(--text-secondary)",
                }}
              >
                {v}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              setDate(selectedDate);
              setModalOpen(true);
            }}
            className="btn btn-primary btn-sm"
          >
            <Plus size={14} />
            Add Study / Deadline
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Calendar Surface */}
        <div className="lg:col-span-8 card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2
              className="text-base font-bold"
              style={{ color: "var(--text-primary)" }}
            >
              {view === "day"
                ? new Date(selectedDate + "T00:00:00").toLocaleDateString(
                    undefined,
                    {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    }
                  )
                : cursorDate.toLocaleDateString(undefined, {
                    month: "long",
                    year: "numeric",
                  })}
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

          {view !== "day" && (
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
          )}

          {view === "month" && (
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
                    onClick={() => {
                      setSelectedDate(key);
                      setCursorDate(day);
                    }}
                    className="min-h-[78px] p-2 rounded-xl text-left flex flex-col justify-between transition-all"
                    style={{
                      background: isSelected ? "#F3EEFF" : "#FAF8FF",
                      border: "1px solid",
                      borderColor: isSelected
                        ? "#7C3AED"
                        : isToday
                          ? "#A78BFA"
                          : "var(--border-subtle)",
                      opacity: inMonth ? 1 : 0.45,
                    }}
                  >
                    <span
                      className="text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center"
                      style={{
                        background: isToday ? "#7C3AED" : "transparent",
                        color: isToday ? "#FFFFFF" : "var(--text-primary)",
                      }}
                    >
                      {day.getDate()}
                    </span>
                    <div className="flex flex-col gap-0.5 w-full overflow-hidden">
                      {dayEvents.slice(0, 1).map((ev) => (
                        <span
                          key={ev.id}
                          className="text-[10px] font-medium truncate px-1.5 py-0.5 rounded"
                          style={{ background: "#EDE9FE", color: "#5B21B6" }}
                        >
                          {ev.title}
                        </span>
                      ))}
                      {total > 1 && (
                        <span
                          className="text-[10px] pl-1 font-medium"
                          style={{ color: "#7C3AED" }}
                        >
                          +{total - 1} more
                        </span>
                      )}
                      {dayEvents.length === 0 && dayTasks.length > 0 && (
                        <span
                          className="text-[10px] font-medium truncate px-1.5 py-0.5 rounded"
                          style={{ background: "#EDE9FE", color: "#5B21B6" }}
                        >
                          {dayTasks[0].title}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {view === "week" && (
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
                      background: isSelected ? "#F3EEFF" : "#FAF8FF",
                      border: "1px solid",
                      borderColor: isSelected
                        ? "#7C3AED"
                        : "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-xs font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: isToday ? "#7C3AED" : "transparent",
                          color: isToday ? "#FFFFFF" : "var(--text-primary)",
                        }}
                      >
                        {day.getDate()}
                      </span>
                      <span
                        className="text-[10px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {day.toLocaleDateString(undefined, {
                          weekday: "short",
                        })}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="p-2 rounded-lg text-[11px]"
                          style={{
                            background: "#FFFFFF",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          <div
                            className="font-semibold truncate"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {ev.title}
                          </div>
                          <div style={{ color: "#7C3AED" }}>
                            {ev.startTime}–{ev.endTime}
                          </div>
                        </div>
                      ))}
                      {dayTasks.map((t) => (
                        <div
                          key={t.id}
                          className="p-2 rounded-lg text-[11px]"
                          style={{ background: "#EDE9FE", color: "#5B21B6" }}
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

          {view === "day" && (
            <div className="flex flex-col gap-3">
              {selectedItems.dayEvents.length === 0 &&
              selectedItems.dayTasks.length === 0 ? (
                <div className="panel-secondary empty-state py-12">
                  <CalendarIcon size={26} style={{ color: "#7C3AED" }} />
                  <h3>Open day in your study schedule</h3>
                  <p>
                    Click Add Study / Deadline to schedule focused study blocks
                    or exam preparation.
                  </p>
                </div>
              ) : (
                <>
                  {selectedItems.dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="panel-secondary p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="px-3 py-1.5 rounded-xl text-xs font-bold"
                          style={{ background: "#FFFFFF", color: "#6D28D9" }}
                        >
                          {ev.startTime} – {ev.endTime}
                        </div>
                        <div>
                          <div
                            className="text-sm font-bold"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {ev.title}
                          </div>
                          {ev.notes && (
                            <div
                              className="text-xs"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {ev.notes}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className="text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full"
                        style={{ background: "#EDE9FE", color: "#6D28D9" }}
                      >
                        {ev.kind}
                      </span>
                    </div>
                  ))}
                  {selectedItems.dayTasks.map((t) => (
                    <div
                      key={t.id}
                      className="panel-secondary p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <span
                          className="text-[10px] font-semibold uppercase"
                          style={{ color: "#7C3AED" }}
                        >
                          Task Deadline
                        </span>
                        <div
                          className="text-sm font-semibold"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {t.title}
                        </div>
                      </div>
                      <span className={`badge badge-${t.priority}`}>
                        {t.priority}
                      </span>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Study Schedule + Goals */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          <div className="card p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon size={16} style={{ color: "#7C3AED" }} />
                <h2
                  className="text-sm font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {new Date(selectedDate + "T00:00:00").toLocaleDateString(
                    undefined,
                    { weekday: "long", month: "short", day: "numeric" }
                  )}
                </h2>
              </div>
              <button
                onClick={() => {
                  setDate(selectedDate);
                  setModalOpen(true);
                }}
                className="btn btn-soft btn-xs"
              >
                <Plus size={12} />
                Add
              </button>
            </div>

            {selectedItems.dayEvents.length === 0 &&
            selectedItems.dayTasks.length === 0 ? (
              <p
                className="text-xs panel-secondary p-4 text-center"
                style={{ color: "var(--text-secondary)" }}
              >
                No study blocks or deadlines on this date.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {selectedItems.dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="panel-secondary p-3.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full"
                          style={{ background: "#EDE9FE", color: "#6D28D9" }}
                        >
                          {ev.kind}
                        </span>
                        <span
                          className="text-[11px] flex items-center gap-1"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <Clock size={11} />
                          {ev.startTime}–{ev.endTime}
                        </span>
                      </div>
                      <p
                        className="text-xs font-bold mt-1.5"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {ev.title}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        deletePlannerEvent(ev.id);
                        toast({
                          title: "Removed from planner",
                          variant: "info",
                        });
                      }}
                      aria-label="Delete schedule item"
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
                      <span
                        className="text-[10px] font-semibold uppercase"
                        style={{ color: "#7C3AED" }}
                      >
                        Task Deadline
                      </span>
                      <p
                        className="text-xs font-semibold truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {t.title}
                      </p>
                    </div>
                    <span className={`badge badge-${t.priority}`}>
                      {t.priority}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Target size={16} style={{ color: "#7C3AED" }} />
              <h2
                className="text-sm font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Active Goals
              </h2>
            </div>
            {goals.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Add goals in Memory to keep them visible alongside your study
                schedule.
              </p>
            ) : (
              goals.map((g) => (
                <div key={g.id} className="panel-secondary p-3">
                  <div
                    className="text-xs font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {g.title}
                  </div>
                  <div
                    className="text-[11px] mt-0.5"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {g.content}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card max-w-md w-full p-6 fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3
                className="text-base font-bold"
                style={{ color: "var(--text-primary)" }}
              >
                Add Study Block or Deadline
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
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Linear Algebra Problem Set"
                  className="input"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Type
                  </label>
                  <select
                    value={kind}
                    onChange={(e) =>
                      setKind(e.target.value as PlannerEvent["kind"])
                    }
                    className="input text-xs"
                  >
                    <option value="study">Study Block</option>
                    <option value="assignment">Assignment</option>
                    <option value="exam">Examination</option>
                    <option value="project">Project</option>
                    <option value="reminder">Reminder</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Start Time
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    End Time
                  </label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="input text-xs"
                  />
                </div>
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Notes (optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save to Planner
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

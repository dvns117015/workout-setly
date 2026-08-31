"use client";

import {
  ArrowUp,
  BedDouble,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  Dumbbell,
  Flame,
  History,
  HeartPulse,
  Home,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Square,
  TimerReset,
  TrendingUp,
  Trash2,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type SetItem = { id: string; reps: number; done: boolean };
type Exercise = { id: string; name: string; sets: SetItem[] };
type Session = {
  id: string;
  date: string;
  title: string;
  exercises: Exercise[];
  completed: boolean;
  kind?: "workout" | "rest";
  elapsedMs?: number;
  runningSince?: number | null;
};
type View = "dashboard" | "workout" | "history";

const STORAGE_KEY = "setly-workouts-v1";
const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
// Đồng hồ buổi tập bị bỏ quên sẽ tự dừng thay vì chạy vô hạn.
const MAX_SESSION_RUN_MS = 6 * 60 * 60 * 1000;

const uid = () => Math.random().toString(36).slice(2, 9);
const toKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const fromKey = (key: string) => new Date(`${key}T12:00:00`);
const shiftDate = (key: string, amount: number) => {
  const date = fromKey(key);
  date.setDate(date.getDate() + amount);
  return toKey(date);
};
const makeSets = (count: number, reps: number, done = false): SetItem[] =>
  Array.from({ length: count }, () => ({ id: uid(), reps, done }));

function makeSession(date: string, title = "Upper body"): Session {
  return {
    id: uid(),
    date,
    title,
    completed: false,
    kind: "workout",
    elapsedMs: 0,
    runningSince: null,
    exercises: [
      { id: uid(), name: "Pull up", sets: makeSets(4, 8) },
      { id: uid(), name: "Push up", sets: makeSets(4, 12) },
      { id: uid(), name: "Bodyweight squat", sets: makeSets(4, 15) },
      { id: uid(), name: "Hanging knee raise", sets: makeSets(3, 8) },
    ],
  };
}

function sampleSessions(today: string): Session[] {
  const presets = [
    { offset: -6, title: "Pull day" },
    { offset: -4, title: "Leg day" },
    { offset: -3, title: "Push day" },
    { offset: -2, title: "Core & Cardio" },
    { offset: -1, title: "Pull day" },
  ];
  const workouts = presets.map(({ offset, title }, index) => {
    const session = makeSession(shiftDate(today, offset), title);
    return {
      ...session,
      completed: true,
      elapsedMs: (26 + index * 3) * 60_000,
      exercises: session.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({ ...set, done: true })),
      })),
    };
  });
  return [
    ...workouts,
    {
      id: uid(),
      date: shiftDate(today, -5),
      title: "Ngày nghỉ phục hồi",
      completed: true,
      kind: "rest",
      exercises: [],
    },
  ];
}

function normalizeSessions(value: unknown): Session[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is Session => Boolean(entry && typeof entry === "object"))
    .map((session) => {
      const elapsedMs =
        typeof session.elapsedMs === "number" && session.elapsedMs > 0 ? session.elapsedMs : 0;
      const startedAt = typeof session.runningSince === "number" ? session.runningSince : null;
      const stale = startedAt !== null && Date.now() - startedAt > MAX_SESSION_RUN_MS;
      return {
        ...session,
        kind: session.kind === "rest" ? "rest" : "workout",
        exercises: Array.isArray(session.exercises) ? session.exercises : [],
        elapsedMs,
        runningSince: stale ? null : startedAt,
      };
    });
}

const exerciseDone = (exercise: Exercise) =>
  exercise.sets.length > 0 && exercise.sets.every((set) => set.done);
const sessionProgress = (session: Session) => {
  if (session.kind === "rest") return { total: 0, done: 0, percent: 100 };
  const total = session.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0);
  const done = session.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.done).length,
    0,
  );
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
};

const sessionElapsed = (session: Session, now: number) =>
  (session.elapsedMs ?? 0) + (session.runningSince ? Math.max(0, now - session.runningSince) : 0);

function formatClock(ms: number) {
  const total = Math.floor(ms / 1000);
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  return hours ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

function formatLongDate(key: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(fromKey(key));
}

export default function HomePage() {
  const [view, setView] = useState<View>("dashboard");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [restMs, setRestMs] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [showExerciseForm, setShowExerciseForm] = useState(false);
  const [showDayMenu, setShowDayMenu] = useState(false);
  const [autoProgressed, setAutoProgressed] = useState(false);
  const [newExercise, setNewExercise] = useState({ name: "", sets: 4, reps: 8 });
  const [now, setNow] = useState(() => Date.now());

  const today = toKey(new Date());
  const selected = sessions.find((session) => session.id === selectedId) ?? null;

  useEffect(() => {
    let active = true;
    const loadSessions = async () => {
      let local: Session[] = [];
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        local = saved ? normalizeSessions(JSON.parse(saved)) : [];
      } catch {
        local = [];
      }

      try {
        const response = await fetch("/api/sessions", { cache: "no-store" });
        if (!response.ok) throw new Error("Remote state unavailable");
        const payload = (await response.json()) as { sessions: Session[] | null };
        const initial = payload.sessions === null
          ? (local.length ? local : sampleSessions(toKey(new Date())))
          : normalizeSessions(payload.sessions);
        if (!active) return;
        setSessions(initial);
        if (payload.sessions === null) {
          void fetch("/api/sessions", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ sessions: initial }),
          });
        }
      } catch {
        if (active) setSessions(local.length ? local : sampleSessions(toKey(new Date())));
      } finally {
        if (active) setHydrated(true);
      }
    };
    void loadSessions();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    const timeout = window.setTimeout(() => {
      void fetch("/api/sessions", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessions }),
      });
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [sessions, hydrated]);

  useEffect(() => {
    if (!timerRunning) return;
    const startedAt = Date.now() - restMs;
    const interval = window.setInterval(() => setRestMs(Date.now() - startedAt), 100);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  // Đồng hồ tổng thời gian buổi tập: chỉ tick lại UI, mốc thời gian nằm trong session.
  const clockRunning = sessions.some((session) => Boolean(session.runningSince));
  useEffect(() => {
    if (!clockRunning) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [clockRunning]);

  const completedDates = useMemo(
    () => new Set(sessions.filter((session) => session.completed).map((session) => session.date)),
    [sessions],
  );

  const streak = useMemo(() => {
    let count = 0;
    let cursor = completedDates.has(today) ? today : shiftDate(today, -1);
    while (completedDates.has(cursor)) {
      count += 1;
      cursor = shiftDate(cursor, -1);
    }
    return count;
  }, [completedDates, today]);

  const week = useMemo(() => {
    const current = fromKey(today);
    const mondayOffset = current.getDay() === 0 ? -6 : 1 - current.getDay();
    return Array.from({ length: 7 }, (_, index) => {
      const key = shiftDate(today, mondayOffset + index);
      const sessionsOnDay = sessions.filter((session) => session.date === key);
      return {
        key,
        label: DAY_LABELS[fromKey(key).getDay()],
        day: fromKey(key).getDate(),
        done: sessionsOnDay.some((session) => session.completed),
        hasWorkout: sessionsOnDay.length > 0,
        hasRest: sessionsOnDay.some((session) => session.kind === "rest"),
      };
    });
  }, [sessions, today]);

  const todaySession = [...sessions].reverse().find((session) => session.date === today);
  const weekDone = sessions.filter(
    (session) => session.kind !== "rest" && session.completed && week.some((day) => day.key === session.date),
  ).length;
  const weekReps = sessions
    .filter((session) => session.kind !== "rest" && week.some((day) => day.key === session.date))
    .reduce(
      (total, session) => total + session.exercises.reduce(
        (exerciseTotal, exercise) => exerciseTotal + exercise.sets.filter((set) => set.done).reduce((sum, set) => sum + set.reps, 0),
        0,
      ),
      0,
    );

  const updateSelected = (updater: (session: Session) => Session) => {
    if (!selectedId) return;
    setSessions((current) =>
      current.map((session) => (session.id === selectedId ? updater(session) : session)),
    );
  };

  const startSessionClock = () =>
    updateSelected((session) =>
      session.runningSince ? session : { ...session, runningSince: Date.now() },
    );

  const pauseSessionClock = () =>
    updateSelected((session) =>
      session.runningSince
        ? { ...session, elapsedMs: sessionElapsed(session, Date.now()), runningSince: null }
        : session,
    );

  const openWorkout = (id: string) => {
    const target = sessions.find((session) => session.id === id);
    if (target?.kind === "rest") {
      setView("history");
      return;
    }
    setSelectedId(id);
    setView("workout");
    setAutoProgressed(false);
    setTimerRunning(false);
    setRestMs(0);
    if (target && !target.completed && !target.runningSince) {
      setSessions((current) =>
        current.map((session) =>
          session.id === id ? { ...session, runningSince: Date.now() } : session,
        ),
      );
    }
  };

  const createWorkout = () => {
    const previous = [...sessions]
      .filter((session) => session.kind !== "rest" && session.date < today && session.exercises.length)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    const session = previous
      ? {
          ...previous,
          id: uid(),
          date: today,
          completed: false,
          kind: "workout" as const,
          elapsedMs: 0,
          runningSince: Date.now(),
          exercises: previous.exercises.map((exercise) => ({
            ...exercise,
            id: uid(),
            sets: exercise.sets.map((set) => ({
              id: uid(),
              reps: set.reps + 1,
              done: false,
            })),
          })),
        }
      : { ...makeSession(today), runningSince: Date.now() };
    setSessions((current) => [...current, session]);
    setSelectedId(session.id);
    setView("workout");
    setShowDayMenu(false);
    setAutoProgressed(Boolean(previous));
    setRestMs(0);
    setTimerRunning(false);
  };

  const createRestDay = () => {
    const rest: Session = {
      id: uid(),
      date: today,
      title: "Ngày nghỉ phục hồi",
      exercises: [],
      completed: true,
      kind: "rest",
      elapsedMs: 0,
      runningSince: null,
    };
    setSessions((current) => [...current, rest]);
    setShowDayMenu(false);
    setView("dashboard");
  };

  const toggleSet = (exerciseId: string, setId: string, wasDone: boolean) => {
    updateSelected((session) => ({
      ...session,
      completed: false,
      exercises: session.exercises.map((exercise) =>
        exercise.id !== exerciseId
          ? exercise
          : {
              ...exercise,
              sets: exercise.sets.map((set) => {
                if (set.id !== setId) return set;
                return { ...set, done: !set.done };
              }),
            },
      ),
    }));
    if (!wasDone) {
      setRestMs(0);
      setTimerRunning(true);
      startSessionClock();
    }
  };

  const updateReps = (exerciseId: string, setId: string, reps: number) => {
    updateSelected((session) => ({
      ...session,
      exercises: session.exercises.map((exercise) =>
        exercise.id !== exerciseId
          ? exercise
          : {
              ...exercise,
              sets: exercise.sets.map((set) =>
                set.id === setId ? { ...set, reps: Math.max(0, reps || 0) } : set,
              ),
            },
      ),
    }));
  };

  const addExercise = () => {
    if (!newExercise.name.trim()) return;
    updateSelected((session) => ({
      ...session,
      exercises: [
        ...session.exercises,
        {
          id: uid(),
          name: newExercise.name.trim(),
          sets: makeSets(Math.max(1, newExercise.sets), Math.max(0, newExercise.reps)),
        },
      ],
    }));
    setNewExercise({ name: "", sets: 4, reps: 8 });
    setShowExerciseForm(false);
  };

  const finishWorkout = () => {
    updateSelected((session) => ({
      ...session,
      completed: true,
      elapsedMs: sessionElapsed(session, Date.now()),
      runningSince: null,
    }));
    setTimerRunning(false);
    setView("dashboard");
  };

  const timerText = `${String(Math.floor(restMs / 60000)).padStart(2, "0")}:${String(
    Math.floor((restMs % 60000) / 1000),
  ).padStart(2, "0")}:${Math.floor((restMs % 1000) / 100)}`;

  if (!hydrated) return <div className="loading-screen"><Dumbbell /> Đang chuẩn bị buổi tập…</div>;

  return (
    <main className="app-shell">
      {view !== "workout" && (
        <header className="topbar">
          <div className="brand-mark">S</div>
          <span className="brand-name">SETLY</span>
          <button className="avatar" aria-label="Tài khoản">AN</button>
        </header>
      )}

      {view === "dashboard" && (
        <>
          <section className="dashboard-hero">
            <div className="hero-copy">
              <p className="eyebrow">{formatLongDate(today).toUpperCase()}</p>
              <h1>Thêm một ngày.<br />Mạnh hơn một chút.</h1>
            </div>
            <div className="streak-stage">
              <div className="streak-glow" />
              <div className="streak-flame"><Flame size={32} fill="currentColor" /></div>
              <div className="streak-number"><strong>{streak}</strong><span>NGÀY KỶ LUẬT</span></div>
            </div>
            <p className="motivation-line">Bạn không cần hoàn hảo. Chỉ cần không bỏ cuộc hôm nay.</p>
          </section>

          <section className="quick-stats" aria-label="Thành tích tuần này">
            <div><Trophy size={17} /><strong>{weekDone}</strong><span>BUỔI TUẦN NÀY</span></div>
            <div><Zap size={17} /><strong>{weekReps}</strong><span>REP ĐÃ HOÀN THÀNH</span></div>
            <div><TrendingUp size={17} /><strong>+1</strong><span>REP MỖI BUỔI</span></div>
          </section>

          <section className="week-card" aria-label="Lịch tập tuần này">
            <div className="section-heading">
              <div><p>TUẦN NÀY</p><h2>{weekDone} buổi đã tập</h2></div>
              <button className="icon-button" aria-label="Xem lịch sử" onClick={() => setView("history")}><CalendarDays size={17} /></button>
            </div>
            <div className="week-grid">
              {week.map((item) => (
                <button
                  className={`day ${item.key === today ? "active" : ""} ${item.done ? "done" : ""}`}
                  key={item.key}
                  onClick={() => {
                    const session = sessions.find((entry) => entry.date === item.key);
                    if (session) openWorkout(session.id);
                  }}
                  aria-label={`${item.label} ngày ${item.day}${item.done ? ", đã tập" : ""}`}
                >
                  <span>{item.label}</span>
                  <strong>{item.hasRest ? <BedDouble size={15} /> : item.done ? <Check size={15} strokeWidth={3} /> : item.day}</strong>
                  {item.hasWorkout && !item.done && <i />}
                </button>
              ))}
            </div>
          </section>

          {todaySession?.kind === "rest" ? (
            <section className="rest-day-card">
              <div className="rest-orbit"><HeartPulse size={24} /></div>
              <div><p>HÔM NAY · NGHỈ CHỦ ĐỘNG</p><h2>Phục hồi cũng là một phần của tiến bộ.</h2><span>Ngủ đủ · Ăn tốt · Trở lại mạnh hơn</span></div>
              <button onClick={createWorkout}><Zap size={16} /> Vẫn muốn tập</button>
            </section>
          ) : todaySession ? (
            <TodayWorkout session={todaySession} onOpen={() => openWorkout(todaySession.id)} />
          ) : (
            <section className="empty-card">
              <div className="empty-icon"><CalendarPlus size={25} /></div>
              <p>HÔM NAY BẠN CHỌN GÌ?</p>
              <h2>Giữ nhịp. Dù là tập luyện hay phục hồi.</h2>
              <button className="primary-button" onClick={() => setShowDayMenu(true)}><Plus size={17} /> Thêm hoạt động hôm nay</button>
            </section>
          )}
        </>
      )}

      {view === "history" && (
        <section className="history-view">
          <div className="page-title">
            <div><p className="eyebrow">NHẬT KÝ CỦA BẠN</p><h1>Lịch sử tập</h1></div>
            <div className="history-total"><strong>{sessions.filter((s) => s.kind !== "rest" && s.completed).length}</strong><span>buổi tập</span></div>
          </div>
          <div className="history-list">
            {[...sessions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((session) => {
                const progress = sessionProgress(session);
                return (
                  <article className="history-item" key={session.id}>
                    <div className={`history-check ${session.completed ? "complete" : ""} ${session.kind === "rest" ? "rest" : ""}`}>
                      {session.kind === "rest" ? <BedDouble size={18} /> : session.completed ? <Check size={18} strokeWidth={3} /> : `${progress.percent}%`}
                    </div>
                    <button className="history-main" onClick={() => openWorkout(session.id)}>
                      <span>{formatLongDate(session.date)}</span>
                      <strong>{session.title}</strong>
                      <small>{session.kind === "rest" ? "Phục hồi chủ động" : `${session.exercises.length} bài · ${progress.done}/${progress.total} hiệp${sessionElapsed(session, now) > 0 ? ` · ${formatClock(sessionElapsed(session, now))}` : ""}`}</small>
                    </button>
                    <button
                      className="delete-button"
                      aria-label={`Xoá ${session.title}`}
                      onClick={() => {
                        if (window.confirm("Xoá buổi tập này?")) {
                          setSessions((current) => current.filter((item) => item.id !== session.id));
                        }
                      }}
                    ><Trash2 size={16} /></button>
                  </article>
                );
              })}
          </div>
        </section>
      )}

      {view === "workout" && selected && selected.kind !== "rest" && (
        <section className="workout-view">
          <header className="workout-topbar">
            <button className="icon-button dark" aria-label="Quay lại" onClick={() => setView("dashboard")}><ChevronLeft size={20} /></button>
            <div className={`workout-clock ${selected.runningSince ? "running" : "paused"}`}>
              <span>
                {selected.completed
                  ? "TỔNG THỜI GIAN BUỔI TẬP"
                  : selected.runningSince
                    ? "ĐANG TẬP"
                    : "ĐỒNG HỒ ĐANG TẠM DỪNG"}
              </span>
              <div>
                <strong>{formatClock(sessionElapsed(selected, now))}</strong>
                <em>{sessionProgress(selected).percent}%</em>
              </div>
            </div>
            <button
              className="icon-button dark"
              aria-label={selected.runningSince ? "Tạm dừng đồng hồ buổi tập" : "Chạy đồng hồ buổi tập"}
              onClick={() => (selected.runningSince ? pauseSessionClock() : startSessionClock())}
            >
              {selected.runningSince ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
            </button>
          </header>

          <div className="workout-heading">
            {autoProgressed && (
              <div className="progression-badge"><ArrowUp size={14} /> Tự động tăng 1 rep từ buổi gần nhất</div>
            )}
            <input
              className="title-input"
              aria-label="Tên buổi tập"
              value={selected.title}
              onChange={(event) => updateSelected((session) => ({ ...session, title: event.target.value }))}
            />
            <input
              className="date-input"
              aria-label="Ngày tập"
              type="date"
              value={selected.date}
              onChange={(event) => updateSelected((session) => ({ ...session, date: event.target.value }))}
            />
            <div className="progress-track"><i style={{ width: `${sessionProgress(selected).percent}%` }} /></div>
          </div>

          <div className="exercise-list">
            {selected.exercises.map((exercise, exerciseIndex) => (
              <article className={`exercise-card ${exerciseDone(exercise) ? "exercise-complete" : ""}`} key={exercise.id}>
                <div className="exercise-head">
                  <span className="exercise-index">{String(exerciseIndex + 1).padStart(2, "0")}</span>
                  <input
                    aria-label={`Tên bài tập ${exerciseIndex + 1}`}
                    value={exercise.name}
                    onChange={(event) => updateSelected((session) => ({
                      ...session,
                      exercises: session.exercises.map((item) => item.id === exercise.id ? { ...item, name: event.target.value } : item),
                    }))}
                  />
                  {exerciseDone(exercise) ? <span className="big-check"><Check size={22} strokeWidth={3} /></span> : <Pencil size={15} />}
                </div>
                <div className="set-labels"><span>HIỆP</span><span>SỐ REP</span><span>XONG</span></div>
                {exercise.sets.map((set, setIndex) => (
                  <div className={`set-row ${set.done ? "set-done" : ""}`} key={set.id}>
                    <strong>{String(setIndex + 1).padStart(2, "0")}</strong>
                    <div className="rep-stepper">
                      <button aria-label="Giảm một rep" onClick={() => updateReps(exercise.id, set.id, set.reps - 1)}>−</button>
                      <input
                        aria-label={`Số rep hiệp ${setIndex + 1}`}
                        inputMode="numeric"
                        type="number"
                        min="0"
                        value={set.reps}
                        onChange={(event) => updateReps(exercise.id, set.id, Number(event.target.value))}
                      />
                      <button aria-label="Tăng một rep" onClick={() => updateReps(exercise.id, set.id, set.reps + 1)}>+</button>
                    </div>
                    <button className="set-check" aria-label={`Đánh dấu hiệp ${setIndex + 1}`} onClick={() => toggleSet(exercise.id, set.id, set.done)}>
                      {set.done && <Check size={18} strokeWidth={3} />}
                    </button>
                    <button
                      className="remove-set"
                      aria-label="Xoá hiệp"
                      onClick={() => updateSelected((session) => ({
                        ...session,
                        exercises: session.exercises.map((item) => item.id === exercise.id ? { ...item, sets: item.sets.filter((entry) => entry.id !== set.id) } : item),
                      }))}
                    ><X size={14} /></button>
                  </div>
                ))}
                <div className="exercise-actions">
                  <button onClick={() => updateSelected((session) => ({
                    ...session,
                    exercises: session.exercises.map((item) => item.id === exercise.id ? { ...item, sets: [...item.sets, { id: uid(), reps: item.sets.at(-1)?.reps ?? 8, done: false }] } : item),
                  }))}><Plus size={14} /> Thêm hiệp</button>
                  <button className="danger-link" onClick={() => updateSelected((session) => ({ ...session, exercises: session.exercises.filter((item) => item.id !== exercise.id) }))}><Trash2 size={14} /> Xoá bài</button>
                </div>
              </article>
            ))}
          </div>

          {showExerciseForm ? (
            <div className="add-exercise-form">
              <div className="form-head"><strong>Thêm bài tập</strong><button aria-label="Đóng" onClick={() => setShowExerciseForm(false)}><X size={18} /></button></div>
              <label>Tên bài tập<input autoFocus placeholder="Ví dụ: Dips" value={newExercise.name} onChange={(event) => setNewExercise({ ...newExercise, name: event.target.value })} /></label>
              <div className="form-grid">
                <label>Số hiệp<input type="number" min="1" value={newExercise.sets} onChange={(event) => setNewExercise({ ...newExercise, sets: Number(event.target.value) })} /></label>
                <label>Rep / hiệp<input type="number" min="0" value={newExercise.reps} onChange={(event) => setNewExercise({ ...newExercise, reps: Number(event.target.value) })} /></label>
              </div>
              <button className="primary-button" onClick={addExercise}><Plus size={17} /> Thêm vào buổi tập</button>
            </div>
          ) : (
            <button className="add-exercise-button" onClick={() => setShowExerciseForm(true)}><Plus size={18} /> Thêm bài tập</button>
          )}

          <button
            className="finish-button"
            disabled={!selected.exercises.length || !selected.exercises.every(exerciseDone)}
            onClick={finishWorkout}
          ><Check size={19} strokeWidth={3} /> {selected.completed ? "Buổi tập đã hoàn thành" : "Hoàn tất buổi tập"}</button>
        </section>
      )}

      {view === "workout" && timerRunning && (
        <aside className="rest-timer" aria-live="polite">
          <div className="timer-icon"><TimerReset size={21} /></div>
          <div><span>THỜI GIAN NGHỈ</span><strong>{timerText}</strong></div>
          <button onClick={() => setRestMs(0)} aria-label="Đếm lại"><RotateCcw size={17} /></button>
          <button className="stop-timer" onClick={() => setTimerRunning(false)} aria-label="Huỷ đồng hồ"><Square size={15} fill="currentColor" /></button>
        </aside>
      )}

      {showDayMenu && (
        <div className="day-menu-backdrop" role="presentation" onClick={() => setShowDayMenu(false)}>
          <section className="day-menu" role="dialog" aria-modal="true" aria-labelledby="day-menu-title" onClick={(event) => event.stopPropagation()}>
            <div className="day-menu-handle" />
            <div className="day-menu-head">
              <div><p>THÊM HOẠT ĐỘNG</p><h2 id="day-menu-title">Hôm nay bạn chọn gì?</h2></div>
              <button aria-label="Đóng" onClick={() => setShowDayMenu(false)}><X size={19} /></button>
            </div>
            <button className="day-choice workout-choice" onClick={createWorkout}>
              <span><Dumbbell size={23} /></span>
              <div><strong>Tập luyện</strong><small>Tự lấy buổi gần nhất và tăng mỗi set +1 rep</small></div>
              <ArrowUp size={18} />
            </button>
            <button className="day-choice rest-choice" onClick={createRestDay}>
              <span><BedDouble size={23} /></span>
              <div><strong>Nghỉ phục hồi</strong><small>Giữ chuỗi kỷ luật, cho cơ thể thời gian mạnh lên</small></div>
              <HeartPulse size={18} />
            </button>
          </section>
        </div>
      )}

      {view !== "workout" && (
        <nav className="bottom-nav" aria-label="Điều hướng chính">
          <button className={`nav-item ${view === "dashboard" ? "active" : ""}`} onClick={() => setView("dashboard")}><Home size={21} />Tổng quan</button>
          <button className="add-button" aria-label="Thêm hoạt động mới" onClick={() => setShowDayMenu(true)}><Plus size={26} /></button>
          <button className={`nav-item ${view === "history" ? "active" : ""}`} onClick={() => setView("history")}><History size={21} />Lịch sử</button>
        </nav>
      )}
    </main>
  );
}

function TodayWorkout({ session, onOpen }: { session: Session; onOpen: () => void }) {
  const progress = sessionProgress(session);
  return (
    <section className="today-card">
      <div className="section-heading">
        <div><p>BUỔI TẬP HÔM NAY</p><h2>{session.title}</h2></div>
        <span className="exercise-count">{session.exercises.length} bài tập</span>
      </div>
      {session.exercises.slice(0, 2).map((exercise, index) => (
        <div className={`workout-preview ${exerciseDone(exercise) ? "is-done" : ""}`} key={exercise.id}>
          <div className="exercise-number">{String(index + 1).padStart(2, "0")}</div>
          <div><h3>{exercise.name}</h3><p>{exercise.sets.length} hiệp · {exercise.sets[0]?.reps ?? 0} reps</p></div>
          <span className="progress-ring">{exercise.sets.filter((set) => set.done).length}/{exercise.sets.length}</span>
        </div>
      ))}
      <button className="primary-button" onClick={onOpen}>{session.completed ? <Pencil size={16} /> : <Play size={16} fill="currentColor" />} {session.completed ? "Xem & chỉnh sửa" : progress.done ? "Tiếp tục buổi tập" : "Bắt đầu buổi tập"}</button>
    </section>
  );
}

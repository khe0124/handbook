import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { advanceTimer, exercises, stages, steps } from "./routine.mjs";
import "./workout.css";

type Timer = { index: number; deadline: number | null; remaining: number };
type WorkoutLog = { checks: Record<string, boolean>; note: string };

const initialTimer: Timer = { index: 0, deadline: null, remaining: steps[0].minutes * 60_000 };

function localDate() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((value) => String(value).padStart(2, "0")).join("-");
}

function readLog(date: string): WorkoutLog {
  try {
    const stored = JSON.parse(localStorage.getItem(`workout:${date}`) ?? "null");
    if (stored && typeof stored.note === "string" && stored.checks && typeof stored.checks === "object") {
      return stored;
    }
  } catch {
    // A new log is usable when storage is unavailable.
  }
  return { checks: {}, note: "" };
}

function WorkoutTimer() {
  const [timer, setTimer] = useState(initialTimer);
  const [now, setNow] = useState(Date.now);
  const running = timer.deadline !== null;
  const step = steps[timer.index];

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const timestamp = Date.now();
      setNow(timestamp);
      setTimer((current) => (
        current.deadline !== null && timestamp >= current.deadline ? advanceTimer(current, timestamp) : current
      ));
    };
    const interval = window.setInterval(tick, 200);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running]);

  function toggleTimer() {
    const timestamp = Date.now();
    setNow(timestamp);
    setTimer((current) => {
      const synced = advanceTimer(current, timestamp);
      if (!steps[synced.index]) return synced;
      return synced.deadline === null
        ? { ...synced, deadline: timestamp + synced.remaining }
        : { ...synced, remaining: synced.deadline - timestamp, deadline: null };
    });
  }

  function nextStep() {
    const timestamp = Date.now();
    setNow(timestamp);
    setTimer((current) => {
      const index = Math.min(current.index + 1, steps.length);
      const next = steps[index];
      const remaining = next ? next.minutes * 60_000 : 0;
      return { index, remaining, deadline: next && current.deadline !== null ? timestamp + remaining : null };
    });
  }

  const seconds = Math.ceil(Math.max(0, timer.deadline === null ? timer.remaining : timer.deadline - now) / 1000);
  const time = [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");

  return (
    <section className="workout-card workout-timer" aria-labelledby="workout-timer-title">
      <h2 id="workout-timer-title">운동 타이머</h2>
      <div role="timer" className="workout-time">{time}</div>
      <div aria-live="polite">
        <strong>{step?.title ?? "60분 운동 완료"}</strong>
        {step && <p>{step.cue}</p>}
      </div>
      <div className="workout-controls">
        <button type="button" onClick={toggleTimer} disabled={!step}>{running ? "일시정지" : "시작"}</button>
        <button type="button" onClick={nextStep} disabled={!step}>다음 구간</button>
        <button type="button" onClick={() => setTimer(initialTimer)}>타이머 초기화</button>
      </div>
      <ol className="workout-stages" aria-label="운동 순서">
        {stages.map((stage, index) => (
          <li key={stage.title} aria-current={step?.stageIndex === index ? "step" : undefined}>
            <span>{stage.title}</span><span>{stage.intervals.reduce((sum, part) => sum + part.minutes, 0)}분</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const aerobicChecks = steps.filter(({ stageIndex }) => stageIndex < 2).map((step, index) => ({
  id: `run-${index}`, title: step.title, cue: `${step.minutes}분 · ${step.cue}`,
}));
const circuitChecks = exercises.flatMap((_, index) => [1, 2, 3].map((set) => `strength-${index}-${set}`));
const finishChecks = [
  { id: "incline", title: "경사 걷기", cue: "10분 · 타이머의 경사·속도 안내에 맞춰 진행" },
  { id: "cooldown", title: "마무리 스트레칭", cue: "5분" },
];
const checkIds = [...aerobicChecks.map(({ id }) => id), ...circuitChecks, ...finishChecks.map(({ id }) => id)];

function DailyChecklist({ date }: { date: string }) {
  const [log, setLog] = useState(() => readLog(date));
  const [saveFailed, setSaveFailed] = useState(false);
  const { checks, note } = log;
  const completed = checkIds.filter((id) => checks[id] === true).length;

  useEffect(() => {
    try {
      localStorage.setItem(`workout:${date}`, JSON.stringify(log));
    } catch {
      setSaveFailed(true);
    }
  }, [date, log]);

  const toggle = (id: string) => setLog((current) => ({
    ...current, checks: { ...current.checks, [id]: !current.checks[id] },
  }));

  const checkRows = (rows: typeof aerobicChecks) => rows.map(({ id, title, cue }) => (
    <label className="workout-check" key={id}>
      <span><strong>{title}</strong><small>{cue}</small></span>
      <input type="checkbox" checked={checks[id] === true} onChange={() => toggle(id)} />
    </label>
  ));

  return (
    <section className="workout-card" aria-labelledby="workout-checklist-title">
      <h2 id="workout-checklist-title">오늘의 체크리스트</h2>
      <div className="workout-progress"><time dateTime={date}>{date}</time><span role="status">{completed} / {checkIds.length} 완료 · {Math.round(completed / checkIds.length * 100)}%</span></div>
      <progress aria-label="운동 완료율" value={completed} max={checkIds.length} />
      <h3>러닝머신 · 25분</h3>
      {checkRows(aerobicChecks)}
      <h3>전신 근력 서킷 · 20분</h3>
      <p className="workout-muted">운동 사이 10~20초, 라운드 사이 30~60초 휴식. 처음에는 2라운드부터 시작해도 됩니다.</p>
      {exercises.map(([title, cue], index) => (
        <div className="workout-check" key={title}>
          <span><strong>{title}</strong><small>{cue}</small></span>
          <div className="workout-sets">
            {[1, 2, 3].map((set) => {
              const id = `strength-${index}-${set}`;
              return <label key={id}>{set}세트<input type="checkbox" aria-label={`${title} ${set}세트`} checked={checks[id] === true} onChange={() => toggle(id)} /></label>;
            })}
          </div>
        </div>
      ))}
      <h3>마무리 · 15분</h3>
      {checkRows(finishChecks)}
      <label className="workout-note">운동 메모
        <textarea value={note} onChange={(event) => setLog((current) => ({ ...current, note: event.target.value }))} placeholder="덤벨 무게, 컨디션 등" rows={3} />
      </label>
      {saveFailed && <p role="status">이 브라우저에 운동 기록을 저장할 수 없습니다.</p>}
    </section>
  );
}

export default function WorkoutPage() {
  const [date, setDate] = useState(localDate);

  useEffect(() => {
    const updateDate = () => setDate(localDate());
    const interval = window.setInterval(updateDate, 1000);
    document.addEventListener("visibilitychange", updateDate);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", updateDate);
    };
  }, []);

  return (
    <div className="workout-page">
      <main className="workout-main">
        <a className="workout-back" href="/" data-workspace-link><ArrowLeft size={16} aria-hidden /> 공간 선택</a>
        <header className="workout-heading">
          <h1 tabIndex={-1} data-route-heading>오늘의 60분 운동</h1>
          <p>인터벌 러닝 · 전신 근력 · 경사 걷기</p>
        </header>
        <div className="workout-layout">
          <WorkoutTimer />
          <DailyChecklist key={date} date={date} />
        </div>
      </main>
    </div>
  );
}

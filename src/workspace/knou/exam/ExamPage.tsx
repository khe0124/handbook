import { useEffect, useState } from "react";
import { pastPapers } from "./pastPapers";
import { pastPaperPractice } from "./pastPaperPractice";
import {
  EXAM_STORAGE_KEY, attemptScore, currentAttempt, parseRecords, restartRound,
  roundSignature, saveAnswer, updateAttempt, refreshRecordExplanations, submitMock, expireMocks,
  type ExamQuestion, type ExamRecords, type RoundInfo, type CustomRound,
} from "./examRecords";
import { ExamResultExport } from "./ExamResultExport";
import questionBank from "./questionBank.json";
import { curricula, curriculumUnits, sampleMock, sampleReview } from "./curriculum";
import { ExamRound } from "./ExamRound";
import { CurriculumPanel } from "./CurriculumPanel";
import "./exam.css";

const totalQuestions = questionBank.reduce(
  (total, subject) => total + subject.rounds.flat().length + (pastPaperPractice[subject.name]?.questions.length ?? 0) + curricula[subject.name].units.flatMap(unit => unit.questions).length,
  0,
);

function makeRound(subject: string, key: string, label: string, questions: ExamQuestion[]) {
  const info: RoundInfo = { key: `${subject}:${key}`, subject, label, total: questions.length, signature: roundSignature(questions) };
  return { info, questions };
}

const examSubjects = questionBank.map((subject) => {
  const practice = pastPaperPractice[subject.name];
  const rounds = subject.rounds.map((questions, index) => makeRound(
    subject.name, `round-${index + 1}`, subject.roundLabels?.[index] ?? `${index + 1}회`, questions,
  ));
  if (practice) rounds.push(makeRound(subject.name, "past", "기출 변형", practice.questions));
  const bank = [...subject.rounds.flat(), ...(practice?.questions ?? []), ...curricula[subject.name].units.flatMap(unit => unit.questions)];
  const units = curriculumUnits(subject.name, bank).map(unit => makeRound(subject.name, `unit-${unit.number}`, `${unit.number}단원 · ${unit.title}`, unit.pool));
  rounds.push(makeRound(subject.name, "supplement", "범위 보강", curricula[subject.name].units.flatMap(unit => unit.questions)));
  return { ...subject, examRounds: rounds, unitRounds: units, bank, practice };
});

function customRound(subject: typeof examSubjects[number], stored: CustomRound) {
  const lookup = new Map(subject.bank.map(q => [q.id, q]));
  const questions = stored.questionIds.flatMap(id => {
    const q = lookup.get(id);
    return q ? [q] : [];
  });
  if (questions.length !== stored.questionIds.length || (stored.mode === "mock" && questions.length !== 25)) return undefined;
  const round = makeRound(subject.name, stored.key, stored.mode === "mock" ? "실전 랜덤 모의고사" : "취약 단원 복습", questions);
  round.info.mode = stored.mode;
  return round;
}

function allRounds(subject: typeof examSubjects[number], records: ExamRecords) {
  return [...subject.examRounds, ...subject.unitRounds, ...(records.customRounds ?? [])
    .filter(r => r.subject === subject.name)
    .flatMap(r => {
      const round = customRound(subject, r);
      // A changed question bank invalidates a custom form, but preserves its historical answers.
      return round && currentAttempt(records, round.info) ? [round] : [];
    })];
}

function loadRecords(): ExamRecords {
  try {
    const records = parseRecords(localStorage.getItem(EXAM_STORAGE_KEY));
    return refreshRecordExplanations(records, examSubjects.flatMap((subject) => allRounds(subject, records)));
  } catch {
    return parseRecords(null);
  }
}

export default function ExamPage() {
  const [records, setRecords] = useState(loadRecords);
  const [saveFailed, setSaveFailed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const subject = examSubjects.find((item) => allRounds(item, records).some(({ info }) => info.key === records.selectedRound)) ?? examSubjects[0];
  const availableRounds = allRounds(subject, records);
  const round = availableRounds.find(({ info }) => info.key === records.selectedRound) ?? subject.examRounds[0];
  const attempt = currentAttempt(records, round.info);
  const papers = pastPapers[subject.name];
  const practice = subject.practice;
  const isPractice = round.info.label === "기출 변형";

  useEffect(() => {
    try {
      localStorage.setItem(EXAM_STORAGE_KEY, JSON.stringify(records));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [records]);

  const activeMock = round.info.mode === "mock" && !attempt?.submittedAt;
  const pendingMock = records.attempts.some(a => a.mode === "mock" && !a.submittedAt);
  useEffect(() => {
    if (!pendingMock) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [pendingMock]);
  useEffect(() => {
    // Expire background mock sessions too; refreshing or switching subjects cannot pause the timer.
    if (records.attempts.some(a => a.mode === "mock" && !a.submittedAt && a.deadline !== undefined && now >= a.deadline)) {
      setRecords(previous => expireMocks(previous, now));
    }
  }, [now, records.attempts]);

  const startCustom = (mode: "mock" | "review") => {
    const pending = availableRounds.find(r => r.info.mode === "mock" && !currentAttempt(records, r.info)?.submittedAt);
    if (mode === "mock" && pending) {
      setRecords(previous => ({ ...previous, selectedRound: pending.info.key }));
      return;
    }
    const questions = mode === "mock" ? sampleMock(subject.name, subject.bank) : sampleReview(subject.name, subject.bank, records.attempts);
    if (!questions.length) return;
    const stored: CustomRound = { key: `${mode}-${crypto.randomUUID()}`, subject: subject.name, mode, questionIds: questions.map(q => q.id) };
    const created = customRound(subject, stored);
    if (!created) return;
    setNow(Date.now());
    setRecords(previous => ({
      ...restartRound(previous, created.info),
      // Keep the newest active form of each kind. Historical answer snapshots stay in attempts.
      customRounds: [...(previous.customRounds ?? []).filter(r => r.subject !== subject.name || r.mode !== mode), stored],
      selectedRound: created.info.key,
    }));
  };

  const selectRound = (key: string) => setRecords((previous) => (
    previous.selectedRound === key ? previous : { ...previous, selectedRound: key }
  ));

  return (
    <div className="knou-exam">
      <p>연습 문제은행 {questionBank.length}과목 · 총 {totalQuestions}문항. 연습에서는 답을 고르면 해설을, 실전 모의고사에서는 제출 후 해설을 확인할 수 있습니다.</p>
      <div className="knou-exam-filters">
        <fieldset>
          <legend>과목</legend>
          <div className="knou-exam-filter-options">
            {examSubjects.map(({ name, examRounds }) => (
              <button
                key={name}
                type="button"
                aria-pressed={subject.name === name}
                onClick={() => {
                  if (subject.name === name) return;
                  selectRound(examRounds[0].info.key);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{subject.roundLabels ? "강의" : "회차"}</legend>
          <div className={`knou-exam-filter-options${subject.roundLabels ? " knou-exam-lecture-options" : ""}`}>
            {[...subject.examRounds, ...availableRounds.filter(r => r.info.mode || (r.info.key === round.info.key && r.info.key.includes(":unit-")))].map(({ info }) => {
              const progress = attemptScore(currentAttempt(records, info));
              return (
                <button key={info.key} type="button" aria-pressed={round.info.key === info.key} onClick={() => selectRound(info.key)}>
                  <span>{info.label}</span>
                  <small>{progress.answered > 0 ? `${progress.answered}/${info.total} 풀이` : `${info.total}문항`}</small>
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      {(!activeMock) && <CurriculumPanel subject={subject.name} bank={subject.bank} attempts={records.attempts}
        onUnit={number => selectRound(`${subject.name}:unit-${number}`)}
        onMock={() => startCustom("mock")} onReview={() => startCustom("review")} />}
      {activeMock && <p className="knou-exam-curriculum-meta">실전 모의고사 진행 중 · 다른 회차로 이동해도 시간은 계속 흐릅니다.{saveFailed && " · 저장 실패: 새로고침하지 마세요."}</p>}
      {!activeMock && round.questions.every((question) => question.difficulty) && (
        <p className="knou-exam-difficulty-summary">
          난이도 추정 · {["하", "중", "상"].map((level) => `${level} ${round.questions.filter((question) => question.difficulty === level).length}문항`).join(" · ")}
          <small>하: 개념 확인 / 중: 적용·단일 계산 / 상: 복합 계산·실행 추적</small>
        </p>
      )}
      {!activeMock && <ExamResultExport key={`export:${round.info.key}`} attempts={records.attempts.filter(a => a.mode !== "mock" || a.submittedAt)} current={activeMock ? undefined : attempt} roundLabel={round.info.label} saveFailed={saveFailed} />}
      {!activeMock && <details className="knou-exam-papers" key={subject.name}>
        <summary>{subject.name} 과년도 기출 자료</summary>
        {practice && <p>{practice.summary}</p>}
        {papers ? (
          <ul>
            {papers.map(([label, href]) => (
              <li key={href}><a href={href} target="_blank" rel="noreferrer">{label}</a></li>
            ))}
          </ul>
        ) : (
          <p>공개 검색에서 연도와 학기가 확인되는 기말 기출 문제지를 찾지 못했습니다.</p>
        )}
        <p><a href="https://ucampus.knou.ac.kr/" target="_blank" rel="noreferrer">U-KNOU 캠퍼스</a> → 해당 과목 → 강의 자료실</p>
      </details>}
      <ExamRound
        key={`questions:${round.info.key}`}
        questions={round.questions}
        attempt={attempt}
        onMove={(position) => setRecords((previous) => updateAttempt(previous, round.info, (active) => ({ ...active, position })))}
        onAnswer={(question, index) => setRecords((previous) => saveAnswer(previous, round.info, question, index))}
        now={now}
        fallbackSource={subject.source ?? "제공된 과목별 문제은행 PDF 기반 예상문제"}
        onSubmit={() => setRecords(previous => submitMock(previous, round.info))}
        onRestart={() => round.info.mode === "mock" ? startCustom("mock") : setRecords((previous) => restartRound(previous, round.info))}
      />
      <p className="knou-exam-source">
        {round.info.mode || round.info.key.includes(":unit-") || round.info.key.endsWith(":supplement") ? (
          <>공식 범위에 맞춘 연습문제 · 과거 기출 변형과 새 교과 범위 기반 예상문제를 구분해 출처 표시</>
        ) : isPractice && practice ? (
          <>기출 출제 유형을 바탕으로 새로 작성한 문제. {practice.summary}</>
        ) : `출처 · ${subject.source ?? "2026학년도 2학기 대비 과목별 문제은행 PDF"}`}
      </p>
    </div>
  );
}

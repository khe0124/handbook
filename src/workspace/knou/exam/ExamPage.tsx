import { useEffect, useRef, useState } from "react";
import { pastPapers } from "./pastPapers";
import { pastPaperPractice } from "./pastPaperPractice";
import {
  EXAM_STORAGE_KEY, attemptScore, currentAttempt, parseRecords, restartRound,
  roundSignature, saveAnswer, updateAttempt, refreshRecordExplanations,
  type ExamAttempt, type ExamQuestion, type ExamRecords, type RoundInfo,
} from "./examRecords";
import { ExamResultExport } from "./ExamResultExport";
import questionBank from "./questionBank.json";
import "./exam.css";

const choiceLabels = ["①", "②", "③", "④"];
const totalQuestions = questionBank.reduce(
  (total, subject) => total + subject.rounds.flat().length + (pastPaperPractice[subject.name]?.questions.length ?? 0),
  0,
);

type ExamRoundProps = {
  questions: ExamQuestion[];
  attempt: ExamAttempt | undefined;
  onMove: (position: number) => void;
  onAnswer: (question: ExamQuestion, index: number) => void;
  onRestart: () => void;
};

function ExamRound({ questions, attempt, onMove, onAnswer, onRestart }: ExamRoundProps) {
  const position = Math.min(attempt?.position ?? 0, questions.length - 1);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[position];
  const answer = attempt?.answers[question.id]?.selectedIndex;
  const answered = answer !== undefined;
  const correct = answer === question.answerIndex;
  const explanationIndices = answered && !correct ? [answer, question.answerIndex] : [question.answerIndex];
  const { answered: answeredCount, correct: correctCount, wrong: wrongCount } = attemptScore(attempt);

  const move = (nextPosition: number) => {
    onMove(nextPosition);
    heading.current?.focus();
  };

  return (
    <section className="knou-exam-card" aria-labelledby="knou-exam-question">
      <div className="knou-exam-progress">
        <div className="knou-exam-question-progress">
          <span>문제 {position + 1} / {questions.length}</span>
          {question.difficulty && <span className="knou-exam-difficulty" data-level={question.difficulty}>난이도 {question.difficulty}</span>}
        </div>
        <span role="status">응답 {answeredCount} / {questions.length} · 정답 {correctCount} · 오답 {wrongCount}</span>
      </div>
      <h2 id="knou-exam-question" ref={heading} tabIndex={-1}>{question.question}</h2>
      <ul className="knou-exam-choices">
        {question.choices.map((choice, index) => (
          <li key={index}>
            <button
              type="button"
              disabled={answered}
              data-result={answered && index === question.answerIndex ? "correct" : answered && index === answer ? "wrong" : undefined}
              onClick={() => onAnswer(question, index)}
            >
              <span>{choiceLabels[index]}</span>
              <span>{choice}</span>
            </button>
          </li>
        ))}
      </ul>
      <div role="status">
        {answered && (
          <div className="knou-exam-feedback">
            <strong>{correct ? "정답입니다." : "오답입니다."} {choiceLabels[question.answerIndex]} {question.choices[question.answerIndex]}</strong>
            <ol className="knou-exam-choice-explanations" aria-label="보기별 해설">
              {explanationIndices.map((index) => (
                <li key={index} data-result={index === question.answerIndex ? "correct" : "wrong"} data-selected={index === answer || undefined}>
                  <div className="knou-exam-explanation-title">
                    <strong>{choiceLabels[index]} {question.choices[index]}</strong>
                    <span className="knou-exam-explanation-verdict">{index === question.answerIndex ? "정답 해설" : "오답 해설"}{index === answer ? " · 내 선택" : ""}</span>
                  </div>
                  <p>{question.choiceExplanations[index]}</p>
                </li>
              ))}
            </ol>
            {question.reference && (
              <p className="knou-exam-source">
                <a href={question.reference.href} target="_blank" rel="noreferrer">{question.reference.label}</a>
              </p>
            )}
          </div>
        )}
      </div>
      <div className="knou-exam-actions">
        <button type="button" disabled={position === 0} onClick={() => move(position - 1)}>이전 문제</button>
        {answeredCount === questions.length && (
          <button type="button" onClick={() => { onRestart(); heading.current?.focus(); }}>다시 풀기</button>
        )}
        <button type="button" disabled={position === questions.length - 1} onClick={() => move(position + 1)}>다음 문제</button>
      </div>
    </section>
  );
}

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
  return { ...subject, examRounds: rounds, practice };
});

function loadRecords(): ExamRecords {
  try {
    const records = parseRecords(localStorage.getItem(EXAM_STORAGE_KEY));
    return refreshRecordExplanations(records, examSubjects.flatMap((subject) => subject.examRounds));
  } catch {
    return parseRecords(null);
  }
}

export default function ExamPage() {
  const [records, setRecords] = useState(loadRecords);
  const [saveFailed, setSaveFailed] = useState(false);
  const subject = examSubjects.find((item) => item.examRounds.some(({ info }) => info.key === records.selectedRound)) ?? examSubjects[0];
  const round = subject.examRounds.find(({ info }) => info.key === records.selectedRound) ?? subject.examRounds[0];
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

  const selectRound = (key: string) => setRecords((previous) => (
    previous.selectedRound === key ? previous : { ...previous, selectedRound: key }
  ));

  return (
    <div className="knou-exam">
      <p>연습 문제은행 {questionBank.length}과목 · 총 {totalQuestions}문항. 보기를 고르면 선택한 답의 해설을 확인할 수 있습니다.</p>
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
            {subject.examRounds.map(({ info }) => {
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
      {round.questions.every((question) => question.difficulty) && (
        <p className="knou-exam-difficulty-summary">
          난이도 추정 · {["하", "중", "상"].map((level) => `${level} ${round.questions.filter((question) => question.difficulty === level).length}문항`).join(" · ")}
          <small>하: 개념 확인 / 중: 적용·단일 계산 / 상: 복합 계산·실행 추적</small>
        </p>
      )}
      <ExamResultExport key={round.info.key} attempts={records.attempts} current={attempt} roundLabel={round.info.label} saveFailed={saveFailed} />
      <details className="knou-exam-papers" key={subject.name}>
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
      </details>
      <ExamRound
        key={round.info.key}
        questions={round.questions}
        attempt={attempt}
        onMove={(position) => setRecords((previous) => updateAttempt(previous, round.info, (active) => ({ ...active, position })))}
        onAnswer={(question, index) => setRecords((previous) => saveAnswer(previous, round.info, question, index))}
        onRestart={() => setRecords((previous) => restartRound(previous, round.info))}
      />
      <p className="knou-exam-source">
        {isPractice && practice ? (
          <>기출 출제 유형을 바탕으로 새로 작성한 문제. {practice.summary}</>
        ) : `출처 · ${subject.source ?? "2026학년도 2학기 대비 과목별 문제은행 PDF"}`}
      </p>
    </div>
  );
}

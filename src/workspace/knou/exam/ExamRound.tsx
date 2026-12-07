import { useRef } from "react";
import { attemptScore, type ExamAttempt, type ExamQuestion } from "./examRecords";

const choiceLabels = ["①", "②", "③", "④"];

type ExamRoundProps = {
  questions: ExamQuestion[];
  attempt: ExamAttempt | undefined;
  onMove: (position: number) => void;
  onAnswer: (question: ExamQuestion, index: number) => void;
  onRestart: () => void;
  onSubmit: () => void;
  now: number;
  fallbackSource: string;
};

export function ExamRound({ questions, attempt, onMove, onAnswer, onRestart, onSubmit, now, fallbackSource }: ExamRoundProps) {
  const position = Math.min(attempt?.position ?? 0, questions.length - 1);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[position];
  const answer = attempt?.answers[question.id]?.selectedIndex;
  const answered = answer !== undefined;
  const correct = answer === question.answerIndex;
  const mock = attempt?.mode === "mock";
  const submitted = !!attempt?.submittedAt;
  const hidden = mock && !submitted;
  const seconds = Math.max(0, Math.ceil(((attempt?.deadline ?? now) - now) / 1000));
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
          {!hidden && question.difficulty && <span className="knou-exam-difficulty" data-level={question.difficulty}>난이도 {question.difficulty}</span>}
        </div>
        <span role="status">응답 {answeredCount} / {questions.length}{!hidden && ` · 정답 ${correctCount} · 오답 ${wrongCount}`}</span>
      </div>
      {hidden && <div className="knou-exam-mock-status"><strong>남은 시간 {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong><span>제출 전까지 답 변경 가능 · 정답과 해설은 제출 후 표시</span></div>}
      {mock && submitted && <p className="knou-exam-mock-status"><strong>시험 결과 {correctCount * 2}/50점</strong> · 미응답 {questions.length - answeredCount}문항</p>}
      {mock && <div className="knou-exam-question-nav" aria-label="문항 이동">{questions.map((q, index) => (
        <button type="button" key={q.id} aria-current={index === position ? "step" : undefined}
          aria-label={`${index + 1}번 ${attempt?.answers[q.id] ? "응답 완료" : "미응답"}`}
          data-answered={!!attempt?.answers[q.id]} onClick={() => move(index)}>{index + 1}</button>
      ))}</div>}
      <h2 id="knou-exam-question" ref={heading} tabIndex={-1}>{question.question}</h2>
      <ul className="knou-exam-choices">
        {question.choices.map((choice, index) => (
          <li key={index}>
            <button
              type="button"
              disabled={mock ? submitted || seconds === 0 : answered}
              aria-pressed={hidden ? index === answer : undefined}
              data-result={!hidden && (answered || submitted) && index === question.answerIndex ? "correct" : !hidden && answered && index === answer ? "wrong" : undefined}
              onClick={() => onAnswer(question, index)}
            >
              <span>{choiceLabels[index]}</span>
              <span>{choice}</span>
            </button>
          </li>
        ))}
      </ul>
      <div role="status">
        {!hidden && (answered || submitted) && (
          <div className="knou-exam-feedback">
            <strong>{!answered ? "미응답입니다." : correct ? "정답입니다." : "오답입니다."} {choiceLabels[question.answerIndex]} {question.choices[question.answerIndex]}</strong>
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
            {question.reference ? (
              <p className="knou-exam-source">
                <a href={question.reference.href} target="_blank" rel="noreferrer">{question.reference.label}</a>
              </p>
            ) : <p className="knou-exam-source">출처 · {fallbackSource}</p>}
          </div>
        )}
      </div>
      <div className="knou-exam-actions">
        <button type="button" disabled={position === 0} onClick={() => move(position - 1)}>이전 문제</button>
        {(!mock && answeredCount === questions.length || mock && submitted) && (
          <button type="button" onClick={() => { onRestart(); heading.current?.focus(); }}>다시 풀기</button>
        )}
        {hidden && <button type="button" onClick={onSubmit}>시험 제출{answeredCount < questions.length ? ` (미응답 ${questions.length - answeredCount})` : ""}</button>}
        <button type="button" disabled={position === questions.length - 1} onClick={() => move(position + 1)}>다음 문제</button>
      </div>
    </section>
  );
}


import { useRef, useState } from "react";
import { pastPapers } from "./pastPapers";
import { pastPaperPractice } from "./pastPaperPractice";
import questionBank from "./questionBank.json";
import "./exam.css";

type Question = (typeof questionBank)[number]["rounds"][number][number];

const choiceLabels = ["①", "②", "③", "④"];
const totalQuestions = questionBank.reduce(
  (total, subject) => total + subject.rounds.flat().length,
  0,
);

function ExamRound({ questions }: { questions: Question[] }) {
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[position];
  const answer = answers[question.id];
  const answered = answer !== undefined;
  const correct = answer === question.answerIndex;
  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter(({ id, answerIndex }) => answers[id] === answerIndex).length;

  const move = (nextPosition: number) => {
    setPosition(nextPosition);
    heading.current?.focus();
  };

  return (
    <section className="knou-exam-card" aria-labelledby="knou-exam-question">
      <div className="knou-exam-progress">
        <span>문제 {position + 1} / {questions.length}</span>
        <span role="status">응답 {answeredCount} / {questions.length} · 정답 {correctCount}</span>
      </div>
      <h2 id="knou-exam-question" ref={heading} tabIndex={-1}>{question.question}</h2>
      <ul className="knou-exam-choices">
        {question.choices.map((choice, index) => (
          <li key={index}>
            <button
              type="button"
              disabled={answered}
              data-result={answered && index === question.answerIndex ? "correct" : answered && index === answer ? "wrong" : undefined}
              onClick={() => setAnswers((previous) => (
                question.id in previous ? previous : { ...previous, [question.id]: index }
              ))}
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
            <p>{question.explanation}</p>
          </div>
        )}
      </div>
      <div className="knou-exam-actions">
        <button type="button" disabled={position === 0} onClick={() => move(position - 1)}>이전 문제</button>
        {answeredCount === questions.length && (
          <button type="button" onClick={() => { setAnswers({}); move(0); }}>다시 풀기</button>
        )}
        <button type="button" disabled={position === questions.length - 1} onClick={() => move(position + 1)}>다음 문제</button>
      </div>
    </section>
  );
}

export default function ExamPage() {
  const [subjectIndex, setSubjectIndex] = useState(0);
  const [roundIndex, setRoundIndex] = useState(0);
  const subject = questionBank[subjectIndex];
  const papers = pastPapers[subject.name];
  const practice = pastPaperPractice[subject.name];
  const isPractice = roundIndex === subject.rounds.length;
  const questions = isPractice && practice ? practice.questions : subject.rounds[roundIndex];

  return (
    <div className="knou-exam">
      <p>연습 문제은행 {questionBank.length}과목 · 총 {totalQuestions}문항. 보기를 고르면 바로 정답과 관련 개념을 확인할 수 있습니다.</p>
      <div className="knou-exam-filters">
        <label>
          과목
          <select
            value={subjectIndex}
            onChange={(event) => {
              setSubjectIndex(Number(event.target.value));
              setRoundIndex(0);
            }}
          >
            {questionBank.map(({ name }, index) => (
              <option key={name} value={index}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          회차
          <select value={roundIndex} onChange={(event) => setRoundIndex(Number(event.target.value))}>
            {subject.rounds.map((round, index) => (
              <option key={index} value={index}>{index + 1}회 · {round.length}문항</option>
            ))}
            {practice && <option value={subject.rounds.length}>기출 변형 · {practice.questions.length}문항</option>}
          </select>
        </label>
      </div>
      <details className="knou-exam-papers" key={subject.name}>
        <summary>{subject.name} 과년도 기출 자료</summary>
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
      <ExamRound key={`${subjectIndex}-${roundIndex}`} questions={questions} />
      <p className="knou-exam-source">
        {isPractice && practice ? (
          <>기출 개념을 바탕으로 새로 작성한 문제 · <a href={practice.source[1]} target="_blank" rel="noreferrer">{practice.source[0]}</a></>
        ) : "출처 · 2026학년도 2학기 대비 과목별 문제은행 PDF"}
      </p>
    </div>
  );
}

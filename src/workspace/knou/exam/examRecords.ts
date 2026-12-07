export type ExamQuestion = {
  id: string;
  question: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  choiceExplanations: string[];
  difficulty?: string;
  reference?: { label: string; href: string };
};

export type RoundInfo = {
  key: string;
  subject: string;
  label: string;
  total: number;
  signature: string;
  mode?: "mock" | "review";
};

type AnswerRecord = Omit<ExamQuestion, "choiceExplanations"> & {
  choiceExplanations?: string[];
  selectedIndex: number;
  answeredAt: string;
};

export type ExamAttempt = RoundInfo & {
  startedAt: string;
  updatedAt: string;
  position: number;
  answers: Record<string, AnswerRecord>;
  submittedAt?: string;
  deadline?: number;
};

export type CustomRound = { key: string; subject: string; mode: "mock" | "review"; questionIds: string[] };

export type ExamRecords = {
  version: 1;
  selectedRound: string;
  attempts: ExamAttempt[];
  customRounds?: CustomRound[];
};

export const EXAM_STORAGE_KEY = "knou:finals:records:v1";

export function roundSignature(questions: ExamQuestion[]) {
  const content = JSON.stringify(questions.map(({ id, question, choices, answerIndex }) => [id, question, choices, answerIndex]));
  let hash = 2166136261;
  for (let index = 0; index < content.length; index += 1) {
    hash = Math.imul(hash ^ content.charCodeAt(index), 16777619);
  }
  return (hash >>> 0).toString(16);
}

function isAnswer(value: unknown): value is AnswerRecord {
  if (!value || typeof value !== "object") return false;
  const answer = value as Partial<AnswerRecord>;
  return typeof answer.id === "string" && typeof answer.question === "string" &&
    Array.isArray(answer.choices) && answer.choices.length === 4 &&
    answer.choices.every((choice) => typeof choice === "string") &&
    Number.isInteger(answer.answerIndex) && answer.answerIndex! >= 0 && answer.answerIndex! < 4 &&
    Number.isInteger(answer.selectedIndex) && answer.selectedIndex! >= 0 && answer.selectedIndex! < 4 &&
    typeof answer.explanation === "string" && typeof answer.answeredAt === "string";
}

function isAttempt(value: unknown): value is ExamAttempt {
  if (!value || typeof value !== "object") return false;
  const attempt = value as Partial<ExamAttempt>;
  return typeof attempt.key === "string" && typeof attempt.subject === "string" &&
    typeof attempt.label === "string" && typeof attempt.signature === "string" &&
    typeof attempt.startedAt === "string" && typeof attempt.updatedAt === "string" &&
    (attempt.mode === undefined || attempt.mode === "review" ||
      (attempt.mode === "mock" && typeof attempt.deadline === "number" && Number.isFinite(attempt.deadline) &&
        (attempt.submittedAt === undefined || typeof attempt.submittedAt === "string"))) &&
    Number.isInteger(attempt.total) && attempt.total! > 0 &&
    Number.isInteger(attempt.position) && attempt.position! >= 0 && attempt.position! < attempt.total! &&
    !!attempt.answers && typeof attempt.answers === "object" && !Array.isArray(attempt.answers) &&
    Object.entries(attempt.answers).every(([id, answer]) => isAnswer(answer) && answer.id === id);
}

export function parseRecords(raw: string | null): ExamRecords {
  try {
    const stored = JSON.parse(raw ?? "null");
    if (stored?.version === 1 && Array.isArray(stored.attempts)) {
      return {
        version: 1,
        selectedRound: typeof stored.selectedRound === "string" ? stored.selectedRound : "",
        attempts: stored.attempts.filter(isAttempt),
        customRounds: Array.isArray(stored.customRounds) ? stored.customRounds.filter((round: unknown): round is CustomRound => {
          if (!round || typeof round !== "object") return false;
          const r = round as Partial<CustomRound>;
          return typeof r.key === "string" && typeof r.subject === "string" &&
            (r.mode === "mock" || r.mode === "review") && Array.isArray(r.questionIds) &&
            r.questionIds.length > 0 && r.questionIds.length <= 25 &&
            r.questionIds.every(id => typeof id === "string") &&
            new Set(r.questionIds).size === r.questionIds.length;
        }) : [],
      };
    }
  } catch {
    // A malformed local record must not prevent opening the quiz.
  }
  return { version: 1, selectedRound: "", attempts: [] };
}

export function currentAttempt(records: ExamRecords, round: RoundInfo) {
  return records.attempts.findLast((attempt) => attempt.key === round.key && attempt.signature === round.signature);
}

export function refreshRecordExplanations(records: ExamRecords, rounds: { info: RoundInfo; questions: ExamQuestion[] }[]): ExamRecords {
  return {
    ...records,
    attempts: records.attempts.map((attempt) => {
      const round = rounds.find(({ info }) => info.key === attempt.key && info.signature === attempt.signature);
      if (!round) return attempt;
      const questions = new Map(round.questions.map((question) => [question.id, question]));
      const answers = Object.fromEntries(Object.entries(attempt.answers).map(([id, answer]) => {
        const question = questions.get(id);
        return [id, question ? {
          ...answer,
          explanation: question.explanation,
          choiceExplanations: question.choiceExplanations,
          difficulty: question.difficulty,
        } : answer];
      }));
      return { ...attempt, answers };
    }),
  };
}

function newAttempt(round: RoundInfo, timestamp: string): ExamAttempt {
  return { ...round, startedAt: timestamp, updatedAt: timestamp, position: 0, answers: {}, ...(round.mode === "mock" ? { deadline: Date.parse(timestamp) + 25 * 60 * 1000 } : {}) };
}

export function updateAttempt(
  records: ExamRecords,
  round: RoundInfo,
  update: (attempt: ExamAttempt) => ExamAttempt,
  timestamp = new Date().toISOString(),
): ExamRecords {
  const active = currentAttempt(records, round);
  const updated = { ...update(active ?? newAttempt(round, timestamp)), updatedAt: timestamp };
  return {
    ...records,
    attempts: active
      ? records.attempts.map((attempt) => attempt === active ? updated : attempt)
      : [...records.attempts, updated],
  };
}

export function saveAnswer(
  records: ExamRecords,
  round: RoundInfo,
  question: ExamQuestion,
  selectedIndex: number,
  timestamp = new Date().toISOString(),
) {
  return updateAttempt(records, round, (attempt) => {
    if (round.mode === "mock") {
      if (attempt.submittedAt || (attempt.deadline !== undefined && Date.parse(timestamp) >= attempt.deadline)) return attempt;
    } else if (Object.hasOwn(attempt.answers, question.id)) return attempt;
    return {
      ...attempt,
      answers: {
        ...attempt.answers,
        [question.id]: { ...question, selectedIndex, answeredAt: timestamp },
      },
    };
  }, timestamp);
}

export function restartRound(records: ExamRecords, round: RoundInfo, timestamp = new Date().toISOString()): ExamRecords {
  return { ...records, attempts: [...records.attempts, newAttempt(round, timestamp)] };
}

export function submitMock(records: ExamRecords, round: RoundInfo, timestamp = new Date().toISOString()) {
  return updateAttempt(records, round, attempt => attempt.submittedAt ? attempt : { ...attempt, submittedAt: timestamp }, timestamp);
}

export function expireMocks(records: ExamRecords, now: number): ExamRecords {
  let changed = false;
  const attempts = records.attempts.map(attempt => {
    if (attempt.mode !== "mock" || attempt.submittedAt || attempt.deadline === undefined || now < attempt.deadline) return attempt;
    changed = true;
    const timestamp = new Date(attempt.deadline).toISOString();
    return { ...attempt, submittedAt: timestamp, updatedAt: timestamp };
  });
  return changed ? { ...records, attempts } : records;
}

export function attemptScore(attempt: ExamAttempt | undefined) {
  const answers = Object.values(attempt?.answers ?? {});
  const correct = answers.filter((answer) => answer.selectedIndex === answer.answerIndex).length;
  return { answered: answers.length, correct, wrong: answers.length - correct };
}

export function exportRecords(attempts: ExamAttempt[], wrongOnly: boolean, timestamp = new Date().toISOString()) {
  const entries = attempts.filter(attempt => attempt.mode !== "mock" || attempt.submittedAt).flatMap((attempt) => {
    const score = attemptScore(attempt);
    const answers = Object.values(attempt.answers)
      .filter((answer) => !wrongOnly || answer.selectedIndex !== answer.answerIndex)
      .map((answer) => ({
        questionId: answer.id,
        question: answer.question,
        choices: answer.choices,
        selectedAnswer: {
          number: answer.selectedIndex + 1,
          text: answer.choices[answer.selectedIndex],
          explanation: answer.choiceExplanations?.[answer.selectedIndex],
        },
        correctAnswer: {
          number: answer.answerIndex + 1,
          text: answer.choices[answer.answerIndex],
          explanation: answer.choiceExplanations?.[answer.answerIndex] ?? answer.explanation,
        },
        isCorrect: answer.selectedIndex === answer.answerIndex,
        explanation: answer.explanation,
        ...(answer.difficulty ? { difficulty: answer.difficulty } : {}),
        ...(answer.choiceExplanations ? { choiceExplanations: answer.choiceExplanations } : {}),
        answeredAt: answer.answeredAt,
        ...(answer.reference ? { reference: answer.reference } : {}),
      }));
    if (!answers.length && (wrongOnly || attempt.mode !== "mock" || !attempt.submittedAt)) return [];
    return [{
      subject: attempt.subject,
      round: attempt.label,
      startedAt: attempt.startedAt,
      updatedAt: attempt.updatedAt,
      totalQuestions: attempt.total,
      answeredCount: score.answered,
      correctCount: score.correct,
      wrongCount: score.wrong,
      completed: attempt.mode === "mock" ? !!attempt.submittedAt : score.answered === attempt.total,
      ...(attempt.mode === "mock" ? { submittedAt: attempt.submittedAt, scoreOutOf50: score.correct * 2 } : {}),
      answers,
    }];
  });
  return JSON.stringify({
    version: 1,
    type: wrongOnly ? "wrong-answers" : "exam-results",
    exportedAt: timestamp,
    attemptCount: entries.length,
    answerCount: entries.reduce((total, attempt) => total + attempt.answers.length, 0),
    attempts: entries,
  }, null, 2);
}

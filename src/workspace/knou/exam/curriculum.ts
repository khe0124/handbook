import curriculum from "./curriculumPractice.json";
import type { ExamAttempt, ExamQuestion } from "./examRecords";

type CurriculumUnit = {
  number: number;
  title: string;
  questions: ExamQuestion[];
  existingIds: string[];
};

type Curriculum = {
  source: string;
  scope: string;
  units: CurriculumUnit[];
  outsideIds: string[];
};

export const curricula: Record<string, Curriculum> = curriculum;
export const officialScopeUrl = "https://primecollege.knou.ac.kr/bbs/knou/51/283578/download.do";
export const officialExamUrl = "https://www.knou.ac.kr/bbs/knou/51/283216/download.do";

export function shuffle<T>(values: readonly T[], random = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function curriculumUnits(subject: string, bank: ExamQuestion[]) {
  const lookup = new Map(bank.map(q => [q.id, q]));
  return curricula[subject].units.map(unit => ({
    ...unit,
    pool: [...unit.questions, ...unit.existingIds.flatMap(id => {
      const question = lookup.get(id);
      return question ? [question] : [];
    })],
  }));
}

// Latest answer to each unchanged question, across practice and completed mock exams.
export function latestAnswers(subject: string, bank: ExamQuestion[], attempts: ExamAttempt[]) {
  const lookup = new Map(bank.map(q => [q.id, q]));
  const result = new Map<string, { correct: boolean; answeredAt: string }>();
  for (const attempt of attempts) {
    if (attempt.subject !== subject || (attempt.mode === "mock" && !attempt.submittedAt)) continue;
    for (const answer of Object.values(attempt.answers)) {
      const question = lookup.get(answer.id);
      if (!question || question.question !== answer.question || question.answerIndex !== answer.answerIndex ||
          JSON.stringify(question.choices) !== JSON.stringify(answer.choices)) continue;
      const prior = result.get(answer.id);
      if (!prior || prior.answeredAt <= answer.answeredAt) {
        result.set(answer.id, { correct: answer.selectedIndex === answer.answerIndex, answeredAt: answer.answeredAt });
      }
    }
  }
  return result;
}

// One question per in-scope unit first; C receives extra emphasis on chapters 4–6.
// Remaining places prioritize distinct supplement concepts, then mid/high difficulty.
export function sampleMock(subject: string, bank: ExamQuestion[], random = Math.random) {
  const units = curriculumUnits(subject, bank);
  const chosen = new Map<string, ExamQuestion>();
  const anchors = new Set<string>();
  const targets = { 하: 5, 중: 12, 상: 8 };
  function pick(pool: ExamQuestion[], preferNew = false) {
    const candidates = shuffle(pool.filter(q => !chosen.has(q.id)), random);
    const anchor = (q: ExamQuestion) => q.reference?.label ?? q.id;
    const fresh = candidates.filter(q => !anchors.has(anchor(q)));
    const options = fresh.length ? fresh : candidates;
    const byNeed = (["하", "중", "상"] as const).sort((a, b) => {
      const count = (level: string) => [...chosen.values()].filter(q => q.difficulty === level).length;
      return (targets[b] - count(b)) - (targets[a] - count(a));
    });
    const question = (preferNew ? options.find(q => q.id.includes("-scope-")) : undefined) ??
      byNeed.map(level => options.find(q => q.difficulty === level)).find(Boolean) ?? options[0];
    if (question) {
      chosen.set(question.id, question);
      anchors.add(anchor(question));
    }
  }
  for (const unit of units) pick(unit.pool, unit.existingIds.length < 5);
  if (subject === "C프로그래밍") {
    for (let i = 0; i < 2; i++) for (const unit of units.filter(u => u.number >= 4 && u.number <= 6)) pick(unit.pool);
  }
  const remaining = shuffle(units, random);
  while (chosen.size < 25) {
    const size = chosen.size;
    for (const unit of remaining) {
      if (chosen.size >= 25) break;
      pick(unit.pool, true);
    }
    if (size === chosen.size) break;
  }
  return shuffle([...chosen.values()], random);
}

export function sampleReview(subject: string, bank: ExamQuestion[], attempts: ExamAttempt[], random = Math.random) {
  const units = curriculumUnits(subject, bank);
  const latest = latestAnswers(subject, bank, attempts);
  const wrong = new Set([...latest].filter(([, answer]) => !answer.correct).map(([id]) => id));
  const weakUnits = units.filter(unit => unit.pool.some(q => wrong.has(q.id)));
  const missed = shuffle(weakUnits.flatMap(unit => unit.pool.filter(q => wrong.has(q.id))), random);
  if (!missed.length) return [];
  const unseen = shuffle(weakUnits.flatMap(unit => unit.pool.filter(q => !latest.has(q.id))), random);
  return [...missed, ...unseen].slice(0, 25);
}

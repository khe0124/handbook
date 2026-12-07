import practiceBank from "./pastPaperPractice.json";
import type { ExamQuestion } from "./examRecords";

type PracticeQuestion = ExamQuestion & {
  reference: { label: string; href: string };
};

export const pastPaperPractice: Partial<Record<string, {
  summary: string;
  questions: PracticeQuestion[];
}>> = practiceBank;

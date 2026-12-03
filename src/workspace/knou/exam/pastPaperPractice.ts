import practiceBank from "./pastPaperPractice.json";

type PracticeQuestion = {
  id: string;
  question: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  choiceExplanations: string[];
  reference: { label: string; href: string };
};

export const pastPaperPractice: Partial<Record<string, {
  summary: string;
  questions: PracticeQuestion[];
}>> = practiceBank;

import type { EvaluationItem, GradeBand } from "./types";

export const evaluationItems: EvaluationItem[] = [
  {
    label: "Assignments (A1–A6)",
    weight: 30,
    description:
      "Six incremental implementations of Kambaz, one per book chapter. Each assignment is submitted as a GitHub repository and a deployed Vercel URL.",
  },
  {
    label: "Quizzes (Q1–Q6)",
    weight: 10,
    description:
      "Short checks (~10 questions, about 30 minutes). Each quiz is the week after that chapter’s assignment is due. Quizzes are taken in Canvas. In person, the quiz is at the end of lecture that week. Online, the quiz is open for the whole week. Q6 is take-home on Canvas.",
  },
  {
    label: "Exams (X1–X2)",
    weight: 30,
    description:
      "X1 is taken in the second half of lecture the week after A3. X2 is a take-home, open-book exam on Canvas with a window for your section (see Shared deadlines). CS 4550-01 and CS 5610-02 may also take X2 in person in the second half of lecture. Each exam is ~90 minutes.",
  },
  {
    label: "Project",
    weight: 30,
    description:
      "A completed, deployed full-stack application (usually polished Kambaz) with public source and a short written design note.",
  },
];

export const gradeBands: GradeBand[] = [
  { letter: "A", minimum: 93 },
  { letter: "A−", minimum: 90 },
  { letter: "B+", minimum: 87 },
  { letter: "B", minimum: 83 },
  { letter: "B−", minimum: 80 },
  { letter: "C+", minimum: 77 },
  { letter: "C", minimum: 73 },
  { letter: "C−", minimum: 70 },
  { letter: "D+", minimum: 67 },
  { letter: "D", minimum: 63 },
  { letter: "D−", minimum: 60 },
  { letter: "F", minimum: 0 },
];

export const evaluationNotes = [
  "Weights sum to 100%. The category weights above are what enter the final average.",
  "Graded quizzes and X2 are taken in Canvas. X1 is taken on this course website; Canvas is a staff-approved fallback if the site is unavailable — ask your instructor or TA before using it.",
  "You must submit every assignment and the project to be eligible for a passing grade, even if a late penalty applies.",
];

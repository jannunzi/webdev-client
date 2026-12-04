import type { ProjectDocSlug } from "@/app/project/types";

export type ProjectOption = ProjectDocSlug;

export type ProjectParticipant = {
  name: string;
  email?: string;
  canvasUserId?: string;
};

/** A classmate a submitter can add (same section, from the course roster). */
export type ProjectClassmate = {
  name: string;
  email: string;
  /** Already on another team: cannot be added. */
  onOtherTeam: boolean;
};

export type ProjectChecklistItem = {
  id: string;
  /** Section trail, e.g. "Quiz List Screen › Quizzes screen Requirements". */
  section: string;
  text: string;
  depth: number;
  /** Heading-like requirement that has sub-items. Not checkable or scored. */
  isGroup: boolean;
  /** Points when checked, before any staff override. Zero for groups. */
  points: number;
};

export type ProjectChecklistSection = {
  id: string;
  title: string;
  /** Sum of the section's item points. */
  points: number;
  /** Book requirements section(s) this rubric section comes from. */
  cite: string;
  items: ProjectChecklistItem[];
};

export type ProjectChecklist = {
  option: ProjectOption;
  title: string;
  sections: ProjectChecklistSection[];
  /** Checkable (non-group) items. */
  leafCount: number;
  /** Sum of default item points. 100 for every rubric. */
  totalPoints: number;
};

/** What staff set during the demo. Only this counts toward the grade. */
export type ProjectStaffReview = {
  checked: string[];
  /** Per-item points that replace the default. */
  pointOverrides: Record<string, number>;
  comments: Record<string, string>;
  /** Added to the earned points (negative to deduct). */
  adjustment: number;
  adjustmentReason: string;
  overallComment: string;
  /** Students see the grade and comments only after staff release them. */
  released: boolean;
  reviewedByEmail?: string;
  reviewedAt?: string;
};

export type ProjectGrade = {
  earnedPoints: number;
  totalPoints: number;
  percent: number;
  checkedCount: number;
  leafCount: number;
};

export type ProjectSubmissionView = {
  /** Key staff use to open the team (the submitter's account id). */
  teamKey: string;
  option: ProjectOption;
  frontendUrl: string;
  backendUrl: string;
  frontendRepoUrl: string;
  backendRepoUrl: string;
  participants: ProjectParticipant[];
  /**
   * Unused on the client: practice ticks are local-only. Official checks
   * live on `staffReview`. Kept empty so leftover DB values are not shown.
   */
  selfChecked: string[];
  submitterName?: string;
  submitterEmail?: string;
  section?: string;
  updatedAt: string;
  staffReview?: ProjectStaffReview;
};

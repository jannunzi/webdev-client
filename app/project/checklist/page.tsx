import type { Metadata } from "next";
import ProjectChecklistView from "../components/ProjectChecklistView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Final Project submission and rubric",
};

type PageProps = {
  searchParams: Promise<{ team?: string; student?: string }>;
};

export default async function ProjectSubmissionPage({ searchParams }: PageProps) {
  const { team, student } = await searchParams;
  return <ProjectChecklistView initialOption={null} team={team} student={student} />;
}

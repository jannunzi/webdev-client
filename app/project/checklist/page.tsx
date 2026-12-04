import type { Metadata } from "next";
import ProjectChecklistView, { type ProjectSearchParams } from "../components/ProjectChecklistView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Final Project submission and rubric",
};

type PageProps = {
  searchParams: Promise<ProjectSearchParams>;
};

export default async function ProjectSubmissionPage({ searchParams }: PageProps) {
  const params = await searchParams;
  return <ProjectChecklistView initialOption={null} {...params} />;
}

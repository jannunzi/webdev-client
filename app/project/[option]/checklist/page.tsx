import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isProjectOption } from "@/lib/project/checklist";
import ProjectChecklistView from "../../components/ProjectChecklistView";
import { getProjectDoc } from "../../docs";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ option: string }>;
  searchParams: Promise<{ team?: string; student?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { option } = await params;
  const doc = getProjectDoc(option);
  return {
    title: doc ? `${doc.title} rubric and submission — Final Project` : "Final Project",
  };
}

/** Same page as /project/checklist with this project picked by default. */
export default async function ProjectOptionChecklistPage({ params, searchParams }: PageProps) {
  const { option } = await params;
  if (!isProjectOption(option)) notFound();
  const { team, student } = await searchParams;
  return <ProjectChecklistView initialOption={option} team={team} student={student} />;
}

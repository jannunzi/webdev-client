import { resolveProjectActor } from "@/app/project/checklist-auth";
import { handleProjectReviewRequest } from "@/lib/project/handle-review-request";
import { projectSubmissionStore } from "@/lib/project/submissions";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const actor = await resolveProjectActor();
  const store = await projectSubmissionStore();
  return handleProjectReviewRequest(request, { actor, store });
}

import { A6_RUBRIC } from "./a6";
import { A6_CHECKER_RULES_VERSION } from "./checker-version";
import type { A1RubricAutoSpec } from "./a1-rubric-types";
import {
  A6_STRUCTURE_FALLBACKS,
  a6GithubLinkStructurePassed,
  a6IdHasContent,
  a6LabsNavStructurePassed,
  judgeA6,
} from "./a6-structure";
import type { AssignmentChecker } from "./checker-types";

/** Saved runs with the server unreachable before its items go to TA review. */
export const A6_RECHECK_LIMIT = 3;

export { A6_CHECKER_RULES_VERSION };

export const A6_CHECKER_FOLLOWUP_CAP = 0;

export const A6_SEED_PATHS = ["/", "/labs", "/labs/lab1", "/labs/lab2", "/labs/lab3", "/labs/lab4", "/labs/lab5", "/labs/lab6"] as const;

export const A6_VERIFY_PATHS: Record<string, string> = {
  "a6-delivery-branch": "/",
  "a6-delivery-vercel": "/",
  "a6-delivery-name-github": "/labs",
  "a6-delivery-labs-nav": "/labs",
  "a6-delivery-server-links": "/labs",
  "a6-lab-page": "/labs/lab6",
  "a6-lab-server": "/labs/lab6",
  "a6-lab-mongo": "/labs/lab6",
  "a6-lab-todos": "/labs/lab6",
  "a6-lab-users": "/labs/lab6",
  "a6-kambaz-courses": "/labs/lab6",
  "a6-kambaz-course-crud": "/labs/lab6",
  "a6-kambaz-modules": "/labs/lab6",
  "a6-kambaz-module-crud": "/labs/lab6",
  "a6-kambaz-enroll": "/labs/lab6",
  "a6-kambaz-account": "/labs/lab6",
  "a6-kambaz-assignments-oyo": "/labs/lab6",
};

/** Delivery items the shared runner grades itself. */
const RUNNER_DELIVERY = new Set(["a6-delivery-branch", "a6-delivery-vercel", "a6-delivery-name-github", "a6-delivery-labs-nav"]);

export const A6_AUTO_SPECS: A1RubricAutoSpec[] = A6_RUBRIC.groups.flatMap((group) =>
  group.criteria
    .filter((row) => !RUNNER_DELIVERY.has(row.id))
    .map((row) => {
      const fallback = A6_STRUCTURE_FALLBACKS[row.id];
      if (!fallback) throw new Error(`A6 item ${row.id} has no check`);
      return {
        criterionId: row.id,
        groupId: group.id,
        label: row.label,
        kind: "headings" as const,
        passMessage: `Found ${fallback.looksFor}.`,
        failMessage: fallback.missMessage,
      };
    }),
);

const autoIds = new Set<string>([...RUNNER_DELIVERY, ...A6_AUTO_SPECS.map((spec) => spec.criterionId)]);

export const A6_CHECKER: AssignmentChecker = {
  assignmentId: "a6",
  rulesVersion: A6_CHECKER_RULES_VERSION,
  idsOptional: true,
  structureFallbacks: A6_STRUCTURE_FALLBACKS,
  idHasContent: a6IdHasContent,
  judgeAutoSpecs: judgeA6,
  seedPaths: A6_SEED_PATHS,
  followupCap: A6_CHECKER_FOLLOWUP_CAP,
  recheckLimit: A6_RECHECK_LIMIT,
  verifyPaths: A6_VERIFY_PATHS,
  verifyHashes: {},
  autoSpecs: A6_AUTO_SPECS,
  autoIds,
  manualIds: new Set<string>(),
  manualRows: [],
  delivery: {
    vercelCriterionId: "a6-delivery-vercel",
    previewBranch: "a6",
    previewOptional: true,
    previewHostMessage:
      "Submit the Vercel address made for your ch6 branch, for example https://webdev-client-git-ch6-yourname.vercel.app. Any branch name works (ch6, a6, …) as long as it is a branch preview: the part before .vercel.app contains -git-. Find it in Vercel under Deployments, on the deployment for the ch6 branch. Staff can override this at grading.",
    labsNav: {
      criterionId: "a6-delivery-labs-nav",
      groupId: "delivery",
      label: "Labs links",
      anyIds: ["wd-kambaz-link"],
      allHrefs: ["/labs/lab1", "/labs/lab2", "/labs/lab3", "/labs/lab4", "/labs/lab5", "/labs/lab6"],
      structurePassed: a6LabsNavStructurePassed,
      passMessage: "Found links to Labs 1–6 and Kambaz on the Labs pages.",
      failMessage: "The Labs pages should link to /labs/lab1 through /labs/lab6, and to your Kambaz screens.",
    },
    github: {
      criterionId: "a6-delivery-name-github",
      groupId: "delivery",
      linkLabel: "GitHub link on Labs",
      linkPassMessage: "Found a link to your GitHub repository on the Labs pages.",
      linkFailMessage: "We couldn't find a link to your GitHub repository (https://github.com/<you>/<repo>) on the Labs pages.",
      linkStructurePassed: a6GithubLinkStructurePassed,
    },
    name: { criterionId: "a6-delivery-name-github", groupId: "delivery", label: "Name on Labs" },
    branch: {
      criterionId: "a6-delivery-branch",
      groupId: "delivery",
      label: "ch6 GitHub branch",
      branch: "ch6",
      missingMessage:
        "Submit the GitHub URL of your repository, for example https://github.com/you/webdev-client (the ch6 branch URL …/tree/ch6 is fine too).",
      notFoundMessage:
        "GitHub returned HTTP 404 for that URL. Make sure the repository is public and the URL points to it (for example https://github.com/you/webdev-client).",
      passMessage: "GitHub /tree/ch6 loaded (HTTP 200).",
      repoPassMessage: "Your GitHub repository URL loaded (HTTP 200).",
    },
  },
};

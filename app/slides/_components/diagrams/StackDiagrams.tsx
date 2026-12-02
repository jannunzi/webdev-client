import { DIAGRAM_FONT_EM, balanceBoxWidths } from "@/lib/lectures/diagram-fit";
import { svgIndentedLine } from "@/lib/lectures/svg-indent";
import type { LectureDiagramFocus } from "@/lib/lectures/types";

const BLUE = { fill: "#e8f0fe", header: "#a4c2f4", stroke: "#2f6fd0" };
const YELLOW = { fill: "#fff8dc", header: "#ffe59a", stroke: "#e09038" };
const RED = { fill: "#fff1f2", header: "#f8c8c8", stroke: "#dc2626" };

const FONT = "ui-sans-serif, system-ui, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

type Tone = typeof BLUE;

const TONES = {
  blue: BLUE,
  yellow: YELLOW,
  red: RED,
} as const;

type Box = {
  name: string;
  lines: string[];
  tone: keyof typeof TONES;
  /** Thicker stroke. The first line is the “new in this chapter” mark. */
  emphasis?: boolean;
};

const HEADER_H = 48;
const LINE_H = 22;
const PAD_B = 14;
const RADIUS = 12;

function boxHeight(lines: number) {
  return HEADER_H + Math.max(lines, 1) * LINE_H + PAD_B;
}

/**
 * Room for the request shaft and the dashed response shaft inside the body.
 * Short rows grow to this minimum. Taller rows keep their text and center
 * the same pair, so the response never sits on the bottom edge.
 */
function arrowChannel(large: boolean) {
  const pairGap = large ? 64 : 40;
  const edgePad = large ? 48 : 36;
  return { pairGap, edgePad, minBody: edgePad * 2 + pairGap };
}

function bodyAndArrows(bodyTop: number, contentBody: number, large: boolean) {
  const { pairGap, minBody } = arrowChannel(large);
  const bodyH = Math.max(contentBody, minBody);
  const mid = bodyTop + bodyH / 2;
  return {
    bodyH,
    requestY: mid - pairGap / 2,
    responseY: mid + pairGap / 2,
  };
}

/** Header band: top corners match the body radius, bottom corners stay square. */
function headerPath(x: number, y: number, w: number, h: number) {
  const r = RADIUS;
  return `M${x} ${y + r} a${r} ${r} 0 0 1 ${r} ${-r} h${w - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} v${h - r} h${-w} z`;
}

function Arrow({
  x1,
  x2,
  y,
  dashed,
  stroke = 3,
  head = 6,
}: {
  x1: number;
  x2: number;
  y: number;
  dashed?: boolean;
  stroke?: number;
  head?: number;
}) {
  const dir = x2 > x1 ? 1 : -1;
  const base = x2 - dir * (head + 8);
  return (
    <g>
      <line
        x1={x1}
        y1={y}
        x2={base}
        y2={y}
        stroke="#171717"
        strokeWidth={stroke}
        strokeDasharray={dashed ? "10 7" : undefined}
      />
      <polygon points={`${x2},${y} ${base},${y - head} ${base},${y + head}`} fill="#171717" />
    </g>
  );
}

/** Left-to-right stacks are UI, client, routes, then the DAO or collection. */
function focusBoxIndex(focus: LectureDiagramFocus, count: number): number {
  if (count <= 1) return 0;
  if (focus === "ui") return 0;
  if (focus === "client") return count >= 4 ? 1 : 0;
  if (focus === "routes") return count >= 5 ? 2 : Math.max(0, count - 2);
  return count >= 5 ? 3 : count - 1;
}

function Flow({
  title,
  boxes,
  boxWidth,
  large = false,
  focus,
  gap: gapOverride,
  contentPad = 36,
}: {
  title: string;
  boxes: Box[];
  boxWidth: number;
  /** Larger type and arrows. Box height still follows the text. */
  large?: boolean;
  focus?: LectureDiagramFocus;
  /** Wider arrow channel. Box height does not change. */
  gap?: number;
  /** Horizontal padding inside each box. */
  contentPad?: number;
}) {
  const headerH = large ? 58 : 64;
  const lineH = large ? 36 : 34;
  const padB = large ? 22 : 18;
  const gap = gapOverride ?? (large ? 66 : 72);
  const side = large ? 16 : 32;
  const inset = Math.round(contentPad / 2);
  // Large rows are drawn at the fullscreen target. The routes list is one
  // step smaller so the row stays horizontal and the other labels reach it.
  const nameSize = large ? 24 : 28;
  const lineSize = large ? 21 : 22;
  const labelSize = large ? 24 : 20;
  const strokeW = large ? 5 : 3;
  const head = large ? 10 : 6;
  const widths = balanceBoxWidths(boxes, boxWidth, nameSize, lineSize, contentPad);
  const width =
    side + widths.reduce((sum, item) => sum + item, 0) + (boxes.length - 1) * gap + side;
  const drawn = boxes.map((box, index) => ({
    ...box,
    width: widths[index] ?? boxWidth,
    // Each list item stays on one line. The box is sized to the longest item.
    bodyLines: box.lines,
  }));
  const contentBody = Math.max(
    ...drawn.map((box) => Math.max(box.bodyLines.length, 1) * lineH + padB),
  );
  const top = large ? 12 : 20;
  // Body is at least tall enough for both arrows, and never stretched to the slide.
  const { bodyH, requestY, responseY } = bodyAndArrows(top + headerH, contentBody, large);
  const boxH = headerH + bodyH;
  const here = focus ? 88 : 0;
  const height = (large ? 12 : 24) + boxH + (large ? 12 : 20) + here;
  const focusIndex = focus ? focusBoxIndex(focus, drawn.length) : -1;
  const fitSize = (text: string, size: number, span: number) => {
    const fitted = Math.floor((span - 32) / (Math.max(text.length, 1) * DIAGRAM_FONT_EM));
    return Math.min(size, Math.max(fitted, 12));
  };
  const origins: number[] = [];
  {
    let cursor = side;
    for (const span of widths) {
      origins.push(cursor);
      cursor += span + gap;
    }
  }

  return (
    <svg role="img" viewBox={`0 0 ${width} ${height}`} aria-label={title}>
      <title>{title}</title>
      {drawn.map((box, index) => {
        const tone: Tone = TONES[box.tone];
        const x = origins[index] ?? side;
        const span = box.width;
        const h = boxH;
        const stroke = box.emphasis ? 6 : 3;
        return (
          <g key={`${box.name}-${index}`}>
            {index > 0 ? (
              <g>
                <Arrow
                  x1={x - gap + 6}
                  x2={x - 8}
                  y={requestY}
                  stroke={strokeW}
                  head={head}
                />
                <text
                  x={x - gap / 2}
                  y={requestY - (large ? 36 : 22)}
                  textAnchor="middle"
                  fontFamily={FONT}
                  fontSize={labelSize}
                  fontWeight={700}
                  fill="#171717"
                >
                  req
                </text>
                <Arrow
                  x1={x - 8}
                  x2={x - gap + 6}
                  y={responseY}
                  dashed
                  stroke={strokeW}
                  head={head}
                />
                <text
                  x={x - gap / 2}
                  y={responseY + (large ? 44 : 28)}
                  textAnchor="middle"
                  fontFamily={FONT}
                  fontSize={labelSize}
                  fontWeight={700}
                  fill="#171717"
                >
                  res
                </text>
              </g>
            ) : null}
            <rect
              x={x}
              y={top}
              width={span}
              height={h}
              rx={RADIUS}
              fill={tone.fill}
              stroke={tone.stroke}
              strokeWidth={stroke}
            />
            <path
              d={headerPath(x, top, span, headerH)}
              fill={tone.header}
              stroke={tone.stroke}
              strokeWidth={stroke}
            />
            <line
              x1={x}
              y1={top + headerH}
              x2={x + span}
              y2={top + headerH}
              stroke={tone.stroke}
              strokeWidth={stroke}
            />
            <text
              x={x + span / 2}
              y={top + headerH / 2 + fitSize(box.name, nameSize, span) * 0.35}
              textAnchor="middle"
              fontFamily={FONT}
              fontSize={fitSize(box.name, nameSize, span)}
              fontWeight={700}
              fill="#171717"
            >
              {box.name}
            </text>
            {box.bodyLines.map((line, lineIndex) => {
              // One label stays centered. A list of functions or URLs is
              // left-aligned, and the whole block is centered in the body.
              const list = box.bodyLines.length > 1;
              const longest = box.bodyLines.reduce((best, item) => (item.length > best.length ? item : best), "");
              const size = fitSize(longest, list ? lineSize : nameSize, span - inset);
              const block = box.bodyLines.length * lineH;
              const bodyTop = top + headerH;
              const baseline =
                bodyTop + (bodyH - block) / 2 + lineH * 0.5 + size * 0.35 + lineIndex * lineH;
              return (
              <text
                key={`${line}-${lineIndex}`}
                x={list ? x + inset : x + span / 2}
                y={baseline}
                textAnchor={list ? "start" : "middle"}
                fontFamily={MONO}
                fontSize={size}
                fontWeight={box.emphasis && lineIndex === 0 ? 700 : 400}
                fill={box.emphasis && lineIndex === 0 ? tone.stroke : "#171717"}
              >
                {line}
              </text>
              );
            })}
            {index === focusIndex ? (
              <g>
                <line
                  x1={x + span / 2}
                  y1={top + h + 72}
                  x2={x + span / 2}
                  y2={top + h + 18}
                  stroke="#171717"
                  strokeWidth={4}
                />
                <polygon
                  points={`${x + span / 2},${top + h + 6} ${x + span / 2 - 13},${top + h + 26} ${x + span / 2 + 13},${top + h + 26}`}
                  fill="#171717"
                />
              </g>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

const STACKS: Record<
  string,
  { title: string; boxWidth: number; boxes: Box[]; large?: boolean; gap?: number; contentPad?: number }
> = {
  "mongo-roadmap": {
    title: "From the React UI to the database",
    boxWidth: 220,
    boxes: [
      { name: "React UI", lines: ["Next.js client", "built in ch3–5"], tone: "blue" },
      { name: "client.ts", lines: ["axios", "built in ch5"], tone: "blue" },
      { name: "Routes", lines: ["Express", "built in ch5"], tone: "yellow" },
      { name: "DAO", lines: ["in-memory arrays", "built in ch5"], tone: "yellow" },
      {
        name: "Database",
        lines: ["new in ch6", "local MongoDB", "Atlas later"],
        tone: "red",
        emphasis: true,
      },
    ],
  },
  "users-stack": {
    title: "Users from the page to MongoDB",
    boxWidth: 268,
    // The route list makes the row tall, so the height cap would otherwise
    // leave unused width. A wider channel keeps the same box height.
    gap: 150,
    contentPad: 56,
    boxes: [
      { name: "Users.tsx", lines: ["useEffect", "Details"], tone: "blue" },
      {
        name: "client.ts",
        lines: [
          "findAllUsers()",
          "findUsersByRole()",
          "findUsersByPartialName()",
          "findUserById()",
          "createUser()",
          "updateUser()",
          "deleteUser()",
        ],
        tone: "blue",
      },
      {
        name: "UserRoutes.ts",
        lines: [
          "GET /api/users",
          "GET /api/users?role",
          "GET /api/users?name",
          "GET /api/users/:userId",
          "POST /api/users",
          "PUT /api/users/:userId",
          "DELETE /api/users/:userId",
          "POST /api/users/signup",
          "POST /api/users/signin",
          "POST /api/users/signout",
          "GET /api/users/profile",
        ],
        tone: "yellow",
      },
      {
        name: "UserDAO.ts",
        lines: [
          "findAllUsers()",
          "findUsersByRole()",
          "findUsersByPartialName()",
          "findUserById()",
          "createUser()",
          "updateUser()",
          "deleteUser()",
        ],
        tone: "yellow",
      },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "users-read-all": {
    title: "GET /api/users",
    boxWidth: 300,
    large: true,
    boxes: [
      { name: "Users.tsx", lines: ["setUsers"], tone: "blue" },
      { name: "client.ts", lines: ["findAllUsers()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["GET /api/users"], tone: "yellow" },
      { name: "UserDAO.ts", lines: ["findAllUsers()"], tone: "yellow" },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "users-dao-account": {
    title: "Signup and signin",
    boxWidth: 420,
    large: true,
    contentPad: 48,
    boxes: [
      { name: "Account.tsx", lines: ["signup", "signin"], tone: "blue" },
      { name: "client.ts", lines: ["signup()", "signin()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["POST /api/users/signup", "POST /api/users/signin"], tone: "yellow" },
      {
        name: "UsersDao",
        lines: ["createUser()", "findUserByUsername()", "findUserByCredentials()"],
        tone: "yellow",
      },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "users-routes-wire": {
    title: "Routes call UsersDao",
    boxWidth: 420,
    large: true,
    contentPad: 48,
    boxes: [
      { name: "index.ts", lines: ["UserRoutes(app)"], tone: "blue" },
      { name: "client.ts", lines: ["signup()", "signin()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["UserRoutes(app)", "UsersDao()"], tone: "yellow" },
      { name: "UsersDao", lines: ["model"], tone: "yellow" },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "users-signup": {
    title: "POST /api/users/signup",
    boxWidth: 420,
    large: true,
    contentPad: 48,
    boxes: [
      { name: "Signup.tsx", lines: ["signup"], tone: "blue" },
      { name: "client.ts", lines: ["signup()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["POST /api/users/signup"], tone: "yellow" },
      { name: "UsersDao", lines: ["findUserByUsername()", "createUser()"], tone: "yellow" },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "users-signin": {
    title: "POST /api/users/signin",
    boxWidth: 420,
    large: true,
    contentPad: 48,
    boxes: [
      { name: "Signin.tsx", lines: ["signin"], tone: "blue" },
      { name: "client.ts", lines: ["signin()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["POST /api/users/signin"], tone: "yellow" },
      { name: "UsersDao", lines: ["findUserByCredentials()"], tone: "yellow" },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "users-filter-role": {
    title: "GET /api/users?role=",
    boxWidth: 340,
    large: true,
    boxes: [
      { name: "Users.tsx", lines: ["role select"], tone: "blue" },
      { name: "client.ts", lines: ["findUsersByRole()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["GET /api/users?role="], tone: "yellow" },
      { name: "UserDAO.ts", lines: ["findUsersByRole()"], tone: "yellow" },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "users-filter-name": {
    title: "GET /api/users?name=",
    boxWidth: 420,
    large: true,
    boxes: [
      { name: "Users.tsx", lines: ["Search people"], tone: "blue" },
      { name: "client.ts", lines: ["findUsersByPartialName()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["GET /api/users?name="], tone: "yellow" },
      { name: "UserDAO.ts", lines: ["findUsersByPartialName()"], tone: "yellow" },
      { name: "MongoDB", lines: ["$or", "$regex firstName", "$regex lastName"], tone: "red" },
    ],
  },
  "users-read-one": {
    title: "GET /api/users/:userId",
    boxWidth: 320,
    large: true,
    boxes: [
      { name: "Details.tsx", lines: ["uid"], tone: "blue" },
      { name: "client.ts", lines: ["findUserById()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["GET /api/users/:userId"], tone: "yellow" },
      { name: "UserDAO.ts", lines: ["findUserById()"], tone: "yellow" },
      { name: "MongoDB", lines: ["one user"], tone: "red" },
    ],
  },
  "users-delete": {
    title: "DELETE /api/users/:userId",
    boxWidth: 380,
    large: true,
    boxes: [
      { name: "Details.tsx", lines: ["onDelete"], tone: "blue" },
      { name: "client.ts", lines: ["deleteUser()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["DELETE /api/users/:userId"], tone: "yellow" },
      { name: "UserDAO.ts", lines: ["deleteUser()"], tone: "yellow" },
      { name: "MongoDB", lines: ["one user"], tone: "red" },
    ],
  },
  "users-update": {
    title: "PUT /api/users/:userId",
    boxWidth: 300,
    large: true,
    boxes: [
      { name: "Details.tsx", lines: ["onSave"], tone: "blue" },
      { name: "client.ts", lines: ["updateUser()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["PUT /api/users/:userId"], tone: "yellow" },
      { name: "UserDAO.ts", lines: ["updateUser()"], tone: "yellow" },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "users-create": {
    title: "POST /api/users",
    boxWidth: 300,
    large: true,
    boxes: [
      { name: "Users.tsx", lines: ["onCreate"], tone: "blue" },
      { name: "client.ts", lines: ["createUser()"], tone: "blue" },
      { name: "UserRoutes.ts", lines: ["POST /api/users"], tone: "yellow" },
      { name: "UserDAO.ts", lines: ["createUser()"], tone: "yellow" },
      { name: "MongoDB", lines: ["users"], tone: "red" },
    ],
  },
  "courses-stack": {
    title: "Courses from the Dashboard to MongoDB",
    boxWidth: 400,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["store"], tone: "blue" },
      {
        name: "client.ts",
        lines: [
          "fetchAllCourses()",
          "findCourseById()",
          "createCourse()",
          "updateCourse()",
          "deleteCourse()",
        ],
        tone: "blue",
      },
      {
        name: "CourseRoutes.ts",
        lines: [
          "GET /api/courses",
          "GET /api/courses/:courseId",
          "POST /api/courses",
          "PUT /api/courses/:courseId",
          "DELETE /api/courses/:courseId",
        ],
        tone: "yellow",
      },
      {
        name: "CourseDAO.ts",
        lines: [
          "findAllCourses()",
          "findCourseById()",
          "createCourse()",
          "updateCourse()",
          "deleteCourse()",
        ],
        tone: "yellow",
      },
      { name: "MongoDB", lines: ["courses"], tone: "red" },
    ],
  },
  "courses-read-all": {
    title: "GET /api/courses",
    boxWidth: 240,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["setCourses"], tone: "blue" },
      { name: "client.ts", lines: ["fetchAllCourses()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["GET /api/courses"], tone: "yellow" },
      { name: "CourseDAO.ts", lines: ["findAllCourses()"], tone: "yellow" },
      { name: "MongoDB", lines: ["courses"], tone: "red" },
    ],
  },
  "courses-read-one": {
    title: "GET /api/courses/:courseId",
    boxWidth: 300,
    large: true,
    boxes: [
      { name: "layout.tsx", lines: ["setCourse"], tone: "blue" },
      { name: "client.ts", lines: ["findCourseById()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["GET /api/courses/:courseId"], tone: "yellow" },
      { name: "CourseDAO.ts", lines: ["findCourseById()"], tone: "yellow" },
      { name: "MongoDB", lines: ["one course"], tone: "red" },
    ],
  },
  "courses-delete": {
    title: "DELETE /api/courses/:courseId",
    boxWidth: 250,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["deleteCourse"], tone: "blue" },
      { name: "client.ts", lines: ["deleteCourse()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["DELETE /api/courses/:courseId"], tone: "yellow" },
      { name: "CourseDAO.ts", lines: ["deleteCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["courses"], tone: "red" },
    ],
  },
  "courses-update": {
    title: "PUT /api/courses/:courseId",
    boxWidth: 240,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["updateCourse"], tone: "blue" },
      { name: "client.ts", lines: ["updateCourse()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["PUT /api/courses/:courseId"], tone: "yellow" },
      { name: "CourseDAO.ts", lines: ["updateCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["courses"], tone: "red" },
    ],
  },
  "courses-create": {
    title: "POST /api/courses",
    boxWidth: 240,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["addCourse"], tone: "blue" },
      { name: "client.ts", lines: ["createCourse()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["POST /api/courses"], tone: "yellow" },
      { name: "CourseDAO.ts", lines: ["createCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["courses"], tone: "red" },
    ],
  },
  "modules-stack": {
    title: "Modules from the page to MongoDB",
    boxWidth: 440,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["store"], tone: "blue" },
      {
        name: "client.ts",
        lines: [
          "findModulesForCourse()",
          "createModuleForCourse()",
          "updateModule()",
          "deleteModule()",
        ],
        tone: "blue",
      },
      {
        name: "ModuleRoutes.ts",
        lines: [
          "GET /api/courses/:courseId/modules",
          "POST /api/courses/:courseId/modules",
          "PUT /api/modules/:moduleId",
          "DELETE /api/modules/:moduleId",
        ],
        tone: "yellow",
      },
      {
        name: "ModuleDAO.ts",
        lines: [
          "findModulesForCourse()",
          "createModule()",
          "updateModule()",
          "deleteModule()",
        ],
        tone: "yellow",
      },
      { name: "MongoDB", lines: ["modules"], tone: "red" },
    ],
  },
  "modules-read": {
    title: "GET /api/courses/:courseId/modules",
    boxWidth: 250,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["setModules"], tone: "blue" },
      { name: "client.ts", lines: ["findModulesForCourse()"], tone: "blue" },
      { name: "ModuleRoutes.ts", lines: ["GET /api/courses/:courseId/modules"], tone: "yellow" },
      { name: "ModuleDAO.ts", lines: ["findModulesForCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["{ course }"], tone: "red" },
    ],
  },
  "modules-delete": {
    title: "DELETE /api/modules/:moduleId",
    boxWidth: 250,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["deleteModule"], tone: "blue" },
      { name: "client.ts", lines: ["deleteModule()"], tone: "blue" },
      { name: "ModuleRoutes.ts", lines: ["DELETE /api/modules/:moduleId"], tone: "yellow" },
      { name: "ModuleDAO.ts", lines: ["deleteModule()"], tone: "yellow" },
      { name: "MongoDB", lines: ["deleteOne"], tone: "red" },
    ],
  },
  "modules-update": {
    title: "PUT /api/modules/:moduleId",
    boxWidth: 240,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["updateModule"], tone: "blue" },
      { name: "client.ts", lines: ["updateModule()"], tone: "blue" },
      { name: "ModuleRoutes.ts", lines: ["PUT /api/modules/:moduleId"], tone: "yellow" },
      { name: "ModuleDAO.ts", lines: ["updateModule()"], tone: "yellow" },
      { name: "MongoDB", lines: ["updateOne"], tone: "red" },
    ],
  },
  "modules-create": {
    title: "POST /api/courses/:courseId/modules",
    boxWidth: 250,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["addModule"], tone: "blue" },
      { name: "client.ts", lines: ["createModuleForCourse()"], tone: "blue" },
      { name: "ModuleRoutes.ts", lines: ["POST /api/courses/:courseId/modules"], tone: "yellow" },
      { name: "ModuleDAO.ts", lines: ["createModule()"], tone: "yellow" },
      { name: "MongoDB", lines: ["model.create"], tone: "red" },
    ],
  },
  "emb-modules-stack": {
    title: "Embedded modules from the page to MongoDB",
    boxWidth: 440,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["store"], tone: "blue" },
      {
        name: "client.ts",
        lines: [
          "findModulesForCourse()",
          "createModuleForCourse()",
          "updateModule()",
          "deleteModule()",
        ],
        tone: "blue",
      },
      {
        name: "ModuleRoutes.ts",
        lines: [
          "GET /api/courses/:cid/modules",
          "POST /api/courses/:cid/modules",
          "PUT /api/courses/:cid/modules/:mid",
          "DELETE /api/courses/:cid/modules/:mid",
        ],
        tone: "yellow",
      },
      {
        name: "ModuleDAO.ts",
        lines: [
          "findModulesForCourse()",
          "createModule()",
          "updateModule()",
          "deleteModule()",
        ],
        tone: "yellow",
      },
      { name: "MongoDB", lines: ["courses", "course.modules"], tone: "red" },
    ],
  },
  "emb-modules-read": {
    title: "GET /api/courses/:courseId/modules",
    boxWidth: 250,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["setModules"], tone: "blue" },
      { name: "client.ts", lines: ["findModulesForCourse()"], tone: "blue" },
      { name: "ModuleRoutes.ts", lines: ["GET /api/courses/:courseId/modules"], tone: "yellow" },
      { name: "ModuleDAO.ts", lines: ["findModulesForCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["course.modules"], tone: "red" },
    ],
  },
  "emb-modules-create": {
    title: "POST /api/courses/:courseId/modules",
    boxWidth: 250,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["addModule"], tone: "blue" },
      { name: "client.ts", lines: ["createModuleForCourse()"], tone: "blue" },
      { name: "ModuleRoutes.ts", lines: ["POST /api/courses/:courseId/modules"], tone: "yellow" },
      { name: "ModuleDAO.ts", lines: ["createModule()"], tone: "yellow" },
      { name: "MongoDB", lines: ["$push"], tone: "red" },
    ],
  },
  "emb-modules-delete": {
    title: "DELETE /api/courses/:cid/modules/:mid",
    boxWidth: 260,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["deleteModule"], tone: "blue" },
      { name: "client.ts", lines: ["deleteModule()"], tone: "blue" },
      { name: "ModuleRoutes.ts", lines: ["DELETE /api/courses/:cid/modules/:mid"], tone: "yellow" },
      { name: "ModuleDAO.ts", lines: ["deleteModule()"], tone: "yellow" },
      { name: "MongoDB", lines: ["$pull"], tone: "red" },
    ],
  },
  "emb-modules-update": {
    title: "PUT /api/courses/:cid/modules/:mid",
    boxWidth: 260,
    large: true,
    boxes: [
      { name: "Modules.tsx", lines: ["updateModule"], tone: "blue" },
      { name: "client.ts", lines: ["updateModule()"], tone: "blue" },
      { name: "ModuleRoutes.ts", lines: ["PUT /api/courses/:cid/modules/:mid"], tone: "yellow" },
      { name: "ModuleDAO.ts", lines: ["updateModule()"], tone: "yellow" },
      { name: "MongoDB", lines: ["modules.id() + save()"], tone: "red" },
    ],
  },
  "enroll-stack": {
    title: "Enrollments from People to MongoDB",
    boxWidth: 440,
    large: true,
    boxes: [
      { name: "PeopleTable.tsx", lines: ["PeopleTable"], tone: "blue" },
      {
        name: "client.ts",
        lines: [
          "findMyCourses()",
          "enrollIntoCourse()",
          "unenrollFromCourse()",
          "findUsersForCourse()",
          "deleteCourse()",
        ],
        tone: "blue",
      },
      {
        name: "CourseRoutes.ts",
        lines: [
          "GET /api/users/:userId/courses",
          "POST /api/users/:uid/courses/:cid",
          "DELETE /api/users/:uid/courses/:cid",
          "GET /api/courses/:cid/users",
          "DELETE /api/courses/:courseId",
        ],
        tone: "yellow",
      },
      {
        name: "EnrollmentsDAO.ts",
        lines: [
          "findCoursesForUser()",
          "enrollUserInCourse()",
          "unenrollUserFromCourse()",
          "unenrollAllUsersFromCourse()",
          "findUsersForCourse()",
        ],
        tone: "yellow",
      },
      { name: "MongoDB", lines: ["enrollments"], tone: "red" },
    ],
  },
  "enroll-read": {
    title: "GET enrolled courses",
    boxWidth: 250,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["setCourses"], tone: "blue" },
      { name: "client.ts", lines: ["findMyCourses()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["GET /api/users/:userId/courses"], tone: "yellow" },
      { name: "EnrollmentsDAO.ts", lines: ["findCoursesForUser()"], tone: "yellow" },
      { name: "MongoDB", lines: ["course ref"], tone: "red" },
    ],
  },
  "enroll-people": {
    title: "GET /api/courses/:cid/users",
    boxWidth: 340,
    large: true,
    boxes: [
      { name: "PeopleTable.tsx", lines: ["setUsers"], tone: "blue" },
      { name: "client.ts", lines: ["findUsersForCourse()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["GET /api/courses/:cid/users"], tone: "yellow" },
      { name: "EnrollmentsDAO.ts", lines: ["findUsersForCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["user ref"], tone: "red" },
    ],
  },
  "enroll-joins": {
    title: "DELETE a course and its joins",
    boxWidth: 250,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["delete course"], tone: "blue" },
      { name: "client.ts", lines: ["deleteCourse()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["DELETE /api/courses/:courseId"], tone: "yellow" },
      { name: "EnrollmentsDAO.ts", lines: ["unenrollAllUsersFromCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["{ course }"], tone: "red" },
    ],
  },
  "enroll-create": {
    title: "POST enrolls the user",
    boxWidth: 420,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["enroll"], tone: "blue" },
      { name: "client.ts", lines: ["enrollIntoCourse()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["POST /api/users/:uid/courses/:cid"], tone: "yellow" },
      { name: "EnrollmentsDAO.ts", lines: ["enrollUserInCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["enrollments"], tone: "red" },
    ],
  },
  "enroll-unenroll": {
    title: "DELETE unenrolls the user",
    boxWidth: 440,
    large: true,
    boxes: [
      { name: "Dashboard.tsx", lines: ["unenroll"], tone: "blue" },
      { name: "client.ts", lines: ["unenrollFromCourse()"], tone: "blue" },
      { name: "CourseRoutes.ts", lines: ["DELETE /api/users/:uid/courses/:cid"], tone: "yellow" },
      { name: "EnrollmentsDAO.ts", lines: ["unenrollUserFromCourse()"], tone: "yellow" },
      { name: "MongoDB", lines: ["enrollments"], tone: "red" },
    ],
  },
};

function DataTable({
  x,
  y,
  caption,
  columns,
  rows,
}: {
  x: number;
  y: number;
  caption: string;
  columns: { label: string; width: number }[];
  rows: string[][];
}) {
  const headH = 46;
  const rowH = 44;
  const width = columns.reduce((sum, column) => sum + column.width, 0);
  const height = headH + rows.length * rowH;
  let cursor = x;
  const centers = columns.map((column) => {
    const center = cursor + column.width / 2;
    cursor += column.width;
    return center;
  });
  return (
    <g>
      <text x={x} y={y - 12} fontFamily={FONT} fontSize={18} fontWeight={700} fill={YELLOW.stroke}>
        {caption}
      </text>
      <rect x={x} y={y} width={width} height={height} fill="#fff" stroke={YELLOW.stroke} strokeWidth={2} />
      <rect x={x} y={y} width={width} height={headH} fill={YELLOW.header} stroke={YELLOW.stroke} strokeWidth={2} />
      {columns.map((column, index) => {
        const cellX = x + columns.slice(0, index).reduce((sum, item) => sum + item.width, 0);
        return (
          <g key={column.label}>
            {index > 0 ? (
              <line x1={cellX} y1={y} x2={cellX} y2={y + height} stroke={YELLOW.stroke} strokeWidth={2} />
            ) : null}
            <text
              x={centers[index]}
              y={y + 30}
              textAnchor="middle"
              fontFamily={MONO}
              fontSize={16}
              fontWeight={700}
              fill="#171717"
            >
              {column.label}
            </text>
          </g>
        );
      })}
      {rows.map((row, rowIndex) => {
        const rowY = y + headH + rowIndex * rowH;
        return (
          <g key={row.join("-")}>
            <line x1={x} y1={rowY} x2={x + width} y2={rowY} stroke={YELLOW.stroke} strokeWidth={2} />
            {row.map((cell, index) => (
              <text
                key={cell}
                x={centers[index]}
                y={rowY + 29}
                textAnchor="middle"
                fontFamily={MONO}
                fontSize={16}
                fill="#171717"
              >
                {cell}
              </text>
            ))}
          </g>
        );
      })}
    </g>
  );
}

function SqlVsDocument() {
  const coursesX = 36;
  const coursesY = 132;
  const courseCols = [
    { label: "_id (PK)", width: 150 },
    { label: "name", width: 280 },
    { label: "number", width: 150 },
  ];
  const moduleCols = [
    { label: "_id (PK)", width: 150 },
    { label: "course (FK)", width: 170 },
    { label: "name", width: 420 },
  ];
  const coursesW = courseCols.reduce((sum, column) => sum + column.width, 0);
  const modulesW = moduleCols.reduce((sum, column) => sum + column.width, 0);
  const headH = 46;
  const rowH = 44;
  const coursesBottom = coursesY + headH + 2 * rowH;
  const modulesY = coursesBottom + 88;
  const pkX = coursesX + courseCols[0].width / 2;
  const fkX = coursesX + moduleCols[0].width + moduleCols[1].width / 2;
  const gapY = coursesBottom + 44;
  const json = `{
  "_id": "RS101",
  "name": "Rocket Propulsion",
  "number": "RS4550",
  "modules": [{
      "_id": "M101",
      "name": "Introduction to Rocket Propulsion"
    }, {
      "_id": "M102",
      "name": "Fuel and Combustion"
    }]
}`.split("\n");
  const leftW = 36 + modulesW + 36;
  const rightX = leftW + 28;
  const rightW = 760;
  const height = 620;
  const width = rightX + rightW + 20;
  return (
    <svg
      role="img"
      data-diagram-natural=""
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      aria-label="SQL tables beside one indented course document"
    >
      <title>SQL tables beside one indented course document</title>
      <rect x={16} y={16} width={leftW - 8} height={height - 32} rx={12} fill={YELLOW.fill} stroke={YELLOW.stroke} strokeWidth={3} />
      <path d={headerPath(16, 16, leftW - 8, 48)} fill={YELLOW.header} stroke={YELLOW.stroke} strokeWidth={3} />
      <line x1={16} y1={64} x2={leftW + 8} y2={64} stroke={YELLOW.stroke} strokeWidth={3} />
      <text x={16 + (leftW - 8) / 2} y={48} textAnchor="middle" fontFamily={FONT} fontSize={22} fontWeight={700} fill="#171717">
        SQL tables
      </text>
      <DataTable
        x={coursesX}
        y={coursesY}
        caption="courses"
        columns={courseCols}
        rows={[
          ["RS101", "Rocket Propulsion", "RS4550"],
          ["RS102", "Aerodynamics", "RS4560"],
        ]}
      />
      <DataTable
        x={coursesX}
        y={modulesY}
        caption="modules"
        columns={moduleCols}
        rows={[
          ["M101", "RS101", "Introduction to Rocket Propulsion"],
          ["M102", "RS101", "Fuel and Combustion"],
        ]}
      />
      <line x1={fkX} y1={modulesY} x2={fkX} y2={gapY} stroke="#171717" strokeWidth={3} />
      <line x1={fkX} y1={gapY} x2={pkX} y2={gapY} stroke="#171717" strokeWidth={3} />
      <line x1={pkX} y1={gapY} x2={pkX} y2={coursesBottom + 14} stroke="#171717" strokeWidth={3} />
      <polygon points={`${pkX},${coursesBottom} ${pkX - 7},${coursesBottom + 14} ${pkX + 7},${coursesBottom + 14}`} fill="#171717" />
      <text x={(fkX + pkX) / 2} y={gapY - 10} textAnchor="middle" fontFamily={FONT} fontSize={16} fontWeight={700} fill="#171717">
        FK → PK
      </text>

      <rect x={rightX} y={16} width={rightW} height={height - 32} rx={12} fill={RED.fill} stroke={RED.stroke} strokeWidth={3} />
      <path d={headerPath(rightX, 16, rightW, 48)} fill={RED.header} stroke={RED.stroke} strokeWidth={3} />
      <line x1={rightX} y1={64} x2={rightX + rightW} y2={64} stroke={RED.stroke} strokeWidth={3} />
      <text x={rightX + rightW / 2} y={48} textAnchor="middle" fontFamily={FONT} fontSize={22} fontWeight={700} fill="#171717">
        JSON document
      </text>
      <rect x={rightX + 28} y={92} width={rightW - 56} height={json.length * 32 + 28} fill="#fff" stroke={RED.stroke} strokeWidth={2} />
      {json.map((line, index) => {
        const indented = svgIndentedLine(line, 22);
        return (
          <text
            key={`${index}-${indented.text}`}
            x={rightX + 44 + indented.xOffset}
            y={124 + index * 32}
            fontFamily={MONO}
            fontSize={18}
            fill="#171717"
          >
            {indented.text}
          </text>
        );
      })}
    </svg>
  );
}

const ARRAY_ROUTES = [
  "GET /lab5/todos",
  "GET /lab5/todos/:id",
  "GET /lab5/todos?completed=true",
  "GET /lab5/todos/create",
  "GET /lab5/todos/:id/delete",
  "GET /lab5/todos/:id/title/:title",
  "GET /lab5/todos/:id/completed/:completed",
  "GET /lab5/todos/:id/description/:description",
];

const ARRAY_METHODS = ["fetchTodos", "createNewTodo", "removeTodo"];

function ArraysPicture() {
  const uiW = 360;
  const clientW = 250;
  const routeW = 500;
  const gapUi = 28;
  const gapHttp = 176;
  const left = 24;
  const uiX = left;
  const clientX = uiX + uiW + gapUi;
  const routeX = clientX + clientW + gapHttp;
  const width = routeX + routeW + 24;
  const routeH = boxHeight(ARRAY_ROUTES.length);
  const clientH = boxHeight(ARRAY_METHODS.length);
  const uiH = boxHeight(1);
  const top = 20;
  const contentBody = Math.max(routeH, clientH, uiH) - HEADER_H;
  const { bodyH, requestY, responseY } = bodyAndArrows(top + HEADER_H, contentBody, false);
  const boxH = HEADER_H + bodyH;
  const height = 24 + boxH + 20;
  const boxes = [
    {
      x: uiX,
      w: uiW,
      h: boxH,
      name: "WorkingWithRemoteArrays",
      lines: ["WorkingWithRemoteArrays.tsx"],
      tone: BLUE,
    },
    {
      x: clientX,
      w: clientW,
      h: boxH,
      name: "client.ts",
      lines: ARRAY_METHODS,
      tone: BLUE,
    },
    {
      x: routeX,
      w: routeW,
      h: boxH,
      name: "WorkingWithRemoteArrays.ts",
      lines: ARRAY_ROUTES,
      tone: YELLOW,
    },
  ];

  return (
    <svg
      role="img"
      viewBox={`0 0 ${width} ${height}`}
      aria-label="WorkingWithRemoteArrays calls client.ts, which requests every Lab 5 todos route"
    >
      <title>Remote arrays from the component to the routes</title>
      <Arrow x1={clientX + clientW + 8} x2={routeX - 8} y={requestY} />
      <text
        x={clientX + clientW + gapHttp / 2}
        y={requestY - 8}
        textAnchor="middle"
        fontFamily={FONT}
        fontSize={13}
        fontWeight={700}
        fill="#171717"
      >
        HTTP REQUEST
      </text>
      <Arrow x1={routeX - 8} x2={clientX + clientW + 8} y={responseY} dashed />
      <text
        x={clientX + clientW + gapHttp / 2}
        y={responseY + 18}
        textAnchor="middle"
        fontFamily={FONT}
        fontSize={13}
        fontWeight={700}
        fill="#171717"
      >
        HTTP RESPONSE
      </text>
      {boxes.map((box) => (
        <g key={box.name}>
          <rect
            x={box.x}
            y={top}
            width={box.w}
            height={box.h}
            rx={RADIUS}
            fill={box.tone.fill}
            stroke={box.tone.stroke}
            strokeWidth={3}
          />
          <path
            d={headerPath(box.x, top, box.w, HEADER_H)}
            fill={box.tone.header}
            stroke={box.tone.stroke}
            strokeWidth={3}
          />
          <line
            x1={box.x}
            y1={top + HEADER_H}
            x2={box.x + box.w}
            y2={top + HEADER_H}
            stroke={box.tone.stroke}
            strokeWidth={3}
          />
          <text
            x={box.x + box.w / 2}
            y={top + 31}
            textAnchor="middle"
            fontFamily={FONT}
            fontSize={18}
            fontWeight={700}
            fill="#171717"
          >
            {box.name}
          </text>
          {box.lines.map((line, lineIndex) => (
            <text
              key={line}
              x={box.x + 16}
              y={top + HEADER_H + 22 + lineIndex * LINE_H}
              fontFamily={MONO}
              fontSize={15}
              fill="#171717"
            >
              {line}
            </text>
          ))}
        </g>
      ))}
    </svg>
  );
}

export type StackDiagramId = keyof typeof STACKS;

export function isStackDiagram(id: string): id is StackDiagramId | "sql-vs-document" | "arrays-stack" {
  return id === "sql-vs-document" || id === "arrays-stack" || Object.prototype.hasOwnProperty.call(STACKS, id);
}

export function StackDiagram({ id, focus }: { id: string; focus?: LectureDiagramFocus }) {
  if (id === "sql-vs-document") return <SqlVsDocument />;
  if (id === "arrays-stack") return <ArraysPicture />;
  const spec = STACKS[id];
  if (!spec) return null;
  return (
    <Flow
      title={spec.title}
      boxes={spec.boxes}
      boxWidth={spec.boxWidth}
      large={spec.large}
      focus={focus}
      gap={spec.gap}
      contentPad={spec.contentPad}
    />
  );
}

export const STACK_DIAGRAM_IDS = ["sql-vs-document", "arrays-stack", ...Object.keys(STACKS)];

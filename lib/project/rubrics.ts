import type { ProjectOption } from "./types";

/**
 * Final project rubrics (Fall 2026), 100 points each.
 *
 * Built from the requirement Google Docs (ported to /project/{option}):
 *   - "WD KANBAS QUIZZES PROJECT REQUIREMENTS"
 *   - "WD PIAZZA PROJECT" (Kambaz Pazza)
 *   - "WebDev Final Project - Requirements" (Open-Ended)
 * and modeled on Jose's prior rubrics: the SP25 "WD KAMBAZ QUIZZES PROJECT
 * CHECKLIST" and "WD MINI PIAZZA PROJECT CHECKLIST" forms (one line per
 * demoable behavior, grouped by screen) and the "PROJECT RUBRIC CS4550 /
 * CS5610" tabs of "WDSU1 23 Project Rubrics and Grading" (open-ended:
 * sections per page, look and feel per page, roles, data model, styling).
 *
 * Item ids are stable: staff checks are stored by id. Rename text freely,
 * but change an id only if the requirement itself changes.
 */
export type RubricItemDef = { id: string; text: string; points: number };
export type RubricSectionDef = { id: string; title: string; items: RubricItemDef[] };
export type RubricDef = { option: ProjectOption; sections: RubricSectionDef[] };

export const QUIZZES_RUBRIC: RubricDef = {
  option: "quizzes",
  sections: [
    {
      id: "auth",
      title: "Authentication, roles and courses per user",
      items: [
        { id: "signup", text: "Users can sign up; a new user is signed in and sent to their profile", points: 2 },
        { id: "signin", text: "Users can sign in; several users can be signed in at the same time", points: 1 },
        { id: "profile", text: "Users can edit their profile information", points: 1 },
        { id: "dashboard", text: "Dashboard shows only the signed-in user's courses (faculty: created; students: enrolled)", points: 2 },
        { id: "enroll", text: "Students can enroll in a course", points: 1 },
        { id: "roles", text: "Only faculty can create, edit, publish, preview and delete quizzes", points: 1 },
      ],
    },
    {
      id: "list",
      title: "Quiz List screen",
      items: [
        { id: "per-course", text: "Quizzes link in the course navigation lists the current course's quizzes; another course shows different quizzes", points: 2 },
        { id: "empty", text: "Empty by default, with a message to click + Quiz", points: 1 },
        { id: "add", text: "+ Quiz creates a quiz with a default name and opens Quiz Details (or the Details Editor)", points: 2 },
        { id: "menu-edit-delete", text: "Context menu (3 dots): Edit opens Quiz Details; Delete removes the quiz and stays on the list", points: 2 },
        { id: "menu-publish", text: "Context menu: Publish / Unpublish toggles", points: 1 },
        { id: "publish-icon", text: "Quizzes are unpublished (🚫) by default; clicking the icon publishes (✅); students only see published quizzes", points: 2 },
        { id: "title-link", text: "Clicking a quiz title opens Quiz Details", points: 1 },
        { id: "availability", text: "Availability under the title: Closed / Available / Not available until <date>", points: 2 },
        { id: "meta", text: "Due date, points and number of questions under the title", points: 1 },
        { id: "student-score", text: "Students see their score from the last attempt", points: 1 },
      ],
    },
    {
      id: "details",
      title: "Quiz Details screen",
      items: [
        { id: "summary", text: "Faculty see a summary of the quiz properties (type, points, group, shuffle, time limit, attempts, show answers, access code, one question at a time, webcam, lock, due / available / until)", points: 3 },
        { id: "points-sum", text: "Points is the sum of the points of all questions", points: 1 },
        { id: "preview-btn", text: "Preview button opens Quiz Preview", points: 1 },
        { id: "edit-btn", text: "Edit button opens the Quiz Editor", points: 1 },
        { id: "start-btn", text: "Students get a Start Quiz button", points: 2 },
      ],
    },
    {
      id: "editor",
      title: "Quiz Details Editor",
      items: [
        { id: "tabs", text: "Details (default) and Questions tabs navigate to the right editor", points: 2 },
        { id: "current-values", text: "Form shows the quiz's current values", points: 1 },
        { id: "title-desc", text: "Edit Title (input) and Description (WYSIWYG)", points: 2 },
        { id: "type-group", text: "Quiz Type, Assignment Group, Shuffle Answers and Time Limit are editable and persist", points: 2 },
        { id: "attempts", text: "Multiple Attempts and How Many Attempts are editable and persist", points: 2 },
        { id: "options", text: "Show Correct Answers, Access Code, One Question at a Time, Webcam Required, Lock Questions are editable and persist", points: 2 },
        { id: "dates", text: "Due, Available and Until dates are editable (date inputs) and persist", points: 2 },
        { id: "save-buttons", text: "Save → Quiz Details; Save & Publish → Quiz List (published); Cancel → Quiz List without saving", points: 2 },
      ],
    },
    {
      id: "questions",
      title: "Quiz Questions Editor",
      items: [
        { id: "list", text: "Lists the quiz's questions; empty for a new quiz", points: 1 },
        { id: "new", text: "New Question adds a question at the bottom, multiple choice by default, in edit mode", points: 2 },
        { id: "edit-type", text: "Edit puts a question in edit mode; a dropdown picks the question type", points: 2 },
        { id: "total", text: "Quiz points update to the sum of the question points", points: 1 },
        { id: "save-cancel", text: "Cancel discards edits; Save saves without publishing", points: 2 },
        { id: "mc-fields", text: "Multiple choice: title, points, question (WYSIWYG)", points: 2 },
        { id: "mc-choices", text: "Multiple choice: add / remove choices; a radio button marks the one correct choice", points: 3 },
        { id: "mc-buttons", text: "Multiple choice: Cancel and Save / Update Question work", points: 1 },
        { id: "tf", text: "True / false: title, points, question, correct answer; Cancel and Save work", points: 3 },
        { id: "fib-fields", text: "Fill in the blank: title, points, question (WYSIWYG)", points: 1 },
        { id: "fib-answers", text: "Fill in the blank: add / remove several possible correct answers; case-insensitive match", points: 3 },
        { id: "fib-buttons", text: "Fill in the blank: Cancel and Save / Update Question work", points: 1 },
      ],
    },
    {
      id: "taking",
      title: "Quiz Preview and taking a quiz",
      items: [
        { id: "render", text: "All questions display (one at a time optional), each rendered for its type", points: 3 },
        { id: "submit-score", text: "Questions can be answered; submitting grades the quiz and shows the final score", points: 3 },
        { id: "right-wrong", text: "Results show which answers were right and wrong", points: 2 },
        { id: "preview", text: "Faculty Preview works like a student attempt and has an Edit Quiz button to the editor", points: 2 },
        { id: "published-only", text: "Students can only take published quizzes", points: 2 },
      ],
    },
    {
      id: "attempts",
      title: "Persist student answers and attempts",
      items: [
        { id: "stored", text: "Answers and score are stored per student in the database", points: 3 },
        { id: "review", text: "A student can come back and see when they took the quiz, their score and their last answers", points: 3 },
        { id: "marks", text: "Review marks correct answers green / ✓ and wrong answers red / ✗", points: 2 },
        { id: "locked", text: "Students can't change the answers of a submitted attempt", points: 2 },
        { id: "limit", text: "Retakes allowed up to How Many Attempts when Multiple Attempts is on; blocked after that", points: 3 },
        { id: "separate", text: "Only the last attempt is shown; other students' answers are stored separately", points: 2 },
      ],
    },
    {
      id: "deploy",
      title: "Deployment and repositories",
      items: [
        { id: "deployed", text: "Client deployed (e.g. Vercel) and working with the deployed server and MongoDB Atlas", points: 3 },
        { id: "repos", text: "Public frontend and backend GitHub repositories with a README listing the team", points: 2 },
      ],
    },
  ],
};

export const PAZZA_RUBRIC: RubricDef = {
  option: "pazza",
  sections: [
    {
      id: "nav",
      title: "Pazza in Kambaz and the navigation bar",
      items: [
        { id: "cns-link", text: "Pazza in the Course Navigation Sidebar opens the Q&A screen (the default screen)", points: 2 },
        { id: "fixed-bar", text: "Fixed Pazza navigation bar with logo and the current course's name", points: 2 },
        { id: "per-course", text: "Each course has its own Pazza (posts, answers, folders, users)", points: 2 },
        { id: "tabs", text: "Q&A and Manage Class tabs, highlighted when active", points: 2 },
        { id: "user", text: "Shows the signed-in user's name; what users can see and do depends on their role", points: 2 },
      ],
    },
    {
      id: "folders",
      title: "Folder filters",
      items: [
        { id: "bar", text: "Fixed folder bar lists the course folders (hw1, hw2, …, office_hours)", points: 2 },
        { id: "filter", text: "Clicking a folder filters the list of posts (one folder at a time)", points: 3 },
        { id: "highlight", text: "The selected folder is highlighted", points: 1 },
      ],
    },
    {
      id: "lops",
      title: "List of Posts sidebar",
      items: [
        { id: "toggle", text: "Toggle button hides / shows the sidebar; the triangle points the right way", points: 2 },
        { id: "new-post", text: "New Post button opens the New Post screen", points: 1 },
        { id: "search", text: "Search field filters posts by their text", points: 3 },
        { id: "visible", text: "Lists only posts the signed-in user is allowed to see", points: 2 },
        { id: "order", text: "Newest posts first", points: 1 },
        { id: "post-summary", text: "Each post shows its summary in bold, student or instructor, the first lines and the time", points: 3 },
        { id: "groups", text: "Collapsible groups: Today, Yesterday, Last Week, then one per week (Mon–Sun date range)", points: 4 },
      ],
    },
    {
      id: "new-post",
      title: "Posting new questions and notes",
      items: [
        { id: "type", text: "Question / Note tabs (Question by default)", points: 2 },
        { id: "post-to", text: "Post to Entire Class (default) or chosen students / instructors; only they see the post", points: 4 },
        { id: "folders", text: "Pick one or more folders (at least one required)", points: 3 },
        { id: "summary", text: "Summary is required, at most 100 characters", points: 2 },
        { id: "details", text: "Details uses a rich text editor and is required", points: 3 },
        { id: "create", text: "Post My Question / Note creates the post, adds and highlights it in the list and opens it", points: 3 },
        { id: "cancel", text: "Cancel discards the post and returns to Class at a Glance", points: 1 },
        { id: "validation", text: "Missing required fields show a message", points: 2 },
      ],
    },
    {
      id: "post",
      title: "Viewing posts and answers",
      items: [
        { id: "open", text: "Clicking a post shows it in the Post screen and highlights it in the list", points: 2 },
        { id: "meta", text: "Post shows views, folder and author", points: 2 },
        { id: "edit-delete", text: "Instructors and the author can edit and delete the post (Edit button and Actions menu); changes persist", points: 4 },
        { id: "student-answers", text: "Student's Answers: author, time, edit / delete for instructors and the author", points: 3 },
        { id: "student-answer-post", text: "A student can post an answer in a rich text editor", points: 2 },
        { id: "instructor-answers", text: "Instructor's Answers: author, time, edit / delete for instructors", points: 3 },
        { id: "instructor-answer-post", text: "An instructor can post an answer in a rich text editor", points: 2 },
      ],
    },
    {
      id: "followups",
      title: "Follow-up discussions",
      items: [
        { id: "start", text: "Start a new follow-up discussion", points: 2 },
        { id: "meta", text: "Each discussion shows author, time and text", points: 2 },
        { id: "resolved", text: "Resolved / Unresolved toggle", points: 2 },
        { id: "edit-delete", text: "Instructors and the author can edit and delete a discussion", points: 2 },
        { id: "replies", text: "Reply to a discussion and to replies (nested), each with author, time and text", points: 3 },
        { id: "reply-edit", text: "Instructors and the author can edit and delete a reply", points: 1 },
      ],
    },
    {
      id: "glance",
      title: "Class at a Glance",
      items: [
        { id: "default", text: "Shown when no post is selected", points: 1 },
        { id: "unread", text: "Unread and unanswered post counts", points: 2 },
        { id: "totals", text: "Total posts, instructor responses and student responses", points: 2 },
        { id: "enrolled", text: "Number of students enrolled", points: 1 },
      ],
    },
    {
      id: "manage",
      title: "Manage Class and folders",
      items: [
        { id: "instructor-only", text: "Only instructors see Manage Class; its URL is protected", points: 2 },
        { id: "default-folders", text: "Manage Folders shows the default folders", points: 1 },
        { id: "add", text: "Add a folder; the list updates right away and persists", points: 2 },
        { id: "delete", text: "Delete selected folders", points: 1 },
        { id: "rename", text: "Edit a folder name with Save / Cancel", points: 2 },
      ],
    },
    {
      id: "general",
      title: "General, deployment and repositories",
      items: [
        { id: "forms", text: "Labeled fields with placeholders and suitable input types; selected tabs / folders / posts highlighted", points: 1 },
        { id: "persist", text: "Everything persists across refresh and sign out / sign in", points: 1 },
        { id: "deployed", text: "Deployed client, server and MongoDB Atlas working; public frontend and backend repositories", points: 2 },
      ],
    },
  ],
};

export const OPEN_ENDED_RUBRIC: RubricDef = {
  option: "open-ended",
  sections: [
    {
      id: "home",
      title: "Home page",
      items: [
        { id: "route", text: "Mapped to / or /home and is the first page", points: 2 },
        { id: "anonymous", text: "Dynamic generic content for anonymous users (latest data)", points: 2 },
        { id: "signed-in", text: "Dynamic content specific to the signed-in user", points: 2 },
        { id: "look", text: "Clear what the site is about; polished look and feel", points: 2 },
      ],
    },
    {
      id: "profile",
      title: "Profile page",
      items: [
        { id: "edit", text: "Users can change their personal information and see their private details", points: 3 },
        { id: "public", text: "/profile/{id} is visible to others (including anonymous) and hides private information", points: 3 },
        { id: "route", text: "/profile shows the signed-in user's profile", points: 1 },
        { id: "related", text: "Grouped lists of related data with links (following, followers, bookmarks, reviews, content)", points: 4 },
        { id: "look", text: "Look and feel", points: 1 },
      ],
    },
    {
      id: "search",
      title: "Search / results page",
      items: [
        { id: "form", text: "Form searches a remote API (not your own API)", points: 3 },
        { id: "results", text: "Summarized results from the remote API", points: 3 },
        { id: "details-link", text: "Each result links to its details page", points: 2 },
        { id: "routes", text: "/search and /search/{criteria} (or ?criteria=); reloading shows the same results", points: 3 },
        { id: "look", text: "Look and feel", points: 1 },
      ],
    },
    {
      id: "details",
      title: "Details page",
      items: [
        { id: "remote", text: "Gets details from the remote API by an id from the results", points: 3 },
        { id: "local", text: "Shows related data from the local database (e.g. reviews)", points: 3 },
        { id: "links", text: "Links to related data and users' profiles", points: 2 },
        { id: "route", text: "Mapped to /details/{id} (or ?identifier=)", points: 1 },
        { id: "look", text: "Look and feel", points: 1 },
      ],
    },
    {
      id: "login",
      title: "Login / register",
      items: [
        { id: "register", text: "Register a new account", points: 2 },
        { id: "role", text: "Choose a role when registering (or an admin page sets roles)", points: 2 },
        { id: "login", text: "Log in, log out, and the session is kept on reload", points: 2 },
        { id: "protected", text: "At least one page requires login; all others work without logging in", points: 2 },
        { id: "adapt", text: "Home and Profile adapt to logged in vs. anonymous", points: 2 },
        { id: "force", text: "Login is forced only when identity is needed (like, review, follow…)", points: 2 },
      ],
    },
    {
      id: "roles",
      title: "User roles",
      items: [
        { id: "differ", text: "At least 2 roles (3 for graduate students) that differ in at least one use case", points: 4 },
        { id: "ui", text: "Navigation and pages adapt to the user's role", points: 2 },
        { id: "anonymous", text: "Useful functionality for anonymous users", points: 2 },
      ],
    },
    {
      id: "data",
      title: "Data model and database",
      items: [
        { id: "domain", text: "At least 2 domain object models (3 for graduate students)", points: 3 },
        { id: "users", text: "At least 2 user models with distinct attributes (3 for graduate students)", points: 3 },
        { id: "one-many", text: "One-to-many relationship (2 for graduate students)", points: 2 },
        { id: "many-many", text: "Many-to-many relationship (2 for graduate students)", points: 2 },
        { id: "crud", text: "Data models provide create, read (one / all / predicate), update and delete", points: 2 },
        { id: "uml", text: "UML class diagram on the repository wiki page Design", points: 2 },
      ],
    },
    {
      id: "services",
      title: "Web services and architecture",
      items: [
        { id: "rest", text: "RESTful URLs that capture entity relationships, with path / query parameters and HTTP verbs", points: 3 },
        { id: "models", text: "Services use the data models and live in separate files", points: 2 },
        { id: "client", text: "Client-side routing, state kept in the URL, centralized web service client", points: 3 },
      ],
    },
    {
      id: "api",
      title: "External Web API integration",
      items: [
        { id: "bookmark", text: "Users can bookmark / save external API content, stored in the local database and shown on profiles", points: 4 },
      ],
    },
    {
      id: "styling",
      title: "Styling and user experience",
      items: [
        { id: "responsive", text: "Responsive at any width; no unintended overlap, wrapping or scrollbars", points: 3 },
        { id: "spacing", text: "Padding, margins, justification and date / number formatting", points: 2 },
        { id: "navigation", text: "Clear navigation; signed-in user, home, profile and errors clearly marked", points: 2 },
        { id: "consistent", text: "Consistent, professional look with good contrast, labels and placeholders", points: 2 },
        { id: "privacy", text: "Privacy policy available on first visit and later", points: 1 },
      ],
    },
    {
      id: "deploy",
      title: "Deployment and repositories",
      items: [
        { id: "deployed", text: "Deployed client and server working with the database; public frontend and backend repositories", points: 2 },
      ],
    },
  ],
};

export const PROJECT_RUBRICS: Record<ProjectOption, RubricDef> = {
  quizzes: QUIZZES_RUBRIC,
  pazza: PAZZA_RUBRIC,
  "open-ended": OPEN_ENDED_RUBRIC,
};

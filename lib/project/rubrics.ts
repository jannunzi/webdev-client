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
 * Rule (Jose, Dec 3 10:09 PM): every item must be explicitly spelled out in
 * the book's requirements page (identical to the Google Doc). Nothing
 * inferred, implied, optional, "not required" or "ignore".
 *
 * Item ids are stable: staff checks are stored by id. Rename text freely,
 * but change an id only if the requirement itself changes.
 */
export type RubricItemDef = {
  id: string;
  text: string;
  points: number;
  /** Book section (heading on /project/{option}) the item comes from, when it differs from the section's. */
  cite?: string;
};
export type RubricSectionDef = {
  id: string;
  title: string;
  /** Book section heading(s) on /project/{option} that spell out these items. */
  cite: string;
  items: RubricItemDef[];
};
export type RubricDef = { option: ProjectOption; sections: RubricSectionDef[] };

type Item = RubricItemDef;
function i(id: string, points: number, text: string, cite?: string): Item {
  return cite ? { id, points, text, cite } : { id, points, text };
}

export const QUIZZES_RUBRIC: RubricDef = {
  option: "quizzes",
  sections: [
    {
      id: "auth",
      title: "Authentication and Authorization",
      cite: "Authentication and Authorization",
      items: [
        i("signup-signin-profile", 2, "Multiple, simultaneous users can sign up, sign in, and use their profile"),
        i("two-roles", 1, "Two types of users: Faculty and Student (e.g. chosen with a checkbox or dropdown at sign up)"),
        i("student-limits", 2, "Students can only view the list of quizzes, take a quiz, and view the quiz's final grade; only Faculty create, edit, preview, and delete quizzes"),
      ],
    },
    {
      id: "courses",
      title: "Courses per User",
      cite: "Courses per User",
      items: [
        i("dashboard", 2, "Dashboard: Faculty only see the courses they created; Students only see the courses they are enrolled in"),
        i("enroll", 2, "Students have a way to enroll in a course"),
        i("edit-content", 1, "Faculty can edit the content in a course; Students can not"),
      ],
    },
    {
      id: "list",
      title: "Quiz List screen",
      cite: "Quiz List Screen › Quizzes screen Requirements",
      items: [
        i("per-course", 2, "Quizzes screen displays the quizzes for the current course; a different course shows a different list"),
        i("empty", 1, "Empty by default, with a message to click Add Quiz (+ Quiz)"),
        i("add", 2, "+ Quiz creates a quiz with a default name and navigates to Quiz Details (or the Quiz Details Editor)"),
        i("menu-edit", 1, "Context menu (3 dots) Edit navigates to Quiz Details"),
        i("menu-delete", 1, "Context menu Delete removes the quiz and stays on the Quiz List"),
        i("menu-publish", 1, "Context menu Publish publishes the quiz and becomes Unpublish"),
        i("menu-sort", 1, "Context menu Sort sorts by name, due date, or available date"),
        i("unpublished-default", 1, "Quizzes are unpublished (🚫) and unavailable to students by default"),
        i("publish-icon", 1, "Clicking 🚫 publishes the quiz, makes it available to students, and shows ✅"),
        i("title-link", 1, "Clicking the quiz title navigates to Quiz Details"),
        i("availability", 2, "Availability under the title: Closed / Available / Not available until <AVAILABLE DATE>"),
        i("meta", 1, "Due date, points, and number of questions under the title"),
        i("score", 1, "Students see their score from the last attempt"),
      ],
    },
    {
      id: "details",
      title: "Quiz Details screen",
      cite: "Quiz Details Screen › Quizzes Details Screen Requirements",
      items: [
        i("summary", 3, "Faculty see a summary of the quiz properties: Quiz Type, Points, Assignment Group, Shuffle Answers, Time Limit, Multiple Attempts, How Many Attempts, Show Correct Answers, Access Code, One Question at a Time, Webcam Required, Lock Questions After Answering, Due, Available, and Until dates"),
        i("points-sum", 1, "Points is the sum of the points of all questions in the quiz"),
        i("preview", 1, "Preview button navigates to Quiz Preview"),
        i("edit", 1, "Edit button navigates to the Quiz Editor"),
        i("start", 2, "Students get a button to start the quiz"),
      ],
    },
    {
      id: "editor",
      title: "Quiz Details Editor",
      cite: "Quiz Details Editor screen",
      items: [
        i("tabs", 2, "Two tabs, Details (default) and Questions, navigating to the Details Editor and the Questions Editor"),
        i("title-description", 2, "Edit Title (input text) and Description (WYSIWYG)"),
        i("type-group-shuffle-time", 2, "Edit Quiz Type, Assignment Group, Shuffle Answers, and Time Limit"),
        i("attempts-answers-code", 2, "Edit Multiple Attempts, Show Correct Answers, and Access Code"),
        i("one-webcam-lock", 2, "Edit One Question at a Time, Webcam Required, and Lock Questions After Answering"),
        i("dates", 2, "Edit Due, Available, and Until dates"),
        i("buttons", 2, "Save saves and navigates to Quiz Details; Save and Publish saves, publishes, and navigates to the Quiz List; Cancel does not save and navigates to the Quiz List"),
      ],
    },
    {
      id: "questions",
      title: "Quiz Questions Editor",
      cite: "Quiz Questions Editor screen",
      items: [
        i("list", 1, "Displays the quiz's questions; initially empty"),
        i("new", 1, "New Question adds a question at the bottom; multiple choice is the default"),
        i("edit-mode", 1, "New questions show in edit preview mode; Edit puts a question in edit mode"),
        i("types", 2, "Dropdown chooses the question type: True/false, Multiple choice, Fill in the blank"),
        i("points", 1, "Points shows the sum of the points of all questions"),
        i("cancel-save", 2, "Cancel dismisses the edits; Save saves them without publishing the quiz"),
        i("mc-fields", 2, "Multiple choice: Title (input), Points (number), Question (WYSIWYG)", "Multiple Choice Question Editor (default)"),
        i("mc-choices", 4, "Multiple choice: add / remove any number of choices; a radio button selects the single correct choice", "Multiple Choice Question Editor (default)"),
        i("mc-buttons", 1, "Multiple choice: Cancel discards; Save / Update Question saves", "Multiple Choice Question Editor (default)"),
        i("tf", 3, "True/false: Title, Points, Question (WYSIWYG), the correct answer (checkbox or radio buttons), Cancel and Save / Update Question", "True/False Question Editor"),
        i("fib-fields", 1, "Fill in the blank: Title, Points, Question (WYSIWYG)", "Fill in the Blank Question Editor"),
        i("fib-answers", 4, "Fill in the blank: add / remove any number of possible correct answers; answers can be case insensitive", "Fill in the Blank Question Editor"),
        i("fib-buttons", 1, "Fill in the blank: Cancel discards; Save / Update Question saves", "Fill in the Blank Question Editor"),
      ],
    },
    {
      id: "preview",
      title: "Quiz Preview",
      cite: "Quiz Preview screen",
      items: [
        i("answer", 4, "Faculty see the quiz as students would and can answer it"),
        i("results", 4, "After a preview, Faculty see the questions they got wrong and the final score"),
        i("edit-quiz", 2, "Faculty can't edit while previewing; an Edit Quiz button navigates to the Quiz Questions Editor"),
      ],
    },
    {
      id: "attempts",
      title: "Persist Student Quiz Answers and Scores",
      cite: "Persist Student Quiz Answers and Scores",
      items: [
        i("take", 4, "Students can't edit a quiz but can take it as many times as How Many Attempts allows when Multiple Attempts is on"),
        i("stored", 4, "Answers are stored per student: a student can come back and see when they took the quiz, their score, and what they answered last time"),
        i("marks", 2, "Correct answers are green or ✓, incorrect answers red or ✗"),
        i("locked", 2, "Students can't change the answers of a quiz they already took"),
        i("exhausted", 2, "Once the attempts are used up, the student can't take the quiz again"),
        i("last-only", 2, "Students only see the answers and score of their last attempt"),
        i("separate", 2, "Each student's answers are stored separately from other students'"),
      ],
    },
  ],
};

export const PAZZA_RUBRIC: RubricDef = {
  option: "pazza",
  sections: [
    {
      id: "qas",
      title: "Questions and Answers Screen",
      cite: "Questions and Answers Screen (Q&AS)",
      items: [
        i("open", 2, "Clicking Pazza in the Courses Navigation Sidebar reveals the Q&A screen, the default Pazza screen"),
        i("fixed-bar", 1, "Fixed Pazza Navigation Bar at the top of all screens that does not scroll"),
        i("logo-course", 1, "Navigation bar shows the application logo and the current course's name (or number)"),
        i("per-course", 2, "Each course has its own Pazza: a different course shows different questions, answers, users, and folders"),
        i("tabs", 2, "Q&A and Manage Class tabs that highlight when their screen is displayed"),
        i("user", 2, "Shows the name of the actual signed-in user; Pazza behaves according to the user (role, visible posts)"),
        i("folder-filters", 2, "Fixed Folder Filters below the bar: one folder at a time filters the List of Posts; the selected folder is highlighted"),
      ],
    },
    {
      id: "lops",
      title: "List of Posts Sidebar",
      cite: "List of Posts Sidebar",
      items: [
        i("toggle", 2, "Toggle button hides and shows the sidebar; its triangle points right when hidden and left when shown"),
        i("new-post", 1, "New Post button reveals the New Post screen"),
        i("search", 2, "Typing in the Search Posts field filters the List of Posts"),
        i("visible", 2, "Lists the posts visible to the signed-in user"),
        i("order", 1, "Reverse chronological order (newest first)"),
        i("post-display", 3, "Each post shows its title / summary in bold, whether a student or instructor created it, the first 1 to 4 lines, and the time created"),
        i("groups", 3, "Accordion groups that hide / show their posts: Today, Yesterday, Last Week"),
        i("weeks", 2, "Further groups per week, named by the week's date range (e.g. 1/7 - 1/13)"),
      ],
    },
    {
      id: "new-post",
      title: "Posting New Questions or Notes",
      cite: "Post Screen › Posting New Questions or Notes",
      items: [
        i("type", 2, "Post Type tabs: Question (default) and Note"),
        i("post-to", 1, "Post To: Entire Class (default) or Individual Students / Instructors"),
        i("individuals", 3, "Individual selection: Instructors first, then every user in the course, any number; only selected users see the post"),
        i("folders", 2, "Select one or more folders; at least one is required"),
        i("manage-link", 1, "Manage and reorder folders navigates to Manage Folders"),
        i("summary", 2, "Summary is required, at most 100 characters"),
        i("details", 3, "Details uses an existing rich text editor component and is required"),
        i("create", 3, "Post My Question / Post My Note creates the post, shows and highlights it in the list, and shows it on the right"),
        i("cancel", 1, "Cancel discards the post and returns to Class at a Glance"),
        i("validation", 2, "Missing required fields show an alert, dialog, or message"),
      ],
    },
    {
      id: "view",
      title: "Viewing and Replying to Posts",
      cite: "Post Screen › Viewing and Replying to Posts",
      items: [
        i("open", 2, "The selected post shows in the Post screen and is highlighted in the list"),
        i("meta", 3, "The post shows how many viewed it, its folder, and who created it"),
        i("edit-delete", 3, "Edit button and Actions dropdown (Edit / Delete) only for instructors and the post's author"),
        i("student-answers", 3, "Student's Answers section: author, timestamp, Edit and Actions (Edit / Delete) for instructors and the author"),
        i("student-answer", 2, "A student can answer an unanswered question in a WYSIWYG editor"),
        i("instructor-answers", 3, "Instructor's Answers section: author, timestamp, Edit and Actions (Edit / Delete) for instructors"),
        i("instructor-answer", 2, "An instructor can answer an unanswered question in a WYSIWYG editor"),
      ],
    },
    {
      id: "followups",
      title: "Follow up Discussions",
      cite: "Post Screen › Viewing and Replying to Posts (Follow up Discussion)",
      items: [
        i("start", 2, "Field to start a new follow-up discussion"),
        i("meta", 2, "Each discussion shows its author, timestamp, and text"),
        i("resolved", 2, "Resolved / Unresolved buttons"),
        i("actions", 2, "Actions dropdown to Edit / Delete a discussion, for instructors and the author"),
        i("replies", 2, "Reply field; replies show author, timestamp, and text"),
        i("reply-actions", 2, "Replies have Edit / Delete for instructors and the author, and can be replied to"),
      ],
    },
    {
      id: "glance",
      title: "Class at a Glance",
      cite: "Post Screen › Class at a Glance Screen",
      items: [
        i("default", 1, "Shown when no post is selected"),
        i("unread-unanswered", 2, "Number of unread posts and of unanswered posts"),
        i("totals", 2, "Total posts, instructor responses, and student responses"),
        i("enrolled", 1, "Number of students enrolled"),
      ],
    },
    {
      id: "manage",
      title: "Manage Class and Manage Folders",
      cite: "Manage Class Screen (MCS) › Manage Folders Screen (MFS)",
      items: [
        i("instructors-only", 2, "Only instructors see and click Manage Class; the Manage Class URL is protected"),
        i("folders-tab", 1, "Manage Folders tab reveals the Manage Folders screen"),
        i("defaults", 1, "Default folders: hw1, hw2, hw3, …, project, exam, logistics, other, office_hours"),
        i("add", 2, "Add Folder adds a folder; the list updates immediately and persists after refresh"),
        i("delete", 2, "Delete selected folders"),
        i("rename", 2, "Edit replaces the name with an input and Save / Cancel; Save keeps the new name, Cancel restores the old one"),
      ],
    },
    {
      id: "general",
      title: "General Requirements",
      cite: "General Requirements",
      items: [
        i("labels", 1, "All fields clearly labeled; placeholders on inputs and textareas"),
        i("input-types", 1, "Input types fit the data (date, number, email, textarea, single / multiple select)"),
        i("highlight", 2, "The selected tab, folder, or post is highlighted"),
        i("persist", 2, "All settings, selections, and data persist across logout and login"),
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
      cite: "Page Requirements › Home page requirements",
      items: [
        i("route", 1, "Mapped to / or /home"),
        i("first", 1, "First page when visiting the website"),
        i("anonymous", 2, "Generic, dynamic content (latest data) for anonymous users"),
        i("signed-in", 2, "Specific, dynamic content for the logged-in user"),
        i("clear-polished", 2, "Clear what the site is about; looks polished and finished"),
      ],
    },
    {
      id: "profile",
      title: "Profile page",
      cite: "Page Requirements › Profile page requirements",
      items: [
        i("edit", 2, "Users can change their personal information and see their own sensitive information"),
        i("public", 1, "Accessible to other users, including anonymous users"),
        i("private", 2, "Hides personal / private information from others"),
        i("route-self", 1, "/profile shows the logged-in user's profile"),
        i("route-other", 1, "/profile/{profileId} shows someone else's profile"),
        i("groups", 1, "Related data grouped (e.g. Following, Followers, Reviews, Favorites)"),
        i("related", 3, "Lists snippets and links to all data related to the user (followed users, bookmarks, content they created)"),
      ],
    },
    {
      id: "search",
      title: "Search / Search Results page",
      cite: "Page Requirements › Search/Search Results page requirements",
      items: [
        i("form", 3, "Form to search a remote API, not your own API"),
        i("results", 3, "Summarized list of results from the remote API, not the local database"),
        i("details-link", 2, "Link / button to the details page"),
        i("routes", 2, "/search with no search; /search/{criteria} or /search?criteria={criteria} after a search"),
      ],
    },
    {
      id: "details",
      title: "Details page",
      cite: "Page Requirements › Details page requirements",
      items: [
        i("remote", 3, "Retrieves details from the remote API by a unique identifier from the search results"),
        i("local", 2, "Shows additional related data from the local database"),
        i("links", 2, "Links to related data / users"),
        i("route", 2, "Mapped to /details/{id} or /details?identifier={id}"),
      ],
    },
    {
      id: "login",
      title: "Login / Register page",
      cite: "Page Requirements › Login/Register page requirements; User requirements",
      items: [
        i("register", 2, "Users can register and create a new account"),
        i("role", 1, "Users choose their role(s) (at sign up, or an admin page)"),
        i("login-logout", 2, "Users can log in, identify themselves, and log out", "Login/Register page requirements; User requirements"),
        i("protected", 2, "At least one page requires login; all other pages work without logging in"),
        i("adapt", 2, "Home and Profile adapt to whether the user is logged in"),
        i("force", 2, "Login is forced only when identity is required"),
        i("route", 1, "/login (and /register if separate)"),
      ],
    },
    {
      id: "roles",
      title: "User roles",
      cite: "User requirements › User Roles; Anonymous User Requirements; End User Roles Requirements",
      items: [
        i("count", 3, "At least 2 user roles (3 for graduate students)"),
        i("adapt", 3, "Navigation and interface adapt to the user's role (hide links, pages, functionality)"),
        i("anonymous", 2, "Some functionality for anonymous users"),
      ],
    },
    {
      id: "styling",
      title: "Styling and user experience",
      cite: "Styling Requirements",
      items: [
        i("responsive", 2, "Responsive at any width: no unintended overlap, wrapping, or scrollbars; embedded scrollbars avoided", "Responsive design requirements"),
        i("css-library", 1, "Uses a CSS library (e.g. Bootstrap)", "CSS libraries"),
        i("padding-margin", 1, "Padding and margins so content isn't flush or crowded", "White spacing"),
        i("justification", 1, "Text left justified, numbers right justified, currency and dates properly formatted", "White spacing"),
        i("navigation", 1, "Clear navigation, including back to the parent page", "Navigation requirements"),
        i("contrast", 1, "Foreground / background contrast for reading", "Contrast requirements"),
        i("labels", 1, "All content labeled; all form elements have placeholders", "Labels requirements"),
        i("look", 1, "Professional, polished, finished look", "Look and feel requirements"),
        i("consistency", 1, "Consistent colors, fonts, sizes, spacing, and formatting", "Consistency requirements"),
        i("marked", 1, "Master / detail navigation, logged-in user, home, and profile clearly marked", "User experience requirements"),
        i("click-areas", 1, "Large click areas; clicking labels toggles / focuses their input", "User experience requirements"),
        i("errors", 1, "Errors clearly marked, with ways to fix them", "User experience requirements"),
        i("urls", 1, "Meaningful URLs", "User experience requirements"),
        i("privacy", 1, "Privacy policy shown on first visit and easy to find later", "User experience requirements"),
      ],
    },
    {
      id: "architecture",
      title: "Architecture",
      cite: "Architectural requirements",
      items: [
        i("namespacing", 1, "Modules / classes avoid global variables and functions"),
        i("dynamic-loading", 1, "Content loads dynamically with client-side routing (no full page reloads)"),
        i("components", 1, "Components / controllers handle user events and provide data to views"),
        i("state-url", 1, "State encoded in the URL: reloading shows the same content (e.g. the same search results)"),
        i("service-client", 1, "Web service access centralized in shared services"),
        i("file-structure", 1, "Consistent file structure as in class and the assignments"),
      ],
    },
    {
      id: "services",
      title: "Web services",
      cite: "Web Service Requirements",
      items: [
        i("urls", 1, "URLs capture the relationships between entities"),
        i("params", 1, "Path and query parameters used appropriately"),
        i("verbs", 1, "HTTP methods for create, read, update, and delete"),
        i("model", 1, "Web services use a model to access the data"),
        i("files", 1, "Web services in separate files as needed"),
        i("promises", 1, "Promises used where necessary"),
      ],
    },
    {
      id: "database",
      title: "Database and data model",
      cite: "Database Requirements",
      items: [
        i("crud", 3, "Data model API: create, read one, read all, read by predicate, update, delete", "Data model requirements"),
        i("domain", 2, "At least 2 domain object models (3 for graduate students)", "Data model complexity requirements"),
        i("users", 2, "At least 2 user models, each with at least one distinct attribute (3 for graduate students)", "Data model complexity requirements"),
        i("one-many", 1, "At least 1 one-to-many relationship (2 for graduate students)", "Data model complexity requirements"),
        i("many-many", 1, "At least 1 many-to-many relationship (2 for graduate students)", "Data model complexity requirements"),
        i("uml", 3, "UML class diagram with at least 5 classes and their relations on the repository wiki page Design", "UML Class Diagram and Data Model"),
      ],
    },
    {
      id: "api",
      title: "External Web API",
      cite: "Database Requirements › External Web API requirements",
      items: [
        i("interface", 3, "Interface to an external Web API that lets users search for content, bookmark content, and retrieve a content element's details"),
      ],
    },
  ],
};

export const PROJECT_RUBRICS: Record<ProjectOption, RubricDef> = {
  quizzes: QUIZZES_RUBRIC,
  pazza: PAZZA_RUBRIC,
  "open-ended": OPEN_ENDED_RUBRIC,
};

/** Requirements left out of the rubrics, and why (shown to Jose for review). */
export const DROPPED_REQUIREMENTS: Record<ProjectOption, string[]> = {
  quizzes: [
    "Copy the quiz to another course — marked optional in the book.",
    "Assigned to — the book says Ignore.",
    "\"New user is signed in and sent to their profile\", \"all questions display one at a time / rendered per type\" — from the SP25 checklist form, not in the book.",
  ],
  pazza: [
    "Everything the book marks not required or ignore: Resources and Statistics tabs, Live Q&A, Drafts, Unread / Updated / Unresolved / Following controls, Show Actions, post icons and good / not-good messages, Pinned, Poll / In-Class Response, Posting Options and email, Save Draft, anonymous posting, time since modified, Follow, Good Question / Answer, Helpful, Good comment, Class at a Glance extras (unanswered followups, total contributions, average response time), Manage Folders extras (blue description box, disable, subfolders, numbered suffix, hide subfolders, reorder).",
  ],
  "open-ended": [
    "The bare lines at the end of the document (Field Validation, Cant update username, Login without email, Maintain session, Password must not be seen unless requested, No dead ends) — listed without any requirement text, so not explicit. Logout is kept: User requirements spells it out.",
    "Per-page \"look and feel\" lines from the SU1 2023 rubric — only the Home page and the Look and feel requirements section say this explicitly.",
    "Bookmarks stored locally and shown on profiles (in the first draft) — the book says users can bookmark content, not where it is stored.",
  ],
};

/** Applies to all three: listed on the book's /project hub, not in any requirements document. */
export const DROPPED_COMMON = [
  "Deployed client and API, public GitHub repositories with README, landing page with team names, design / user document — listed under Common deliverables on the /project hub page, not in the requirements documents. Teams still submit the four links on the submission page.",
];

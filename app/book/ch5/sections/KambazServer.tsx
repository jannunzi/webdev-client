import Section from "../../components/Section";
import SectionLink from "../../components/SectionLink";
import ChapterLink from "../../components/ChapterLink";
import OfficialLink from "../../components/OfficialLink";
import CodeBlock from "../../components/CodeBlock";
import LiveDemo from "../../components/LiveDemo";
import { OnYourOwn, WithAI } from "../../components/Practice";
import MemoryDashboard from "../embeds/MemoryDashboard";
import {
  ManySessionsDiagram,
  OneCurrentUserDiagram,
  SessionCreateDiagram,
  SessionReadDiagram,
  SessionUpdateDiagram,
} from "@/app/slides/_components/diagrams/SessionDiagrams";

export default function KambazServer() {
  return (
    <Section
      id="sec-5-4"
      title="5.4 Implementing the Kambaz Node.js HTTP Server"
    >
      <p>
        Kambaz is currently implemented entirely as a React
        application. Although various CRUD operations have been
        implemented to create, read, update, and delete courses and
        modules, these changes are not permanent and are lost when the
        browser is refreshed. To make the changes permanent, it is
        necessary to integrate the React user interface with a server
        that can access resources such as the file system, operating
        system, network, and database. In this section, server routes
        will be implemented to integrate the user interface with the
        server. In the next chapter, changes will be stored permanently
        in a MongoDB non-relational database.
      </p>
      <p>
        The URLs we register here —{" "}
        <code>/api/users/signin</code>,{" "}
        <code>/api/courses</code>,{" "}
        <code>/api/courses/:courseId/modules</code> — stay the same in{" "}
        <ChapterLink to={6} />. This chapter keeps the collections in
        process memory so you can see the HTTP contract without a
        database. The live{" "}
        <code>webdev-server/Kambaz</code>{" "}DAOs already contain later
        Mongo branches; ignore those until the next chapter and follow
        the in-memory listings below.
      </p>

      <Section
        level={3}
        id="sec-5-4-1"
        title="5.4.1 Migrating the Database to the Server"
      >
        <p>
          Previous chapters declared a Database component to
          consolidate all data files into a single access point.
          Ideally, the data should reside on the server side or within
          a dedicated database. In this chapter we are going to move
          the data to the server, with a transition to a database in
          the subsequent chapter. Begin by creating a folder named{" "}
          <code>Kambaz</code>{" "}at the root of the Node.js project.
          Inside the Kambaz folder, create a Database directory and
          copy all JSON files from the React project — the same arrays
          exported in <SectionLink to="3.10.2" />. Leave each file as
          JSON. <code>courses.json</code>{" "}stays{" "}
          <code>courses.json</code>, and the same for users, modules,
          assignments, and enrollments. tsx, the runner from{" "}
          <SectionLink to="5.1.7" />, imports that JSON directly, as
          shown below.
        </p>
        <CodeBlock
          language="json"
          name="courses"
          file="webdev-server/Kambaz/Database/courses.json"
        >{`[
  { "_id": "RS101", "name": "Rocket Propulsion", "number": "RS4550",
    "startDate": "2023-01-10", "endDate": "2023-05-15",
    "department": "D123", "credits": 4, "description": "..." }
]`}</CodeBlock>
        <p>
          Copy the remaining JSON files the same way. Collect every
          import in <code>Database/index.ts</code>{" "}and re-export
          them as one object, so the server can load courses, modules,
          assignments, users, and enrollments together.
        </p>
        <p>
          That file is a barrel: an <code>index.ts</code>{" "}that
          re-exports everything in a folder. Other code imports from
          one place,{" "}
          <code>import db from &quot;./Kambaz/Database&quot;</code>,
          instead of opening each JSON file. One short import path
          replaces an import per file. Callers do not need the
          individual file names, and adding a file means updating
          only the barrel.
        </p>
        <p>
          Use the same data files from previous chapters.
          The data in the files can be edited to customize the content
          or meet requirements in this chapter. Ignore unnecessary data
          files.
        </p>
        <CodeBlock
          language="ts"
          name="database"
          file="webdev-server/Kambaz/Database/index.ts"
        >{`import courses from "./courses.json";
import modules from "./modules.json";
import assignments from "./assignments.json";
import users from "./users.json";
import enrollments from "./enrollments.json";
export default { courses, modules, assignments, users, enrollments };`}</CodeBlock>
      </Section>

      <Section
        level={3}
        id="sec-5-4-2"
        title="5.4.2 Integrating the Account Screens with the Server with RESTful Web APIs"
      >
        <p>
          The Data Access Object (DAO) is a design pattern that
          encapsulates access to a data source behind a set of
          functions, such as <code>findUserByUsername</code>{" "}and{" "}
          <code>createUser</code>. The rest of the app — the routes —
          calls those functions and never touches the storage directly.
        </p>
        <p>
          That split keeps route logic away from storage details.
          Queries live in one place, so they are easier to change and
          to test. Swapping the storage does not change the callers.
        </p>
        <p>
          <code>Kambaz/Users/dao.ts</code>{" "}is the users DAO. It
          works over the in-memory object exported from{" "}
          <code>Database/index.ts</code>{" "}— the{" "}
          <code>users</code>, <code>courses</code>,{" "}
          <code>modules</code>, <code>assignments</code>, and{" "}
          <code>enrollments</code>{" "}arrays. Create and update change
          those arrays in memory. They do not rewrite the JSON files
          the server imported at startup. A later chapter reimplements
          these same functions with MongoDB, and the routes stay the
          same. Later sections in this chapter add a DAO for each
          remaining array: courses, modules, and so on.
        </p>
        <p>
          Sign-in, sign-up, and profile each add the DAO function that
          screen calls, then its route, then its client.
        </p>
        <p>
          Routes post{" "}
          <code>/api/users/signin</code>,{" "}
          <code>/signup</code>, and{" "}
          <code>/signout</code>. Profile is a read, so it is{" "}
          <code>GET /api/users/profile</code>. The React client posts
          credentials with axios and then stores the returned user.
          Call{" "}
          <code>setCurrentUser</code>{" "}from{" "}
          <code>useAccountContext()</code>{" "}— the{" "}
          <code>AccountContext</code>{" "}from{" "}
          <ChapterLink to={4} />.
        </p>
        <p>
          Sign-in uses POST so the username and password stay in the
          request body. A GET would put them in the URL, which the
          browser keeps in history and servers often write into logs
          and caches. Sign-in, sign-up, and sign-out change server
          state: sign-up creates a user, and sign-in and sign-out
          start or end a session. GETs should only read data.
          They are actions rather than reads of a resource, so they
          do not map neatly onto REST&apos;s create, read, update, and
          delete. The standard practice is to send such actions as
          POST, which is never triggered by just visiting a link.
          Profile only reads the current user, so it stays a GET.
        </p>

        <Section
          level={3}
          id="sec-5-4-2-1"
          title="5.4.2.1 Integrating the React Sign In Screen with a RESTful Web API"
        >
          <p>
            DAOs provide an interface between an application and
            low-level database access, offering a high-level API to the
            rest of the application while abstracting the details and
            idiosyncrasies of using a particular database vendor.
            Similarly, routes create an interface between the HTTP
            network layer and the JavaScript object and function layer
            by transforming a stream of bits from a network connection
            request into a set of objects, maps, and function event
            handlers that are part of the client/server architecture in
            a multi-tiered application.
          </p>
          <p>
            The Node.js server uses routes to integrate with the user
            interface and implements DAOs to communicate with the
            Database. The server functions between these two layers,
            which is why it is often called the middle tier in a
            multi-tiered application. The following routes expose the
            database operations through a RESTful API, and the
            implementation of each function will be covered in the
            following sections. This chapter uses the Database
            component implemented in{" "}
            <code>Kambaz/Database/index.ts</code>. Later chapters will
            refactor this by using an actual database.
          </p>
          <CodeBlock
            language="ts"
            name="UserRoutes"
            file="webdev-server/Kambaz/Users/routes.ts"
          >{`import UsersDao from "./dao";
export default function UserRoutes(app, db) {
  const dao = UsersDao(db);
  let currentUser = null;
  const signup = (req, res) => { };
  const signin = (req, res) => { };
  const signout = (req, res) => { };
  const profile = (req, res) => { };
  app.post("/api/users/signup", signup);
  app.post("/api/users/signin", signin);
  app.post("/api/users/signout", signout);
  app.get("/api/users/profile", profile);
}`}</CodeBlock>
          <p>
            <code>currentUser</code> is a single server-side variable
            holding the signed-in user, which sessions replace later.
          </p>
          <p>
            Import and configure the routes in{" "}
            <code>index.ts</code>. Import the Database barrel,{" "}
            <code>import db from &quot;./Kambaz/Database&quot;</code>,
            which exports{" "}
            <code>{`{ courses, modules, assignments, users, enrollments }`}</code>.
            Pass that object to <code>UserRoutes(app, db)</code>.
            Do not import <code>users.json</code>{" "}here: the DAO
            reads <code>db.users</code>, and a JSON array has no{" "}
            <code>find</code>{" "}method. Call{" "}
            <code>app.use(cors())</code>{" "}and{" "}
            <code>express.json()</code>{" "}before the routes.{" "}
            <SectionLink to="5.4.3.1" />{" "}replaces this CORS setup
            when sessions start.
          </p>
          <CodeBlock
            language="ts"
            name="index"
            file="webdev-server/index.ts"
          >{`import express from "express";
import cors from "cors";
import db from "./Kambaz/Database";
import UserRoutes from "./Kambaz/Users/routes";
const app = express();
app.use(cors());
app.use(express.json());
UserRoutes(app, db);
app.listen(process.env.PORT || 4000);`}</CodeBlock>
          <p>
            Sign-in looks the user up by username and password. Add{" "}
            <code>findUserByCredentials</code>{" "}to the users DAO.
          </p>
          <CodeBlock
            language="ts"
            name="findUserByCredentials"
            file="webdev-server/Kambaz/Users/dao.ts"
          >{`export default function UsersDao(db) {
  let { users } = db;
  const findUserByCredentials = (username, password) =>
    users.find((user) => user.username === username && user.password === password);
  return { findUserByCredentials };
}`}</CodeBlock>
          <p>
            Routes implement RESTful Web APIs that clients can use to
            integrate with server functionality. The signin route
            extracts properties{" "}
            <code>username</code>{" "}and{" "}
            <code>password</code>{" "}from the request&apos;s body and
            passes them to the{" "}
            <code>findUserByCredentials</code>{" "}function implemented
            by the DAO. The resulting user is stored in a server
            variable <code>currentUser</code>{" "}to remember the logged
            in user —{" "}
            <SectionLink to="5.4.3" />{" "}moves that value into the
            session so more than one browser can be signed in. The user
            is then sent to the client in the response. Later sections
            will add error handling in case the user is not found in
            the database.
          </p>
          <CodeBlock
            language="ts"
            name="signin route"
            file="webdev-server/Kambaz/Users/routes.ts"
          >{`const signin = (req, res) => {
  const { username, password } = req.body;
  currentUser = dao.findUserByCredentials(username, password);
  res.json(currentUser);
};
app.post("/api/users/signin", signin);`}</CodeBlock>
          <p>
            In the React user interface, under{" "}
            <code>app/(kambaz)/account</code>, implement the client
            shown below to integrate with the user routes implemented
            in the server. The client function{" "}
            <code>signin</code>{" "}posts a credentials object containing
            the username and password expected by the server. If the
            credentials are found, the response should contain the
            logged in user. Assign{" "}
            <code>const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;</code>{" "}
            so the same variable from Lab 5 points at localhost or
            Render.
          </p>
          <CodeBlock
            language="ts"
            name="account client"
            file="app/(kambaz)/account/client.ts"
          >{`import axios from "axios";

const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const USERS_API = \`\${HTTP_SERVER}/api/users\`;

export const signin = async (credentials: { username: string; password: string }) => {
  const response = await axios.post(\`\${USERS_API}/signin\`, credentials);
  return response.data;
};`}</CodeBlock>
          <p>
            Implement a Sign in screen users can use to authenticate
            with the application. The component declares a state
            variable <code>credentials</code>{" "}to edit the username
            and password. Clicking the Sign in button posts the
            credentials to the server using the{" "}
            <code>client.signin</code>{" "}function. Import the account
            client with{" "}
            <code>import * as client from &quot;../client&quot;</code>.
            When the server
            responds successfully, the currently logged in user is
            stored with{" "}
            <code>setCurrentUser</code>{" "}from{" "}
            <code>AccountContext</code>{" "}and you navigate to the
            Profile screen implemented in a later section. Account
            state is Context: call <code>setCurrentUser(user)</code>,
            not a Redux dispatch.
          </p>
          <CodeBlock
            language="tsx"
            name="Signin"
            file="app/(kambaz)/account/signin/page.tsx"
          >{`import * as client from "../client";

const { setCurrentUser } = useAccountContext();
const signin = async () => {
  const user = await client.signin(credentials);
  if (!user) return;
  setCurrentUser(user);
  router.push("/dashboard");
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-2-2"
          title="5.4.2.2 Integrating the React Sign Up Screen with a RESTful Web API"
        >
          <p>
            The DAO implements functions{" "}
            <code>createUser</code>{" "}and{" "}
            <code>findUserByUsername</code>. The{" "}
            <code>createUser</code>{" "}DAO function accepts a user
            object from the user interface and then inserts the user
            into the Database. The{" "}
            <code>findUserByUsername</code>{" "}accepts a username from
            the user interface and finds the user with the matching
            username. Those two functions implement the sign up
            operation for users to sign up to the application.
          </p>
          <p>
            Install the{" "}
            <OfficialLink href="https://www.npmjs.com/package/uuid">
              uuid
            </OfficialLink>{" "}
            library so <code>createUser</code>{" "}can assign an id.
            Add both functions to the users DAO.
          </p>
          <CodeBlock language="shell">{`npm install uuid`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="signup DAO"
            file="webdev-server/Kambaz/Users/dao.ts"
          >{`import { v4 as uuidv4 } from "uuid";
const createUser = (user) => {
  const newUser = { ...user, _id: uuidv4() };
  users = [...users, newUser];
  return newUser;
};
const findUserByUsername = (username) =>
  users.find((user) => user.username === username);`}</CodeBlock>
          <p>
            The signup route expects a user object with at least the
            properties <code>username</code>{" "}and{" "}
            <code>password</code>. The DAO&apos;s{" "}
            <code>findUserByUsername</code>{" "}is called to check if a
            user with that username already exists. If such a user is
            found a 400 error status is returned along with an error
            message for display in the user interface. If the username
            is not already taken the user is inserted into the database
            and stored as the current user. The response includes the
            newly created user. The signup route is mapped to the{" "}
            <code>/api/users/signup</code>{" "}path.
          </p>
          <CodeBlock
            language="ts"
            name="signup route"
            file="webdev-server/Kambaz/Users/routes.ts"
          >{`const signup = (req, res) => {
  const user = dao.findUserByUsername(req.body.username);
  if (user) {
    res.status(400).json({ message: "Username already in use" });
    return;
  }
  currentUser = dao.createUser(req.body);
  res.json(currentUser);
};
app.post("/api/users/signup", signup);`}</CodeBlock>
          <p>
            Meanwhile in the React user interface, implement a signup
            client that posts the new user to the Web API as shown
            below. If not already done so, implement a Sign up screen
            component that users can use to type their username and
            password, and post the credentials to the server for
            signing up. If the sign up is successful, store the user
            with <code>setCurrentUser</code>{" "}and navigate to the
            Profile screen. In the Sign in screen, create a Link to
            navigate to the Sign up screen. Confirm that you can sign
            up with a new username and password. Confirm it navigates
            to profile and shows the new user.
          </p>
          <CodeBlock
            language="ts"
            name="signup client"
            file="app/(kambaz)/account/client.ts"
          >{`export const signup = async (user: { username: string; password: string }) => {
  const response = await axios.post(\`\${USERS_API}/signup\`, user);
  return response.data;
};`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="Signup"
            file="app/(kambaz)/account/signup/page.tsx"
          >{`const { setCurrentUser } = useAccountContext();
const signup = async () => {
  const current = await client.signup(user);
  setCurrentUser(current);
  router.push("/account/profile");
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-2-3"
          title="5.4.2.3 Integrating the React Profile Screen with a RESTful Web API"
        >
          <p>
            In the User&apos;s DAO, implement{" "}
            <code>updateUser</code>{" "}to update a single document by
            first identifying it by its primary key, and then updating
            the matching fields in the user parameter.{" "}
            <code>findUserById</code>{" "}reads that user back afterward.
          </p>
          <CodeBlock
            language="ts"
            name="profile DAO"
            file="webdev-server/Kambaz/Users/dao.ts"
          >{`const findUserById = (userId) =>
  users.find((user) => user._id === userId);
const updateUser = (userId, user) =>
  (users = users.map((u) => (u._id === userId ? user : u)));`}</CodeBlock>
          <p>
            In the User&apos;s routes, make{" "}
            <code>updateUser</code>{" "}available as a RESTful Web API.
            Map a route that accepts a user&apos;s primary key as a
            path parameter, passes the ID and request body to the DAO
            function, and responds with the updated user so the client
            can refresh Context.
          </p>
          <CodeBlock
            language="ts"
            name="updateUser route"
            file="webdev-server/Kambaz/Users/routes.ts"
          >{`const updateUser = (req, res) => {
  const userId = req.params.userId;
  const userUpdates = req.body;
  dao.updateUser(userId, userUpdates);
  currentUser = dao.findUserById(userId);
  res.json(currentUser);
};
app.put("/api/users/:userId", updateUser);`}</CodeBlock>
          <p>
            In the React client application, add client function{" "}
            <code>updateUser</code>{" "}to send user updates to the
            server to be saved. Confirm that the profile changed by
            logging out and then logging back in.
          </p>
          <CodeBlock
            language="ts"
            name="updateUser client"
            file="app/(kambaz)/account/client.ts"
          >{`export const updateUser = async (user: { _id: string }) => {
  const response = await axios.put(\`\${USERS_API}/\${user._id}\`, user);
  return response.data;
};`}</CodeBlock>
          <p>
            In the Profile screen, <code>updateProfile</code>{" "}sends
            the form through that client and stores the response with{" "}
            <code>setCurrentUser</code>. Import the account client the
            same way Sign in does.
          </p>
          <CodeBlock
            language="tsx"
            name="Profile update"
            file="app/(kambaz)/account/profile/page.tsx"
          >{`import * as client from "../client";

const { setCurrentUser } = useAccountContext();
const updateProfile = async () => {
  const user = await client.updateUser(profile);
  setCurrentUser(user);
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-2-4"
          title="5.4.2.4 Retrieving the Profile from the Server"
        >
          <p>
            When a successful sign in occurs, the account information
            is stored in a server variable called{" "}
            <code>currentUser</code>. The variable retains the
            signed-in user information as long as the server is
            running. The Sign in screen copies that user from the
            server into{" "}
            <code>AccountContext</code>{" "}and then navigates to the
            Profile screen. If the browser reloads, the Context state
            is cleared and the user appears logged out. To address
            this, the browser must check whether someone is already
            logged in on the server and, if so, update the copy in
            Context. Create a route on the server to provide access to{" "}
            <code>currentUser</code>{" "}as shown below.
          </p>
          <CodeBlock
            language="ts"
            name="profile route"
            file="webdev-server/Kambaz/Users/routes.ts"
          >{`const profile = (req, res) => {
  res.json(currentUser);
};
app.get("/api/users/profile", profile);`}</CodeBlock>
          <p>
            Then in the React Web app, implement a function to retrieve
            the account information from that server route. A reload
            clears <code>AccountContext</code>, so the signed-in user
            has to be read back from the server. That fetch belongs in{" "}
            <SectionLink to="5.4.3.3" />: it calls{" "}
            <code>client.profile()</code>{" "}when Kambaz loads, and it
            only works once the request sends the session cookie.
          </p>
          <CodeBlock
            language="ts"
            name="profile client"
            file="app/(kambaz)/account/client.ts"
          >{`export const profile = async () => {
  const response = await axios.get(\`\${USERS_API}/profile\`);
  return response.data;
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-2-5"
          title="5.4.2.5 Integrating Signout with a RESTful Web API"
        >
          <p>
            Implement a route for users to sign out that resets the{" "}
            <code>currentUser</code>{" "}to{" "}
            <code>null</code>{" "}on the server. In the React user
            interface, add a client function that can post to the
            signout route. In the Profile screen refactor the signout
            function to invoke the signout client function, clear
            Context with{" "}
            <code>setCurrentUser(null)</code>, and then navigate to
            the Sign in screen. Confirm that you can sign out and
            navigate to the Sign in screen.
          </p>
          <CodeBlock
            language="ts"
            name="signout route"
            file="webdev-server/Kambaz/Users/routes.ts"
          >{`const signout = (req, res) => {
  currentUser = null;
  res.sendStatus(200);
};
app.post("/api/users/signout", signout);`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="signout client"
            file="app/(kambaz)/account/client.ts"
          >{`export const signout = async () => {
  const response = await axios.post(\`\${USERS_API}/signout\`);
  return response.data;
};`}</CodeBlock>
          <OnYourOwn>
            Sign in as <code>iron_man</code>{" "}/{" "}
            <code>stark123</code>, open Profile, and confirm the name
            came from Express — not only local JSON.
          </OnYourOwn>
          <WithAI
            prompt={`Do not invent a new user. List the Users DAO functions and the four /api/users auth routes (signin, signup, profile, signout) as a short checklist matching Chapter 5.`}
          >
            Ask the assistant for the auth checklist — you still wire
            Sign in:
          </WithAI>
        </Section>
      </Section>

      <Section
        level={3}
        id="sec-5-4-3"
        title="5.4.3 Supporting Multiple User Sessions"
      >
        <p>
          HTTP is stateless. Each request is independent, and the
          server does not remember previous requests. Sign-in has to
          store the user somewhere the next request can find.
        </p>
        <p>
          The account routes so far keep one{" "}
          <code>currentUser</code>{" "}variable on the server, shared by
          every browser. That variable can hold only one person. If
          browser A signs in as Alice and then browser B signs in as
          Bob, Bob overwrites <code>currentUser</code>. Browser A’s
          next profile request sees Bob.
        </p>
        <OneCurrentUserDiagram />
        <p>
          A session gives each browser its own record. Alice, Bob, and
          Carol can be signed in at the same time. Each browser keeps a
          cookie whose id selects one object in the session store, and
          that object holds that browser’s <code>currentUser</code>.
        </p>
        <ManySessionsDiagram />

        <Section
          level={3}
          id="sec-5-4-3-1"
          title="5.4.3.1 Installing and Configuring Server Sessions"
        >
          <p>
            First, it is necessary to narrow down who is allowed to
            authenticate. Configure CORS to support cookies and
            restrict network access to come only from the React
            application. A request that sends cookies needs{" "}
            <code>credentials: true</code>{" "}and an explicit{" "}
            <code>origin</code>. The <code>*</code>{" "}wildcard from{" "}
            <code>app.use(cors())</code>{" "}is rejected by the browser
            once cookies are included. Install{" "}
            <OfficialLink href="https://www.npmjs.com/package/express-session">
              express-session
            </OfficialLink>{" "}
            and{" "}
            <OfficialLink href="https://www.npmjs.com/package/dotenv">
              dotenv
            </OfficialLink>{" "}
            to maintain application sessions and read configurations
            from environment variables on the server.
          </p>
          <CodeBlock language="shell">{`npm install express-session
npm i -D @types/express-session
npm install dotenv`}</CodeBlock>
          <p>
            <code>@types/express-session</code>{" "}describes the
            session API for the editor; tsx does not need it at
            runtime. In a new <code>.env</code>{" "}file at the root of
            the Node project, declare the following environment
            variables. Do
            not commit that file —{" "}
            <SectionLink to="5.5.1" />{" "}already listed it in{" "}
            <code>.gitignore</code>.
          </p>
          <CodeBlock language="shell">{`SERVER_ENV=development
CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:4000
SESSION_SECRET=super secret session phrase`}</CodeBlock>
          <p>
            In <code>index.ts</code>, import the dotenv library to
            determine whether the application is running in the
            development environment, and configure the session as
            shown below. Make sure to configure sessions{" "}
            <em>after</em>{" "}configuring cors and{" "}
            <em>before</em>{" "}
            <code>express.json()</code>{" "}and the routes. In
            production set <code>proxy</code>,{" "}
            <code>sameSite: &quot;none&quot;</code>, and{" "}
            <code>secure</code>{" "}cookies so the Vercel origin can
            send credentials to Render. The following configuration has
            been tested on Google Chrome and Apple Safari.
          </p>
          <CodeBlock
            language="ts"
            name="session"
            file="webdev-server/index.ts"
          >{`import "dotenv/config";
import session from "express-session";
const app = express();
app.use(cors({
  credentials: true,
  origin: process.env.CLIENT_URL || "http://localhost:3000",
}));
const sessionOptions = {
  secret: process.env.SESSION_SECRET || "kambaz",
  resave: false,
  saveUninitialized: false,
};
if (process.env.SERVER_ENV !== "development") {
  sessionOptions.proxy = true;
  sessionOptions.cookie = {
    sameSite: "none",
    secure: true,
  };
}
app.use(session(sessionOptions));
app.use(express.json());`}</CodeBlock>
          <p>
            Store{" "}
            <code>req.session.currentUser</code>{" "}on signin and
            signup instead of a module-level variable. The signin route
            looks up the user by their credentials, stores it in the
            session, and responds with the user if they exist;
            otherwise it responds with a 401. The signup route
            retrieves the username from the request body. If a user
            with that username already exists, an error is returned.
            Otherwise, create the new user and store it in the
            session&apos;s{" "}
            <code>currentUser</code>{" "}property to remember that this
            new user is now the currently logged-in user. If a user has
            already signed in, the current user can be retrieved from
            the session by using the profile route; if there is no
            current user, return 401. Users can be signed out by
            destroying the session. If a user updates their profile,
            then the session must be kept in synch.
          </p>
          <CodeBlock
            language="ts"
            name="session auth"
            file="webdev-server/Kambaz/Users/routes.ts"
          >{`const signin = (req, res) => {
  const { username, password } = req.body;
  const currentUser = dao.findUserByCredentials(username, password);
  if (currentUser) {
    req.session["currentUser"] = currentUser;
    res.json(currentUser);
  } else {
    res.status(401).json({ message: "Unable to login. Try again later." });
  }
};
const signup = (req, res) => {
  const user = dao.findUserByUsername(req.body.username);
  if (user) {
    res.status(400).json({ message: "Username already in use" });
    return;
  }
  const currentUser = dao.createUser(req.body);
  req.session["currentUser"] = currentUser;
  res.json(currentUser);
};
const profile = (req, res) => {
  const currentUser = req.session["currentUser"];
  if (!currentUser) {
    res.sendStatus(401);
    return;
  }
  res.json(currentUser);
};
const signout = (req, res) => {
  req.session.destroy();
  res.sendStatus(200);
};`}</CodeBlock>
          <p>
            <code>saveUninitialized</code>{" "}is <code>false</code>, so
            a request that never writes <code>req.session</code>{" "}does
            not create a session and does not set a cookie. The first
            write is sign-in. It finds the user, stores{" "}
            <code>{`{ currentUser: user }`}</code>{" "}under a new session
            id, and sends that id back as{" "}
            <code>Set-Cookie: connect.sid</code>.
          </p>
          <SessionCreateDiagram />
          <p>
            A later request that already has the cookie can change the
            stored user. <code>PUT /api/users/:userId</code>{" "}does that
            when the id is the signed-in user: it looks up the session
            and sets <code>req.session.currentUser</code>{" "}to the
            updated user.
          </p>
          <SessionUpdateDiagram />
          <p>
            <code>GET /api/users/profile</code>{" "}sends the same cookie.
            The server looks up session <code>abc123</code>, reads{" "}
            <code>req.session.currentUser</code>, and returns that user.
          </p>
          <SessionReadDiagram />
        </Section>

        <Section
          level={3}
          id="sec-5-4-3-2"
          title="5.4.3.2 Configuring Axios to Support Server Sessions"
        >
          <p>
            By default axios does not send cookies. Create an instance
            with <code>axios.create()</code>{" "}and replace{" "}
            <code>axios</code>{" "}with{" "}
            <code>axiosWithCredentials</code>{" "}in each account client
            function: signin, signup, updateUser, profile, and signout.
          </p>
          <CodeBlock
            language="ts"
            name="axiosWithCredentials"
            file="app/(kambaz)/account/client.ts"
          >{`import axios from "axios";
const axiosWithCredentials = axios.create({ withCredentials: true });
const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const USERS_API = \`\${HTTP_SERVER}/api/users\`;
export const signin = async (credentials: { username: string; password: string }) => {
  const response = await axiosWithCredentials.post(
    \`\${USERS_API}/signin\`,
    credentials,
  );
  return response.data;
};
export const signup = async (user: { username: string; password: string }) => {
  const response = await axiosWithCredentials.post(
    \`\${USERS_API}/signup\`,
    user,
  );
  return response.data;
};
export const updateUser = async (user: { _id: string }) => {
  const response = await axiosWithCredentials.put(
    \`\${USERS_API}/\${user._id}\`,
    user,
  );
  return response.data;
};
export const profile = async () => {
  const response = await axiosWithCredentials.get(
    \`\${USERS_API}/profile\`,
  );
  return response.data;
};
export const signout = async () => {
  const response = await axiosWithCredentials.post(
    \`\${USERS_API}/signout\`,
  );
  return response.data;
};`}</CodeBlock>
          <p>
            Later{" "}
            <code>/api/users/current/courses</code>{" "}uses the same
            instance. If a signed-in call stays on plain{" "}
            <code>axios</code>, the session cookie never leaves the
            browser and Express treats the request as anonymous.
          </p>
        </Section>

        <Section
          level={3}
          id="sec-5-4-3-3"
          title="5.4.3.3 Restoring the User after a Refresh"
        >
          <p>
            <code>AccountContext</code>{" "}keeps <code>currentUser</code>{" "}
            in memory. A browser refresh clears that memory, so the
            interface looks signed out even though the server session
            still has the user. On load, the client has to ask the
            server. <code>profile()</code>{" "}sends the session cookie
            and returns that user. <code>setCurrentUser</code>{" "}stores
            the response back in Context.
          </p>
          <p>
            <code>Session</code>{" "}does that fetch once.{" "}
            <code>pending</code>{" "}starts true, and the component
            renders nothing until the request finishes, so the rest of
            Kambaz does not flash a signed-out screen. A missing
            session leaves <code>currentUser</code>{" "}null. Create{" "}
            <code>app/(kambaz)/account/Session.tsx</code>:
          </p>
          <CodeBlock
            language="tsx"
            name="Session"
            file="app/(kambaz)/account/Session.tsx"
          >{`"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useAccountContext } from "./AccountContext";
import * as client from "./client";

export default function Session({
  children,
}: {
  children: ReactNode;
}) {
  const [pending, setPending] = useState(true);
  const { setCurrentUser } = useAccountContext();

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const currentUser = await client.profile();
        setCurrentUser(currentUser);
      } catch {
        setCurrentUser(null);
      } finally {
        setPending(false);
      }
    };
    fetchProfile();
  }, [setCurrentUser]);

  if (pending) {
    return null;
  }
  return children;
}`}</CodeBlock>
          <p>
            Put <code>Session</code>{" "}inside{" "}
            <code>AccountProvider</code>{" "}in{" "}
            <code>app/(kambaz)/layout.tsx</code>, and wrap the
            navigation and the page. The provider must be the parent,
            because <code>Session</code>{" "}calls{" "}
            <code>setCurrentUser</code>. Sign in, open Profile, and
            reload. The same user is still signed in.
          </p>
          <CodeBlock
            language="tsx"
            name="KambazLayout"
            file="app/(kambaz)/layout.tsx"
          >{`import { ReactNode } from "react";
import "./kambaz.css";
import KambazNavigation from "./Navigation";
import Session from "./account/Session";
import { AccountProvider } from "@/lib/account/AccountContext";

export default function KambazLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <AccountProvider>
      <Session>
        <div id="wd-kambaz" className="font-sans">
          <KambazNavigation />
          <div className="wd-main-content-offset p-3">
            {children}
          </div>
        </div>
      </Session>
    </AccountProvider>
  );
}`}</CodeBlock>
        </Section>
      </Section>

      <Section
        level={3}
        id="sec-5-4-5"
        title="5.4.5 Creating a RESTful Web API for Courses"
      >
        <p>
          Previous chapters implemented CRUD operations to create,
          read, update and delete courses in the Kambaz Dashboard.
          These changes were transient and were lost when users
          refreshed the browser. This section demonstrates implementing
          a RESTful Web API to integrate the Dashboard and Courses
          screen with the server. The API will migrate the CRUD
          operations from the user interface to the server where they
          belong.
        </p>
        <p>
          <ChapterLink to={4} />{" "}kept the course list in a Zustand{" "}
          <code>useCoursesStore</code>. Once
          Express owns the data, Dashboard fetches on load with axios
          and keeps the result in component state — the Zustand seed
          from Chapter 4 is no longer the source of truth. The signed-in
          user still lives in{" "}
          <code>AccountContext</code>.
        </p>

        <Section
          level={3}
          id="sec-5-4-5-1"
          title="5.4.5.1 Retrieving Courses"
        >
          <p>
            Now that the Database has been moved to the server, it must
            be made available to the React client application through a
            Web API. The exercises below make the courses accessible at{" "}
            <code>http://localhost:4000/api/courses</code>{" "}for the
            React user interface to integrate. First implement a DAO to
            retrieve all courses from the Database, then a route that
            uses that DAO.
          </p>
          <CodeBlock
            language="ts"
            name="Courses DAO"
            file="webdev-server/Kambaz/Courses/dao.ts"
          >{`import { v4 as uuidv4 } from "uuid";
export default function CoursesDao(db) {
  function findAllCourses() {
    return db.courses;
  }
  function findCoursesForEnrolledUser(userId) {
    const { courses, enrollments } = db;
    return courses.filter((course) =>
      enrollments.some(
        (enrollment) =>
          enrollment.user === userId && enrollment.course === course._id,
      ),
    );
  }
  return { findAllCourses, findCoursesForEnrolledUser };
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="CourseRoutes"
            file="webdev-server/Kambaz/Courses/routes.ts"
          >{`import CoursesDao from "./dao";
export default function CourseRoutes(app, db) {
  const dao = CoursesDao(db);
  const findAllCourses = (req, res) => {
    res.json(dao.findAllCourses());
  };
  const findCoursesForEnrolledUser = (req, res) => {
    let { userId } = req.params;
    if (userId === "current") {
      const currentUser = req.session["currentUser"];
      if (!currentUser) {
        res.sendStatus(401);
        return;
      }
      userId = currentUser._id;
    }
    res.json(dao.findCoursesForEnrolledUser(userId));
  };
  app.get("/api/courses", findAllCourses);
  app.get("/api/users/:userId/courses", findCoursesForEnrolledUser);
}`}</CodeBlock>
          <p>
            In <code>index.ts</code>{" "}import the new routes and pass a
            reference to the express module. Make sure to work AFTER
            the cors, session, and json{" "}
            <code>use</code>{" "}statements. Point your browser to{" "}
            <code>http://localhost:4000/api/courses</code>{" "}and
            confirm the server responds with an array of courses. Since
            the Dashboard displays courses a user is enrolled in,
            implement{" "}
            <code>findCoursesForEnrolledUser</code>{" "}as shown above.
            When <code>userId === &quot;current&quot;</code>{" "}the
            route reads the session and returns enrolled courses only
            — 401 if nobody is signed in.
          </p>
          <p>
            Back in the user interface, create{" "}
            <code>app/(kambaz)/courses/client.ts</code>{" "}that
            implements all the course-related communication between the
            user interface and the server. Start with{" "}
            <code>fetchAllCourses</code>, then{" "}
            <code>findMyCourses</code>{" "}that retrieves the current
            user&apos;s courses using cookies. In the Dashboard use{" "}
            <code>useEffect</code>{" "}to fetch the courses from the
            server on component load. Use the{" "}
            <code>currentUser</code>{" "}from{" "}
            <code>AccountContext</code>{" "}as a dependency so that if a
            different user logs in, the courses will be reloaded from
            the server. Remove Database references from the user
            interface since we do not need them anymore. Also
            initialize the courses state variable as empty since we
            will not have the JSON file anymore. Also remove the
            filtering of courses by enrollments since the server is
            already doing that. Restart the server and user interface
            to confirm that the Dashboard renders the courses the
            current user is enrolled in. Sign in as different users and
            confirm only the courses the user is enrolled in display.
          </p>
          <CodeBlock
            language="ts"
            name="courses client"
            file="app/(kambaz)/courses/client.ts"
          >{`import axios from "axios";
const axiosWithCredentials = axios.create({ withCredentials: true });
const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const COURSES_API = \`\${HTTP_SERVER}/api/courses\`;
const USERS_API = \`\${HTTP_SERVER}/api/users\`;
export const fetchAllCourses = async () => {
  const { data } = await axios.get(COURSES_API);
  return data;
};
export const findMyCourses = async () => {
  const { data } = await axiosWithCredentials.get(\`\${USERS_API}/current/courses\`);
  return data;
};`}</CodeBlock>
          <p>
            The server is the source of truth. The Zustand store is
            only a client cache: after each{" "}
            <code>await</code>, write the server&apos;s data into the
            store. <code>findMyCourses</code>{" "}runs when the Dashboard
            loads and again when <code>currentUser</code>{" "}changes.
            Map <code>courses</code>{" "}from the store. The client-side
            enrollment filter is gone.
          </p>
          <CodeBlock
            language="tsx"
            name="Dashboard load"
            file="app/(kambaz)/dashboard/page.tsx"
          >{`import * as client from "../courses/client";
import { useCoursesStore } from "../store/coursesStore";
...
const { currentUser } = useAccountContext();
const courses = useCoursesStore((state) => state.courses);
const setCourses = useCoursesStore((state) => state.setCourses);
...
useEffect(() => {
  const load = async () => {
    setCourses(await client.findMyCourses());
  };
  load();
}, [currentUser]);
...
{courses.map((course) => (
  ...
))}`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-5-2"
          title="5.4.5.2 Creating New Courses"
        >
          <p>
            Implement a route that creates a new course and adds it to
            the Database. The new course is passed in the HTTP body
            from the client and is appended to the end of the courses
            array. The new course is given a new unique identifier and
            sent back to the client in the response. When a course is
            created, it needs to be associated with the creator. In{" "}
            <code>Kambaz/Enrollments/dao.ts</code>, implement{" "}
            <code>enrollUserInCourse</code>{" "}to enroll, or associate,
            a user to a course. Creating a course posts to{" "}
            <code>/api/users/current/courses</code>{" "}and enrolls the
            current user.
          </p>
          <CodeBlock
            language="ts"
            name="createCourse"
            file="webdev-server/Kambaz/Courses/dao.ts"
          >{`function createCourse(course) {
  const newCourse = { ...course, _id: uuidv4() };
  db.courses = [...db.courses, newCourse];
  return newCourse;
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="enrollUserInCourse"
            file="webdev-server/Kambaz/Enrollments/dao.ts"
          >{`function enrollUserInCourse(userId, courseId) {
  const { enrollments } = db;
  enrollments.push({ _id: uuidv4(), user: userId, course: courseId });
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="createCourse route"
            file="webdev-server/Kambaz/Courses/routes.ts"
          >{`const createCourse = (req, res) => {
  const currentUser = req.session["currentUser"];
  const newCourse = dao.createCourse(req.body);
  enrollmentsDao.enrollUserInCourse(currentUser._id, newCourse._id);
  res.json(newCourse);
};
app.post("/api/users/current/courses", createCourse);`}</CodeBlock>
          <p>
            In the course client, add a{" "}
            <code>createCourse</code>{" "}function that posts a new
            course to the server and returns the brand new course. In
            the Dashboard, add an{" "}
            <code>onAddCourse</code>{" "}event handler that posts the
            new course and then reloads the list. Refactor the Add
            button to use that handler. Confirm that creating a new
            course updates the user interface with the added course.
          </p>
          <CodeBlock
            language="ts"
            name="createCourse client"
            file="app/(kambaz)/courses/client.ts"
          >{`export const createCourse = async (course: unknown) => {
  const { data } = await axiosWithCredentials.post(
    \`\${USERS_API}/current/courses\`,
    course,
  );
  return data;
};`}</CodeBlock>
          <p>
            <code>addCourse</code>{" "}in the Chapter 4 store mints{" "}
            <code>_id</code>{" "}with <code>crypto.randomUUID()</code>.
            Stop doing that. The server already assigned the id.
            Append the object it returned, and add{" "}
            <code>setCourses</code>{" "}so a fetch can replace the cache.
          </p>
          <CodeBlock
            language="ts"
            name="courses store cache"
            file="app/(kambaz)/store/coursesStore.ts"
          >{`addCourse: (course) =>
  set((state) => ({
    courses: [...state.courses, course],
  })),
...
setCourses: (courses) => set({ courses }),`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="onAddCourse"
            file="app/(kambaz)/dashboard/page.tsx"
          >{`const addCourse = useCoursesStore((state) => state.addCourse);
...
const onAddCourse = async () => {
  const newCourse = await client.createCourse(course);
  addCourse(newCourse);
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-5-3"
          title="5.4.5.3 Deleting a Course"
        >
          <p>
            Implement a route that removes a course and all enrollments
            associated with the course. First implement a{" "}
            <code>deleteCourse</code>{" "}DAO function that filters the
            course by its ID and then filters out all enrollments by
            the course&apos;s ID. In the Course&apos;s routes,
            implement a delete route that parses the course&apos;s ID
            from the URL. Remember to group callback functions at the
            top and the route declarations at the bottom.
          </p>
          <CodeBlock
            language="ts"
            name="deleteCourse"
            file="webdev-server/Kambaz/Courses/dao.ts"
          >{`function deleteCourse(courseId) {
  const { courses, enrollments } = db;
  db.courses = courses.filter((course) => course._id !== courseId);
  db.enrollments = enrollments.filter((enrollment) => enrollment.course !== courseId);
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="deleteCourse route"
            file="webdev-server/Kambaz/Courses/routes.ts"
          >{`const deleteCourse = (req, res) => {
  const { courseId } = req.params;
  dao.deleteCourse(courseId);
  res.sendStatus(200);
};
app.delete("/api/courses/:courseId", deleteCourse);`}</CodeBlock>
          <p>
            In the course client, add a{" "}
            <code>deleteCourse</code>{" "}function that deletes an
            existing course from the server. In the Dashboard,
            implement <code>onDeleteCourse</code>{" "}to use the client
            and then drop that course from local state. Reimplement the
            Delete button to use the new handler. Confirm clicking
            Delete actually removes the course from the Dashboard.
          </p>
          <CodeBlock
            language="ts"
            name="deleteCourse client"
            file="app/(kambaz)/courses/client.ts"
          >{`export const deleteCourse = async (courseId: string) => {
  const { data } = await axios.delete(\`\${COURSES_API}/\${courseId}\`);
  return data;
};`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="onDeleteCourse"
            file="app/(kambaz)/dashboard/page.tsx"
          >{`const deleteCourse = useCoursesStore((state) => state.deleteCourse);
...
const onDeleteCourse = async (courseId: string) => {
  await client.deleteCourse(courseId);
  deleteCourse(courseId);
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-5-4"
          title="5.4.5.4 Updating a Course"
        >
          <p>
            In the Course&apos;s DAO, implement{" "}
            <code>updateCourse</code>{" "}to update a course in the
            Database. First look up the course by its ID and then apply
            the updates to the course. In the Course&apos;s routes,
            implement a PUT route that parses the id of the course as a
            path parameter and uses the{" "}
            <code>updateCourse</code>{" "}DAO function to update the
            corresponding course with the updates in the HTTP request
            body.
          </p>
          <CodeBlock
            language="ts"
            name="updateCourse"
            file="webdev-server/Kambaz/Courses/dao.ts"
          >{`function updateCourse(courseId, courseUpdates) {
  const { courses } = db;
  const course = courses.find((course) => course._id === courseId);
  Object.assign(course, courseUpdates);
  return course;
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="updateCourse route"
            file="webdev-server/Kambaz/Courses/routes.ts"
          >{`const updateCourse = (req, res) => {
  const { courseId } = req.params;
  const status = dao.updateCourse(courseId, req.body);
  res.json(status);
};
app.put("/api/courses/:courseId", updateCourse);`}</CodeBlock>
          <p>
            In the course client, add an{" "}
            <code>updateCourse</code>{" "}function that PUTs an existing
            course. In the Dashboard, implement{" "}
            <code>onUpdateCourse</code>{" "}so that it uses the client
            and then swaps the old corresponding course with the new
            version in state. Refactor the Update button so that it
            uses the new handler. Confirm that clicking Update actually
            updates the course in the Dashboard. Fetch on load and
            after Add / Update / Delete so the list stays aligned with
            Express.
          </p>
          <CodeBlock
            language="ts"
            name="updateCourse client"
            file="app/(kambaz)/courses/client.ts"
          >{`export const updateCourse = async (course: { _id: string }) => {
  const { data } = await axios.put(\`\${COURSES_API}/\${course._id}\`, course);
  return data;
};`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="onUpdateCourse"
            file="app/(kambaz)/dashboard/page.tsx"
          >{`const updateCourse = useCoursesStore((state) => state.updateCourse);
...
const onUpdateCourse = async () => {
  const saved = await client.updateCourse(course);
  updateCourse(saved);
};`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="Dashboard"
            file="app/(kambaz)/dashboard/page.tsx"
          >{`"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import CourseCard from "./CourseCard";

const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const COURSES_API = \`\${HTTP_SERVER}/api/courses\`;

type Course = {
  _id: string;
  name: string;
  description: string;
  image: string;
};

const emptyCourse: Course = {
  _id: "0",
  name: "New Course",
  description: "New Description",
  image: "/images/reactjs.jpg",
};

export default function Dashboard() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [course, setCourse] = useState<Course>(emptyCourse);

  async function loadCourses() {
    try {
      const { data } = await axios.get(COURSES_API);
      setCourses(data);
    } catch {
      setCourses([]);
    }
  }

  useEffect(() => {
    // The published list lives on Express, so the first paint requests it.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load replaces the empty list
    void loadCourses();
  }, []);

  async function addCourse() {
    try {
      await axios.post(COURSES_API, course);
      await loadCourses();
    } catch {
      /* companion server may be down */
    }
  }

  async function updateCourse() {
    await axios.put(\`\${COURSES_API}/\${course._id}\`, course);
    await loadCourses();
  }

  async function deleteCourse(courseId: string) {
    await axios.delete(\`\${COURSES_API}/\${courseId}\`);
    await loadCourses();
  }

  return (
    <div id="wd-dashboard">
      <h1 id="wd-dashboard-title">Dashboard</h1>
      <hr />
      <h5 className="flex flex-wrap items-center gap-2">
        New Course
        <button
          type="button"
          className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white"
          id="wd-add-new-course-click"
          onClick={addCourse}
        >
          Add
        </button>
        <button
          type="button"
          className="rounded bg-yellow-400 px-3 py-1.5 text-sm font-medium"
          id="wd-update-course-click"
          onClick={updateCourse}
        >
          Update
        </button>
      </h5>
      <input
        className="mb-2 mt-2 block w-full max-w-xl rounded border border-neutral-300 px-3 py-1.5"
        value={course.name}
        onChange={(e) => setCourse({ ...course, name: e.target.value })}
        id="wd-course-name"
      />
      <textarea
        className="mb-3 block w-full max-w-xl rounded border border-neutral-300 px-3 py-1.5"
        rows={3}
        value={course.description}
        onChange={(e) =>
          setCourse({ ...course, description: e.target.value })
        }
        id="wd-course-description"
      />
      <hr />
      <h2 id="wd-dashboard-published">Published Courses ({courses.length})</h2>
      <hr />
      <div
        id="wd-dashboard-courses"
        className="grid grid-cols-1 gap-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
      >
        {courses.map((c) => (
          <CourseCard
            key={c._id}
            course={c}
            onEdit={() => setCourse(c)}
            onDelete={() => deleteCourse(c._id)}
          />
        ))}
      </div>
    </div>
  );
}`}</CodeBlock>
                    <LiveDemo
            name="Dashboard"
            file="app/(kambaz)/dashboard/page.tsx"
            mode="styled"
          >
            <MemoryDashboard />
          </LiveDemo>
          <OnYourOwn>
            Sign in, Add a course, refresh, and confirm it is still
            listed while Express is running.
          </OnYourOwn>
        </Section>
      </Section>

      <Section
        level={3}
        id="sec-5-4-6"
        title="5.4.6 Creating a RESTful Web API for Modules"
      >
        <p>
          Now let us do the same thing we did for the courses, but for
          the modules. We will need routes that deal with the modules
          similar to the operations we implemented for the courses. We
          will need to implement all the basic CRUD operations: create
          modules, read/retrieve modules, update modules and delete
          modules. The main difference will be that modules exist
          within the context of a particular course. Each course has a
          different set of modules, so the routes will need to take
          into account the course ID for which the modules we are
          operating on. Nested in the UI, flat on the server:{" "}
          <code>GET/POST /api/courses/:courseId/modules</code>,{" "}
          <code>PUT/DELETE /api/modules/:moduleId</code>.
        </p>
        <p>
          The server is the source of truth. The Zustand module
          store is a client cache. <code>addModule</code>{" "}appends
          the module the server returned and no longer mints{" "}
          <code>_id</code>. <code>setModules</code>{" "}replaces the
          cache from <code>findModulesForCourse</code>. Create,
          update, and delete <code>await</code>{" "}the client, then
          call the matching store action.
        </p>

        <Section
          level={3}
          id="sec-5-4-6-1"
          title="5.4.6.1 Retrieving a Course's Modules"
        >
          <p>
            Create a DAO for the Modules to implement module data
            access from the Database. Start by implementing{" "}
            <code>findModulesForCourse</code>{" "}to retrieve a
            course&apos;s modules by its ID. Create a new routes file
            for the Module with a route to retrieve the modules for a
            course by its ID encoded in the path. Parse the course ID
            from the path and then use the module&apos;s DAO. In{" "}
            <code>index.ts</code>, import the new route file and pass
            it a reference to the app and db.
          </p>
          <CodeBlock
            language="ts"
            name="Modules DAO"
            file="webdev-server/Kambaz/Modules/dao.ts"
          >{`export default function ModulesDao(db) {
  function findModulesForCourse(courseId) {
    const { modules } = db;
    return modules.filter((module) => module.course === courseId);
  }
  return { findModulesForCourse };
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="ModuleRoutes"
            file="webdev-server/Kambaz/Modules/routes.ts"
          >{`import ModulesDao from "./dao";
export default function ModuleRoutes(app, db) {
  const dao = ModulesDao(db);
  const findModulesForCourse = (req, res) => {
    const { courseId } = req.params;
    res.json(dao.findModulesForCourse(courseId));
  };
  app.get("/api/courses/:courseId/modules", findModulesForCourse);
}`}</CodeBlock>
          <p>
            In the courses client, create{" "}
            <code>findModulesForCourse</code>{" "}to integrate the user
            interface with the server. In the Modules component, using
            a <code>useEffect</code>, invoke that client function and
            store the modules from the server. Remove the filter since
            modules are already filtered on the server. Confirm that
            navigating to a course populates the corresponding
            modules.
          </p>
          <CodeBlock
            language="ts"
            name="findModulesForCourse"
            file="app/(kambaz)/courses/client.ts"
          >{`export const findModulesForCourse = async (courseId: string) => {
  const response = await axios.get(\`\${COURSES_API}/\${courseId}/modules\`);
  return response.data;
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-6-2"
          title="5.4.6.2 Creating Modules for a Course"
        >
          <p>
            To create a new module in the Database, implement{" "}
            <code>createModule</code>{" "}in the Module&apos;s DAO. The
            function accepts the new module as a parameter, sets its
            primary key, and then appends the new module to the
            Database&apos;s module array. In the Module&apos;s routes,
            implement a POST Web API. Parse the course&apos;s ID from
            the path and the new module from the request&apos;s body.
            Set the new module&apos;s{" "}
            <code>course</code>{" "}property to the course&apos;s ID so
            that the module knows what course it belongs to. Respond
            with the new module.
          </p>
          <CodeBlock
            language="ts"
            name="createModule"
            file="webdev-server/Kambaz/Modules/dao.ts"
          >{`function createModule(module) {
  const newModule = { ...module, _id: uuidv4() };
  db.modules = [...db.modules, newModule];
  return newModule;
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="createModuleForCourse"
            file="webdev-server/Kambaz/Modules/routes.ts"
          >{`const createModuleForCourse = (req, res) => {
  const { courseId } = req.params;
  const module = { ...req.body, course: courseId };
  const newModule = dao.createModule(module);
  res.json(newModule);
};
app.post("/api/courses/:courseId/modules", createModuleForCourse);`}</CodeBlock>
          <p>
            In the user interface, implement a{" "}
            <code>createModuleForCourse</code>{" "}client function that
            posts new modules to the server. Encode the course&apos;s
            ID in the URL so the server knows what course the module
            belongs to. In the Modules screen, implement an{" "}
            <code>onCreateModuleForCourse</code>{" "}event handler that
            uses that client and then appends the created module to
            state. Update ModulesControls so Add uses the new handler.
            Confirm that new modules are created for the current
            course.
          </p>
          <CodeBlock
            language="ts"
            name="createModuleForCourse client"
            file="app/(kambaz)/courses/client.ts"
          >{`export const createModuleForCourse = async (courseId: string, module: unknown) => {
  const response = await axios.post(\`\${COURSES_API}/\${courseId}/modules\`, module);
  return response.data;
};`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="modules store cache"
            file="app/(kambaz)/store/modulesStore.ts"
          >{`addModule: (module) =>
  set((state) => ({
    modules: [...state.modules, module],
  })),
...
setModules: (modules) => set({ modules }),`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="modules load"
            file="app/(kambaz)/courses/[cid]/modules/page.tsx"
          >{`import * as client from "../../client";
...
const setModules = useModulesStore((state) => state.setModules);
...
useEffect(() => {
  const load = async () => {
    setModules(await client.findModulesForCourse(courseId));
  };
  load();
}, [courseId]);`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="onAddModule"
            file="app/(kambaz)/courses/[cid]/modules/page.tsx"
          >{`const addModule = useModulesStore((state) => state.addModule);
...
const onAddModule = async () => {
  const created = await client.createModuleForCourse(courseId, {
    name: moduleName,
  });
  addModule(created);
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-6-3"
          title="5.4.6.3 Deleting a Module"
        >
          <p>
            In the Modules DAO, implement{" "}
            <code>deleteModule</code>{" "}to remove a module from the
            Database by its ID. In the Modules router file, implement a
            route that handles an HTTP DELETE to remove a module by its
            ID. Parse the module&apos;s ID from the path and use the
            DAO. In the courses client, implement{" "}
            <code>deleteModule</code>: pass it the ID of the module to
            be removed, encode it in a URL, and send it as an HTTP
            DELETE to the server.
          </p>
          <CodeBlock
            language="ts"
            name="deleteModule"
            file="webdev-server/Kambaz/Modules/dao.ts"
          >{`function deleteModule(moduleId) {
  const { modules } = db;
  db.modules = modules.filter((module) => module._id !== moduleId);
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="deleteModule route"
            file="webdev-server/Kambaz/Modules/routes.ts"
          >{`const deleteModule = (req, res) => {
  const { moduleId } = req.params;
  dao.deleteModule(moduleId);
  res.sendStatus(200);
};
app.delete("/api/modules/:moduleId", deleteModule);`}</CodeBlock>
          <p>
            In the Modules screen, implement{" "}
            <code>onRemoveModule</code>{" "}to remove the module from
            the server and then filter it from state. In
            ModuleControlButtons, update the delete attribute to use
            the new handler. Confirm that clicking the trashcan of a
            module removes it. Refresh the screen to make sure that the
            module is permanently deleted while Express is running.
          </p>
          <p>
            <code>HTTP_SERVER</code>{" "}is already in the courses
            client. Add <code>MODULES_API</code>{" "}next to{" "}
            <code>COURSES_API</code>. Delete and update call{" "}
            <code>/api/modules/:moduleId</code>, not the nested course
            path.
          </p>
          <CodeBlock
            language="ts"
            name="MODULES_API"
            file="app/(kambaz)/courses/client.ts"
          >{`const MODULES_API = \`\${HTTP_SERVER}/api/modules\`;`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="deleteModule client"
            file="app/(kambaz)/courses/client.ts"
          >{`export const deleteModule = async (moduleId: string) => {
  const response = await axios.delete(\`\${MODULES_API}/\${moduleId}\`);
  return response.data;
};`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="onRemoveModule"
            file="app/(kambaz)/courses/[cid]/modules/page.tsx"
          >{`const deleteModule = useModulesStore((state) => state.deleteModule);
...
const onRemoveModule = async (moduleId: string) => {
  await client.deleteModule(moduleId);
  deleteModule(moduleId);
};`}</CodeBlock>
        </Section>

        <Section
          level={3}
          id="sec-5-4-6-4"
          title="5.4.6.4 Update Module"
        >
          <p>
            In the Module&apos;s DAO, implement{" "}
            <code>updateModule</code>{" "}to update a module in the
            Database by its ID. First look up the module by its ID and
            then apply the updates. In the Module&apos;s routes file,
            implement an HTTP PUT request handler that parses the ID of
            the module from the URL and the module updates from the
            HTTP request body. In the client, encode the ID of the
            module in a URL and send the module updates in the body of
            an HTTP PUT. In the Modules screen, implement{" "}
            <code>onUpdateModule</code>. In the{" "}
            <code>onKeyDown</code>{" "}event handler, invoke that save
            when the user presses Enter. Confirm that updating the
            module in the user interface actually modifies the module
            on the server. Refresh the screen to make sure that the
            module has been modified.
          </p>
          <CodeBlock
            language="ts"
            name="updateModule"
            file="webdev-server/Kambaz/Modules/dao.ts"
          >{`function updateModule(moduleId, moduleUpdates) {
  const { modules } = db;
  const module = modules.find((module) => module._id === moduleId);
  Object.assign(module, moduleUpdates);
  return module;
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="updateModule route"
            file="webdev-server/Kambaz/Modules/routes.ts"
          >{`const updateModule = (req, res) => {
  const { moduleId } = req.params;
  const status = dao.updateModule(moduleId, req.body);
  res.json(status);
};
app.put("/api/modules/:moduleId", updateModule);`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="updateModule client"
            file="app/(kambaz)/courses/client.ts"
          >{`export const updateModule = async (module: { _id: string }) => {
  const { data } = await axios.put(\`\${MODULES_API}/\${module._id}\`, module);
  return data;
};`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="onUpdateModule"
            file="app/(kambaz)/courses/[cid]/modules/page.tsx"
          >{`const updateModule = useModulesStore((state) => state.updateModule);
...
const onUpdateModule = async (module) => {
  const saved = await client.updateModule(module);
  updateModule(saved);
};`}</CodeBlock>
        </Section>
      </Section>

      <Section
        level={3}
        id="sec-5-4-7"
        title="5.4.7 Assignments and Assignments Editor (On Your Own)"
      >
        <p>
          In your Node.js server application, implement routes for
          creating, retrieving, updating, and deleting assignments. In
          the React Web application, create an assignment client file
          that uses axios to send POST, GET, PUT, and DELETE HTTP
          requests to integrate the React application with the server
          application. In the React user interface, refactor the
          Assignments and Assignment Editor screens implemented in
          earlier chapters to use the new client file to CRUD
          assignments. New assignments, updates to assignments, and
          deleted assignments should persist if the screens are
          refreshed as long as the server is running. Copy the modules
          shape. The server is the source of truth. The Zustand store
          is a cache: <code>addAssignment</code>{" "}appends the server
          object and does not mint <code>_id</code>, and{" "}
          <code>setAssignments</code>{" "}replaces the list after a fetch.
        </p>
          <CodeBlock
            language="ts"
            name="Assignments DAO"
            file="webdev-server/Kambaz/Assignments/dao.ts"
          >{`import { v4 as uuidv4 } from "uuid";
export default function AssignmentsDao(db) {
  const findAssignmentsForCourse = (courseId) =>
    db.assignments.filter((assignment) => assignment.course === courseId);
  const createAssignment = (assignment) => {
    const created = { ...assignment, _id: uuidv4() };
    db.assignments = [...db.assignments, created];
    return created;
  };
  const updateAssignment = (assignmentId, updates) => {
    const assignment = db.assignments.find((item) => item._id === assignmentId);
    Object.assign(assignment, updates);
    return assignment;
  };
  const deleteAssignment = (assignmentId) => {
    db.assignments = db.assignments.filter((item) => item._id !== assignmentId);
  };
  return {
    findAssignmentsForCourse,
    createAssignment,
    updateAssignment,
    deleteAssignment,
  };
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="AssignmentRoutes"
            file="webdev-server/Kambaz/Assignments/routes.ts"
          >{`import AssignmentsDao from "./dao";
export default function AssignmentRoutes(app, db) {
  const dao = AssignmentsDao(db);
  const findAssignmentsForCourse = (req, res) => {
    res.json(dao.findAssignmentsForCourse(req.params.courseId));
  };
  const createAssignmentForCourse = (req, res) => {
    const created = dao.createAssignment({
      ...req.body,
      course: req.params.courseId,
    });
    res.json(created);
  };
  const updateAssignment = (req, res) => {
    res.json(dao.updateAssignment(req.params.assignmentId, req.body));
  };
  const deleteAssignment = (req, res) => {
    dao.deleteAssignment(req.params.assignmentId);
    res.sendStatus(200);
  };
  app.get("/api/courses/:courseId/assignments", findAssignmentsForCourse);
  app.post("/api/courses/:courseId/assignments", createAssignmentForCourse);
  app.put("/api/assignments/:assignmentId", updateAssignment);
  app.delete("/api/assignments/:assignmentId", deleteAssignment);
}`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="assignments client"
            file="app/(kambaz)/courses/client.ts"
          >{`const ASSIGNMENTS_API = \`\${HTTP_SERVER}/api/assignments\`;
export const findAssignmentsForCourse = async (courseId: string) => {
  const { data } = await axios.get(\`\${COURSES_API}/\${courseId}/assignments\`);
  return data;
};
export const createAssignmentForCourse = async (courseId: string, assignment: unknown) => {
  const { data } = await axios.post(
    \`\${COURSES_API}/\${courseId}/assignments\`,
    assignment,
  );
  return data;
};
export const updateAssignment = async (assignment: { _id: string }) => {
  const { data } = await axios.put(\`\${ASSIGNMENTS_API}/\${assignment._id}\`, assignment);
  return data;
};
export const deleteAssignment = async (assignmentId: string) => {
  const { data } = await axios.delete(\`\${ASSIGNMENTS_API}/\${assignmentId}\`);
  return data;
};`}</CodeBlock>
          <CodeBlock
            language="ts"
            name="assignments store cache"
            file="app/(kambaz)/store/assignmentsStore.ts"
          >{`addAssignment: (assignment) =>
  set((state) => ({
    assignments: [...state.assignments, assignment],
  })),
...
setAssignments: (assignments) => set({ assignments }),`}</CodeBlock>
          <CodeBlock
            language="tsx"
            name="assignments handlers"
            file="app/(kambaz)/courses/[cid]/assignments/page.tsx"
          >{`import * as client from "../../client";
...
const setAssignments = useAssignmentsStore((state) => state.setAssignments);
const addAssignment = useAssignmentsStore((state) => state.addAssignment);
const updateAssignment = useAssignmentsStore((state) => state.updateAssignment);
const deleteAssignment = useAssignmentsStore((state) => state.deleteAssignment);
...
useEffect(() => {
  const load = async () => {
    setAssignments(await client.findAssignmentsForCourse(courseId));
  };
  load();
}, [courseId]);
...
const onAddAssignment = async () => {
  const created = await client.createAssignmentForCourse(courseId, draft);
  addAssignment(created);
};
const onUpdateAssignment = async (assignment) => {
  const saved = await client.updateAssignment(assignment);
  updateAssignment(saved);
};
const onDeleteAssignment = async (assignmentId: string) => {
  await client.deleteAssignment(assignmentId);
  deleteAssignment(assignmentId);
};`}</CodeBlock>
      </Section>

      <Section
        level={3}
        id="sec-5-4-8"
        title="5.4.8 Enrollments (On Your Own)"
      >
        <p>
          In your Node.js server application, implement routes to
          support the Enrollments screen. Users should be able to
          enroll and unenroll from courses. In the React application,
          implement an enrollments client that uses axios to integrate
          with the routes in the server. Enrollments should persist as
          long as the server is running. The live courses client
          already exposes{" "}
          <code>enrollIntoCourse</code>{" "}and{" "}
          <code>unenrollFromCourse</code>{" "}against{" "}
          <code>/api/users/:uid/courses/:cid</code>{" "}if you want a
          starting URL shape.
        </p>
      </Section>

      <Section
        level={3}
        id="sec-5-4-9"
        title="5.4.9 People Table (Optional)"
      >
        <p>
          In your Node.js server application, implement routes to
          support the People screen. Users should be able to see all
          users enrolled in the course. Faculty should be able to
          create, update, and delete users. In the React application,
          implement a users client that uses axios to integrate with
          the routes in the server. User changes should persist as long
          as the server is running.
        </p>
      </Section>
    </Section>
  );
}

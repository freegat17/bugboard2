# QA project: BugBoard2

## Setup
- Run commands and Claude Code from this folder.
- Talk to the user in Ukrainian, in plain words: they are not a programmer.
- Tests: API and browser. Domains live in `tests/api/<domain>/`; a new folder is a new project.
  First domain planned: `auth`.
- Tags: from `src/config/tags.ts` only (`tag: [Tag.smoke, Tag.auth]`). Regression is every test,
  so there is no regression tag.
- API description: `OPENAPI_SOURCE`, regenerate types and schemas with `npm run types:api`.
- Login: `POST /auth/login` returns a token, sent as `Authorization: Bearer <token>`. Roles: `admin`
  (registers itself through `POST /auth/register`), `tester` (created by `admin` through
  `POST /users`). State in `.auth/`, reused between runs.
- Environment: public practice app, https://bugboard.xyz, for the API and the web app. Tests change
  only data in their own workspace; names carry the `qa-pw` prefix (`unique()`).
- CI: GitHub Actions; manual button, push to any branch. A pull request starts no run of its own (decided by
  the user). Two jobs: `api` (API and unit tests) and `e2e` (browser tests). On push only the jobs the changed files
  can affect run (`scripts/ci-changes.mjs`; unknown files run both, `*.md` and test plans run none). When a browser test
  starts to use an API-only file, take it out of `API_ONLY` there. No secrets. `.auth/` is not kept in CI, so each run
  that includes setup registers a new workspace.
- Secrets live in `.env` only. There are none now.
- Browser: Chromium only, project `e2e`; tests take `app` (a visitor) from `@/fixtures`. The web app keeps its session in
  `localStorage['bugboard.session']` as `{ token, user }`, the same fields `POST /auth/register` returns; no cookies.

## Project profile
- Product: practice bug tracker. Each registration gets a private workspace with a demo project; data
  is not shared between workspaces. (description)
- Errors: schema `Error`: `code` (stable, for example `NOT_FOUND`), `message`, optional `details[]` with
  `path` and `message`. Assert `code`. (description, real response)
- Error codes: 422 invalid body is `VALIDATION_ERROR`, with `details[].path` like `/password`; 401 wrong
  email or password is `UNAUTHORIZED`; 409 email already registered, in any letter case, is `EMAIL_TAKEN`.
  (real response, confirmed by the user)
- `details[].path` has no leading slash for a missing or extra field (`email`, `role`) and has one for a wrong
  value (`/email`). (real response)
- `POST /auth/login` with broken JSON answers 400 `BAD_REQUEST`; the description does not list it. Checked
  with Zod (`src/schemas/bad-request.ts`). (real response, confirmed by the user)
- `POST /auth/login` accepts the password sent as a number; this is intended. (confirmed by the user)
- Length messages in `details[].message`: `must NOT have more than 100 characters` (password),
  `must NOT have more than 200 characters` (email). (real response, confirmed by the user)
- Each run of `tests/api/auth/` leaves 20 workspaces: there is no known way to delete one.
- Users: `DELETE /users/{id}` on yourself answers 409 `CANNOT_DELETE_SELF`; an action the role may not do answers
  403 `FORBIDDEN`; an id that is not a positive integer answers 422 `VALIDATION_ERROR` (path `/id`), which the
  description does not list. A second admin may delete the one who registered. (real response, confirmed by the user)
- An email is unique across all workspaces and is stored in lowercase. (real response, confirmed by the user)
- `POST /users` turns a number sent as `name` or `password`, and `true`, `false` or a list sent as `name`, into
  text; this is intended. (confirmed by the user)
- Tickets and comments of a deleted user stay, with `reporterId`, `assigneeId` and `authorId` set to `null`.
  (confirmed by the user)
- Known bugs (the user decided): a name of spaces only is accepted by `POST /users` (no test). `POST /users`
  checks the body before the token and the role, so a bad body gets 422 instead of 401 or 403; tests expect 422
  until it is fixed.
- Projects: a tester may create and rename them (the web app offers no rename; decided by the user), only an admin
  deletes. A number sent as `name` becomes text and a `null` description becomes `""`; this is intended. A name
  of spaces only is accepted: a known bug, no test. A bad body without a token gets 422: a known bug, tests expect
  it for now. (confirmed by the user)
- A duplicate project key answers 409 `PROJECT_KEY_TAKEN`; the key is free again after its project is deleted.
  Deleting a project also deletes its tickets, their comments and its reports. An invalid id answers 422 on GET and
  DELETE, which the description does not list. (real response, confirmed by the user)
- Statuses in use: 401 no or bad token; 403 role not allowed; 404 not found; 409 conflict or a forbidden
  status move; 422 invalid input; 202 report started; 204 deleted. (description)
- Ids and lists: integer ids. `GET /tickets` returns `{ items, total, limit, offset }`, limit 1–100,
  default 20; the other lists are plain arrays. (description)
- Limits: 10 login attempts per email and minute; the 11th answers 429 `RATE_LIMITED` with `Retry-After`.
  (description; the number confirmed by the user)
- Do not call from tests:
  - `POST /workspace/reset` with the shared admin: it deletes everything in the workspace, the shared
    tester included. (description)
  - `POST /auth/logout` with a saved role token: it invalidates the session other tests use. Log in with
    a throwaway account for that test. (description)
  - `DELETE /users/{id}` for the shared tester. (description)
- Project `key` must match `^[A-Z]{2,6}$` and is unique in the workspace, so `unique()` cannot build it.
  (description)
- Business rules worth a test (description):
  - Status moves: open → in_progress; in_progress → open or resolved; resolved → in_progress or closed;
    closed → open. Any other move answers 409. Only an admin can close.
  - A tester edits and deletes only tickets they reported.
  - Data of one workspace is not visible from another.
- Open questions: whether registration is limited; how to delete a workspace.

## Test conventions
- `tests/` holds specs only. Clients in `src/api/`, fixtures in `src/fixtures/<domain>.fixture.ts`
  (merged in `index.ts`), pure functions with unit tests in `src/utils/`, input data in `test-data/`.
- Import `test`, `expect`, `Schemas`, `Body`, `unique`, `clientFor` from `@/fixtures`; `Tag` from
  `@/config/tags`. No relative path into `src/`.
- Registration bodies: `registration({ ...fields })` from `@test-data/registration`.
- Clients: `api` (no token), `adminApi`, `testerApi`; `clientWith(token)` for a token the test got itself.
- A test that uses the login limit takes its own new email.
- Data a test needs before it starts comes from a fixture that creates and deletes it.
- A domain whose tests use only `api` goes into `noLogin` in `playwright.config.ts`.
- To reset logins delete the whole `.auth/` folder, not one file: otherwise admin and tester may end up
  in different workspaces.
- Users: `postUser` sends `POST /users` and deletes what it creates; `disposableTester` and
  `secondDisposableTester` are temporary testers in the shared workspace; `ownWorkspace` is for tests about admins
  or another workspace. For a 404 on a user take id `999999999`.
- Each run of `tests/api/users/` leaves 6 workspaces.
- Projects: `newProject()` from `@test-data/project`, keys from `projectKey()` in `src/utils/`. Fixtures
  `project` and `postProject` clean up after themselves; `foreignProject` belongs to another workspace;
  `filledProject` has a ticket, a comment and a report.
- Each run of `tests/api/projects/` leaves 3 workspaces.
- Tickets: fixtures `ticket` (in `project`), `firstTester` and `secondTester` (temporary, with their own session),
  `projectWithStatuses` (1 open, 2 in progress, 3 resolved, 4 closed), `foreignTicket` (ticket, comment and report
  of another workspace), `filledWorkspace` (`ownWorkspace` with data added, for the reset), `neighbourTicket` (what a
  deletion must leave in place) and `workspaceWithNewTickets` (for the whole-workspace report).
- A successful `POST /workspace/reset`, and its refusal to a tester, run only in `ownWorkspace`.
- A report cannot be deleted by itself: in the shared workspace start it for the test's own `project`.
- Each run leaves 3 workspaces in `tests/api/comments/`, 3 in `tests/api/reports/`, 3 in `tests/api/workspace/`.
- Order of checks: status, schema, values.
- Before saying "done": `npm run typecheck`, `npm run lint`, the new tests green, each new test
  shown to fail once.
- Page objects: `src/ui/pages/`, `src/ui/components/`, each a getter in `src/ui/app.ts`; `@step` on every public async method, copy in `<NAME>_COPY`.
- Look at a page before writing a locator: `node scripts/page-snapshot.mjs '<path>'`.
- Opening `#/register` directly shows the login page: go through the `Create a workspace` link.
- The user name and role in the header have no role or label: test ids `current-user-name`, `current-user-role`.
- Status labels in the list filter: Open, In progress, Resolved, Closed.
- Creating a ticket opens its page (`#/tickets/<id>`), not the list, with the toast `Ticket created`.
- Status buttons: `Start work` (Open), `Resolve` and `Back to open` (In progress), `Close` and `Reopen` (Resolved), `Reopen` (Closed). No confirmation dialog.
- Toasts stack: after several actions `role=status` matches more than one element.
- A toast stays about 4 seconds: page objects match it by exact text and first wait for an older identical one to disappear.
- Browser tests are split by role (decided by the user): admin scenarios in `tests/e2e/Admin/`, tester scenarios in `tests/e2e/Tester/`.
- Each run of `tests/e2e/Admin/` leaves 9 workspaces.
- Each run of `tests/e2e/Tester/` leaves 6 workspaces.
- A tester sees the Team list only, with no form or buttons, and `Only an admin can add or remove members.`
  Nobody can edit a user in the web app.
- A tester sees the Projects form, but no `Delete` and no `Reset workspace` buttons.
- Assigning a ticket: choose in `Assignee`, then `Save changes` (PATCH); toasts `Changes saved` stack.
- Deleting a ticket: `Delete ticket` opens the `Confirmation` dialog, whose buttons are `Cancel` and `Delete ticket`;
  then the list opens with the toast `Ticket deleted`.
- Reports page: `Scope` options read `KEY · name`; the report is built in the background, `report-status` ends as `done`.
- New ticket dialog: the `Project` options read `KEY · name`; the ticket key on screen is `KEY-<id>`.
- Projects page: toasts `Project added`, `Project deleted`; `Delete` opens the `Confirmation` dialog with `Cancel`
  and `Delete project`. The page also has `Reset workspace`: tests do not press it.
- Team page: `Remove` opens the page's own `Confirmation` dialog (not a browser one) with `Cancel` and
  `Remove member`; the toast is `Member removed`.
- `twoTesters` gives two testers in `ownWorkspace`: `removed` and `kept`.
- `twoAdmins` gives two more admins in `ownWorkspace`, next to its owner: `removed` and `kept`.
- `adminApp` is the admin of `ownWorkspace`, signed in, in a browser of its own; `app` is a visitor.
- `testerApp` is `ownTester` (a tester of `ownWorkspace`), signed in, in a browser of its own; `ownColleague` is one more tester there.
- A tester test starts from `testerApp`; the tester's login through the form is in `tester-login.spec.ts` and `ticket-resolve.spec.ts`.
- Team page: toast `Member added`; the button is named `Remove <name>`, the admin's own row has none;
  find the role list with `getByRole('combobox', { name: 'Role' })`.
- Shape of a test (`ticket` is an example of a fixture a domain adds; it does not exist yet):

```ts
import { Tag } from '@/config/tags';
import { expect, type Schemas, test } from '@/fixtures';

test('200: returns the ticket in the documented shape', { tag: [Tag.smoke] }, async ({ adminApi, ticket }) => {
  const response = await adminApi.send('GET', `/tickets/${ticket.id}`);

  expect(response.status()).toBe(200);
  const body: Schemas['Ticket'] = await response.json();
  expect(body).toMatchSchema('Ticket');
  expect(body.id).toBe(ticket.id);
});
```

## Skills
| Job | Skill |
|---|---|
| Tests for one API endpoint | `api-contract-writer` |
| A browser test for one scenario, with its page objects | `e2e-writer` |
| Review API tests before a pull request | `api-contract-reviewer` |
| Review browser tests, prove they can fail (mutation check) | `pw-test-review` |
| A red run: what broke and whose fault it is | `pw-failure-triage` |
| A test plan for a feature before it is built | `qa-shift-left` |

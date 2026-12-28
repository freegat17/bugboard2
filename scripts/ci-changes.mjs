// Decides which CI jobs a push or pull request needs. Prints `api=true|false` and `e2e=true|false`
// for GitHub Actions. Try it locally: `node scripts/ci-changes.mjs <base-commit>`.
import { execFileSync } from 'node:child_process';

// Notes and test plans affect no test.
const NOTES = [/\.md$/, /^план-тестування-[^/]*\.json$/];

// A file that matches none of these lists runs both jobs: better one run too many.
// Shared files (src/fixtures/index.ts, api.fixture.ts, test-data/registration.ts, config) stay unlisted.
// If a browser test starts to use something from API_ONLY, move it out of the list.
const API_ONLY = [
  /^tests\/(api|_setup)\//,
  /^src\/(api|schemas|matchers|types)\//,
  /^src\/fixtures\/(auth|users|projects|tickets|workspace)\.fixture\.ts$/,
  /^src\/utils\/.*\.test\.ts$/,
  /^src\/utils\/project-key\.ts$/,
  /^test-data\/(user|project)\.ts$/,
];
const E2E_ONLY = [/^tests\/e2e\//, /^src\/ui\//, /^src\/fixtures\/app\.fixture\.ts$/];

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** The commit to compare with, or `undefined` when everything has to run. */
function baseCommit() {
  const { EVENT_NAME, BEFORE } = process.env;
  if (process.argv[2]) return process.argv[2];
  if (EVENT_NAME === 'workflow_dispatch') return undefined;
  try {
    // A push compares with what was on the branch before it.
    if (EVENT_NAME === 'push' && BEFORE && !/^0+$/.test(BEFORE)) {
      return git('rev-parse', '--verify', `${BEFORE}^{commit}`);
    }
  } catch {
    // Force push: the old commit is gone, so compare with `main` below.
  }
  // A pull request or a new branch: everything that differs from `main`.
  return git('merge-base', 'origin/main', 'HEAD');
}

const base = baseCommit();
// `--no-renames`: a moved file counts both where it was and where it is now.
const files = base
  ? git('-c', 'core.quotepath=off', 'diff', '--name-only', '--no-renames', base, 'HEAD').split('\n').filter(Boolean)
  : [];

let api = files.length === 0;
let e2e = files.length === 0;
for (const file of files) {
  if (NOTES.some((pattern) => pattern.test(file))) continue;
  const apiOnly = API_ONLY.some((pattern) => pattern.test(file));
  const e2eOnly = E2E_ONLY.some((pattern) => pattern.test(file));
  api ||= !e2eOnly;
  e2e ||= !apiOnly;
}

console.error(`Changed files:\n${files.join('\n') || '(not compared)'}`);
console.log(`api=${api}\ne2e=${e2e}`);

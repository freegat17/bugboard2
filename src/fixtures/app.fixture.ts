import type { Browser } from '@playwright/test';
import { webUrl } from '../config/urls';
import { type App, createApp } from '../ui/app';
import type { Schemas } from './api.fixture';
import { test as base } from './users.fixture';

type AppFixtures = {
  /** The page objects on the test's `page`, as a visitor who is not signed in. */
  app: App;
  /** Signed in as the admin of `ownWorkspace`, in a browser of its own. */
  adminApp: App;
  /** Signed in as `ownTester`, in a browser of its own. */
  testerApp: App;
};

type Session = Pick<Schemas['AuthResponse'], 'token' | 'user'>;

async function signedIn(browser: Browser, session: Session, use: (app: App) => Promise<void>): Promise<void> {
  // The web app keeps its session here, see AGENTS.md. It is put there once, before the first page: a
  // reload that loses the session must stay visible to the test.
  const context = await browser.newContext({
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(webUrl()).origin,
          localStorage: [{ name: 'bugboard.session', value: JSON.stringify(session) }],
        },
      ],
    },
  });
  await use(createApp(await context.newPage()));
  await context.close();
}

export const test = base.extend<AppFixtures>({
  app: async ({ page }, use) => use(createApp(page)),
  adminApp: async ({ browser, ownWorkspace }, use) =>
    signedIn(browser, { token: ownWorkspace.token, user: ownWorkspace.owner }, use),
  testerApp: async ({ browser, ownTester }, use) => signedIn(browser, ownTester.session, use),
});

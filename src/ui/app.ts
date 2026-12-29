import type { Page } from '@playwright/test';
import { NewTicketDialog } from './components/new-ticket-dialog.component';
import { SiteHeader } from './components/site-header.component';
import { LoginPage } from './pages/login.page';
import { ProjectsPage } from './pages/projects.page';
import { RegisterPage } from './pages/register.page';
import { ReportsPage } from './pages/reports.page';
import { TeamPage } from './pages/team.page';
import { TicketPage } from './pages/ticket.page';
import { TicketsPage } from './pages/tickets.page';

/**
 * The page objects of one browser page. A container only: it holds no steps or checks of its own, and
 * every member is the page object class in camelCase (`RegisterPage` is `app.registerPage`). Members are
 * created on first use and reused for the rest of the test. A new page object gets its getter here.
 *
 * Specs take it from the `app` fixture; `createApp` is for fixtures.
 */
export class App {
  readonly #members = new Map<string, unknown>();

  constructor(readonly page: Page) {}

  get loginPage(): LoginPage {
    return this.#member('loginPage', () => new LoginPage(this.page));
  }

  get newTicketDialog(): NewTicketDialog {
    return this.#member('newTicketDialog', () => new NewTicketDialog(this.page));
  }

  get projectsPage(): ProjectsPage {
    return this.#member('projectsPage', () => new ProjectsPage(this.page));
  }

  get registerPage(): RegisterPage {
    return this.#member('registerPage', () => new RegisterPage(this.page));
  }

  get reportsPage(): ReportsPage {
    return this.#member('reportsPage', () => new ReportsPage(this.page));
  }

  get siteHeader(): SiteHeader {
    return this.#member('siteHeader', () => new SiteHeader(this.page));
  }

  get teamPage(): TeamPage {
    return this.#member('teamPage', () => new TeamPage(this.page));
  }

  get ticketPage(): TicketPage {
    return this.#member('ticketPage', () => new TicketPage(this.page));
  }

  get ticketsPage(): TicketsPage {
    return this.#member('ticketsPage', () => new TicketsPage(this.page));
  }

  #member<T>(name: string, create: () => T): T {
    if (!this.#members.has(name)) this.#members.set(name, create());
    return this.#members.get(name) as T;
  }
}

/** The page objects of `page`. Fixtures only. */
export function createApp(page: Page): App {
  return new App(page);
}

import { expect, type Locator, type Page } from '@playwright/test';
import { step } from '../step';

/** The bar on top of every page after login: menu, the signed-in user, `Log out`. */
export class SiteHeader {
  constructor(readonly page: Page) {}

  /** Plain text with no role or label, so it is found by test id. */
  get userName(): Locator {
    return this.page.getByTestId('current-user-name');
  }

  /** Plain text with no role or label, so it is found by test id. */
  get userRole(): Locator {
    return this.page.getByTestId('current-user-role');
  }

  get teamLink(): Locator {
    return this.page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Team', exact: true });
  }

  get projectsLink(): Locator {
    return this.page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Projects', exact: true });
  }

  get ticketsLink(): Locator {
    return this.page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tickets', exact: true });
  }

  get reportsLink(): Locator {
    return this.page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Reports', exact: true });
  }

  get logOutButton(): Locator {
    return this.page.getByRole('button', { name: 'Log out', exact: true });
  }

  @step
  async openTeam(): Promise<void> {
    await this.teamLink.click();
  }

  @step
  async openProjects(): Promise<void> {
    await this.projectsLink.click();
  }

  @step
  async openTickets(): Promise<void> {
    await this.ticketsLink.click();
  }

  @step
  async openReports(): Promise<void> {
    await this.reportsLink.click();
  }

  @step
  async expectSignedInAs(name: string, role: 'admin' | 'tester'): Promise<void> {
    await expect(this.userName).toHaveText(name);
    await expect(this.userRole).toHaveText(role);
    await expect(this.logOutButton).toBeVisible();
  }
}

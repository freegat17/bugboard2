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

  get logOutButton(): Locator {
    return this.page.getByRole('button', { name: 'Log out', exact: true });
  }

  @step
  async expectSignedInAs(name: string, role: 'admin' | 'tester'): Promise<void> {
    await expect(this.userName).toHaveText(name);
    await expect(this.userRole).toHaveText(role);
    await expect(this.logOutButton).toBeVisible();
  }
}

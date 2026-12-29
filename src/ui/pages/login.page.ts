import { expect, type Locator, type Page } from '@playwright/test';
import { webUrl } from '../../config/urls';
import { step } from '../step';

/** `#/login`: a registered user signs in. */
export class LoginPage {
  constructor(readonly page: Page) {}

  get heading(): Locator {
    return this.page.getByRole('heading', { name: 'Log in to BugBoard', exact: true });
  }

  get emailInput(): Locator {
    return this.page.getByLabel('Email', { exact: true });
  }

  get passwordInput(): Locator {
    return this.page.getByLabel('Password', { exact: true });
  }

  get logInButton(): Locator {
    return this.page.getByRole('button', { name: 'Log in', exact: true });
  }

  @step
  async open(): Promise<void> {
    const response = await this.page.goto(webUrl('#/login'));
    expect(response === null || response.ok(), `#/login answered ${response?.status()}`).toBe(true);
    await expect(this.heading).toBeVisible();
  }

  @step
  async logIn(account: { email: string; password: string }): Promise<void> {
    await this.emailInput.fill(account.email);
    await this.passwordInput.fill(account.password);
    await this.logInButton.click();
  }
}

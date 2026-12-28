import { expect, type Locator, type Page } from '@playwright/test';
import type { Registration } from '@test-data/registration';
import { webUrl } from '../../config/urls';
import { step } from '../step';

/** `#/register`: a visitor creates a workspace and becomes its admin. */
export class RegisterPage {
  constructor(readonly page: Page) {}

  /** The link on the login page that leads here. */
  get createWorkspaceLink(): Locator {
    return this.page.getByRole('link', { name: 'Create a workspace', exact: true });
  }

  get heading(): Locator {
    return this.page.getByRole('heading', { name: 'Create a workspace', exact: true });
  }

  get nameInput(): Locator {
    return this.page.getByLabel('Your name', { exact: true });
  }

  get emailInput(): Locator {
    return this.page.getByLabel('Email', { exact: true });
  }

  get passwordInput(): Locator {
    return this.page.getByLabel('Password (8 characters or more)', { exact: true });
  }

  get createWorkspaceButton(): Locator {
    return this.page.getByRole('button', { name: 'Create workspace', exact: true });
  }

  /** Through the login page: opening `#/register` directly lands on the login page. */
  @step
  async open(): Promise<void> {
    const response = await this.page.goto(webUrl('#/login'));
    expect(response === null || response.ok(), `#/login answered ${response?.status()}`).toBe(true);
    await this.createWorkspaceLink.click();
    await expect(this.heading).toBeVisible();
  }

  @step
  async createWorkspace(account: Registration): Promise<void> {
    await this.nameInput.fill(account.name);
    await this.emailInput.fill(account.email);
    await this.passwordInput.fill(account.password);
    await this.createWorkspaceButton.click();
  }
}

import type { Locator, Page } from '@playwright/test';
import { step } from '../step';

/** The `New ticket` dialog over the ticket list. */
export class NewTicketDialog {
  constructor(readonly page: Page) {}

  get root(): Locator {
    return this.page.getByRole('dialog', { name: 'New ticket' });
  }

  get projectSelect(): Locator {
    return this.root.getByRole('combobox', { name: 'Project', exact: true });
  }

  get titleInput(): Locator {
    return this.root.getByLabel('Title', { exact: true });
  }

  get createButton(): Locator {
    return this.root.getByRole('button', { name: 'Create ticket', exact: true });
  }

  /** The same as `createTicket`, for a chosen project instead of the offered one. */
  @step
  async createTicketIn(project: { key: string; name: string }, title: string): Promise<void> {
    await this.projectSelect.selectOption({ label: `${project.key} · ${project.name}` });
    await this.titleInput.fill(title);
    await this.createButton.click();
  }

  /** Types the title, leaves the other fields as offered, and creates the ticket. */
  @step
  async createTicket(title: string): Promise<void> {
    await this.titleInput.fill(title);
    await this.createButton.click();
  }
}

import type { Locator, Page } from '@playwright/test';
import { step } from '../step';

/** The `New ticket` dialog over the ticket list. */
export class NewTicketDialog {
  constructor(readonly page: Page) {}

  get root(): Locator {
    return this.page.getByRole('dialog', { name: 'New ticket' });
  }

  get titleInput(): Locator {
    return this.root.getByLabel('Title', { exact: true });
  }

  get createButton(): Locator {
    return this.root.getByRole('button', { name: 'Create ticket', exact: true });
  }

  /** Types the title, leaves the other fields as offered, and creates the ticket. */
  @step
  async createTicket(title: string): Promise<void> {
    await this.titleInput.fill(title);
    await this.createButton.click();
  }
}

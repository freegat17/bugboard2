import { expect, type Locator, type Page } from '@playwright/test';
import { step } from '../step';
import type { TicketStatus } from './tickets.page';

/** Copy the ticket page shows. */
export const TICKET_COPY = {
  created: 'Ticket created',
} as const;

/** `#/tickets/<id>`: one ticket. */
export class TicketPage {
  constructor(readonly page: Page) {}

  /** The key and the title, for example `DEMO-12 Typo`. */
  get heading(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  get titleInput(): Locator {
    return this.page.getByLabel('Title', { exact: true });
  }

  /** Plain text with no role or label, so it is found by test id. */
  get status(): Locator {
    return this.page.getByTestId('ticket-status');
  }

  /** The short message that confirms an action. */
  get toast(): Locator {
    return this.page.getByRole('status');
  }

  get backToTicketsLink(): Locator {
    return this.page.getByRole('link', { name: 'Back to tickets', exact: true });
  }

  /** The side panel: status, the buttons that change it, reporter and dates. */
  get sidePanel(): Locator {
    return this.page.getByRole('complementary');
  }

  /** Open → In progress. Returns once the page shows the new status. */
  @step
  async startWork(): Promise<void> {
    await this.changeStatus('Start work', 'In progress');
  }

  /** In progress → Resolved. */
  @step
  async resolve(): Promise<void> {
    await this.changeStatus('Resolve', 'Resolved');
  }

  /** Resolved → Closed. Only an admin can. */
  @step
  async close(): Promise<void> {
    await this.changeStatus('Close', 'Closed');
  }

  private async changeStatus(button: string, status: TicketStatus): Promise<void> {
    await this.sidePanel.getByRole('button', { name: button, exact: true }).click();
    await expect(this.status).toHaveText(status);
  }

  /** The page of the ticket with this title is on screen, in this status. */
  @step
  async expectTicket(title: string, status: TicketStatus): Promise<void> {
    await expect(this.page).toHaveURL(/#\/tickets\/\d+$/);
    await expect(this.heading).toHaveText(new RegExp(`^DEMO-\\d+\\s*${title}$`));
    await expect(this.titleInput).toHaveValue(title);
    await expect(this.status).toHaveText(status);
  }

  @step
  async goBackToTickets(): Promise<void> {
    await this.backToTicketsLink.click();
  }
}

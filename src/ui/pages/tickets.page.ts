import { expect, type Locator, type Page } from '@playwright/test';
import { webUrl } from '../../config/urls';
import { step } from '../step';

/** A status as the screen names it. */
export type TicketStatus = 'Open' | 'In progress' | 'Resolved' | 'Closed';

/** `#/tickets`: the ticket list, the first page after registration. */
export class TicketsPage {
  constructor(readonly page: Page) {}

  get heading(): Locator {
    return this.page.getByRole('heading', { name: 'Tickets', exact: true });
  }

  get newTicketButton(): Locator {
    return this.page.getByRole('button', { name: 'New ticket', exact: true });
  }

  /** The row of one ticket, found by its title. */
  row(title: string): Locator {
    return this.page.getByRole('row').filter({ has: this.page.getByRole('link', { name: title, exact: true }) });
  }

  @step
  async open(): Promise<void> {
    const response = await this.page.goto(webUrl('#/tickets'));
    expect(response === null || response.ok(), `#/tickets answered ${response?.status()}`).toBe(true);
    await this.expectOpen();
  }

  @step
  async expectOpen(): Promise<void> {
    await expect(this.page).toHaveURL(/#\/tickets$/);
    await expect(this.heading).toBeVisible();
  }

  @step
  async startNewTicket(): Promise<void> {
    await this.newTicketButton.click();
  }

  @step
  async openTicket(title: string): Promise<void> {
    await this.page.getByRole('link', { name: title, exact: true }).click();
  }

  /** Status cells have no name of their own, so they are found by test id inside the row. */
  @step
  async expectTicketStatus(title: string, status: TicketStatus): Promise<void> {
    await expect(this.row(title).getByTestId('ticket-status')).toHaveText(status);
  }
}

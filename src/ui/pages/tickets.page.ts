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

  get rows(): Locator {
    return this.page.getByRole('table').getByRole('row');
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

  /** Loads the page again, so what it shows next comes from the server. */
  @step
  async reload(): Promise<void> {
    await this.page.reload();
    await this.expectOpen();
  }

  @step
  async startNewTicket(): Promise<void> {
    await this.newTicketButton.click();
  }

  @step
  async openTicket(title: string): Promise<void> {
    await this.page.getByRole('link', { name: title, exact: true }).click();
  }

  /** The ticket's key starts with the key of its project. Key cells are found by test id inside the row. */
  @step
  async expectTicketProject(title: string, projectKey: string): Promise<void> {
    await expect(this.row(title).getByTestId('ticket-key')).toHaveText(new RegExp(`^${projectKey}-\\d+$`));
  }

  /** The list holds `others` tickets, and none of them has this title. */
  @step
  async expectWithout(title: string, others: number): Promise<void> {
    // The count first, one row more for the header: a list that is still loading has no rows at all.
    await expect(this.rows).toHaveCount(others + 1);
    await expect(this.row(title)).toHaveCount(0);
  }

  /** The `Assignee` column of the ticket's row. */
  @step
  async expectTicketAssignee(title: string, name: string): Promise<void> {
    await expect(this.row(title).getByTestId('ticket-assignee')).toHaveText(name);
  }

  /** Status cells have no name of their own, so they are found by test id inside the row. */
  @step
  async expectTicketStatus(title: string, status: TicketStatus): Promise<void> {
    await expect(this.row(title).getByTestId('ticket-status')).toHaveText(status);
  }
}

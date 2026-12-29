import { expect, type Locator, type Page } from '@playwright/test';
import { step } from '../step';
import type { TicketStatus } from './tickets.page';

/** Copy the ticket page shows. */
export const TICKET_COPY = {
  created: 'Ticket created',
  deleted: 'Ticket deleted',
  deletionQuestion: 'Delete this ticket with all its comments?',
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

  /**
   * The short message with exactly this text. Messages stack and stay for about 4 seconds, so before an
   * action its message is waited out: an older one must not answer for the new action.
   */
  toast(text: string): Locator {
    return this.page.getByRole('status').and(this.page.getByText(text, { exact: true }));
  }

  get backToTicketsLink(): Locator {
    return this.page.getByRole('link', { name: 'Back to tickets', exact: true });
  }

  /** The side panel: status, the buttons that change it, reporter and dates. */
  get sidePanel(): Locator {
    return this.page.getByRole('complementary');
  }

  get closeButton(): Locator {
    return this.sidePanel.getByRole('button', { name: 'Close', exact: true });
  }

  get reopenButton(): Locator {
    return this.sidePanel.getByRole('button', { name: 'Reopen', exact: true });
  }

  get deleteButton(): Locator {
    return this.sidePanel.getByRole('button', { name: 'Delete ticket', exact: true });
  }

  /** The window that asks before the ticket is deleted. It belongs to the page, not to the browser. */
  get confirmation(): Locator {
    return this.page.getByRole('dialog', { name: 'Confirmation' });
  }

  /** Presses `Delete ticket`. Returns once the page asks for a confirmation. */
  @step
  async askToDelete(): Promise<void> {
    await this.deleteButton.click();
    await expect(this.confirmation.getByText(TICKET_COPY.deletionQuestion, { exact: true })).toBeVisible();
  }

  @step
  async cancelDeletion(): Promise<void> {
    await this.confirmation.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(this.confirmation).toBeHidden();
  }

  /** Returns once the page confirms the deletion. */
  @step
  async confirmDeletion(): Promise<void> {
    await expect(this.toast(TICKET_COPY.deleted)).toHaveCount(0, { timeout: 10_000 });
    await this.confirmation.getByRole('button', { name: 'Delete ticket', exact: true }).click();
    await expect(this.toast(TICKET_COPY.deleted)).toBeVisible();
  }

  get assigneeSelect(): Locator {
    return this.page.getByRole('combobox', { name: 'Assignee', exact: true });
  }

  /** The chosen option has no role state to ask for, so it is found by CSS: its text is what the user reads. */
  get selectedAssignee(): Locator {
    return this.assigneeSelect.locator('option:checked');
  }

  get saveButton(): Locator {
    return this.page.getByRole('button', { name: 'Save changes', exact: true });
  }

  /** Chooses the assignee and saves. Returns once the service has accepted the change. */
  @step
  async assignTo(name: string): Promise<void> {
    await this.assigneeSelect.selectOption({ label: name });
    // The list already shows the choice before it is saved, and `Changes saved` toasts stack.
    const saved = this.page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && /\/tickets\/\d+$/.test(response.url()),
    );
    await this.saveButton.click();
    expect((await saved).status(), 'saving the ticket').toBe(200);
  }

  @step
  async expectAssignee(name: string): Promise<void> {
    await expect(this.selectedAssignee).toHaveText(name);
  }

  /** Loads the page again, so what it shows next comes from the server. */
  @step
  async reload(): Promise<void> {
    await this.page.reload();
  }

  /** A resolved ticket offers to reopen it but not to close it: what a tester sees. */
  @step
  async expectResolvedWithoutClose(): Promise<void> {
    // `Reopen` first: without it a panel that is still loading would pass the check below.
    await expect(this.reopenButton).toBeVisible();
    await expect(this.closeButton).toHaveCount(0);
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

  /** Takes a ticket that is `Open` to the given status, one allowed move at a time. */
  @step
  async moveFromOpenTo(status: TicketStatus): Promise<void> {
    const order: TicketStatus[] = ['Open', 'In progress', 'Resolved', 'Closed'];
    const moves = [() => this.startWork(), () => this.resolve(), () => this.close()];
    for (const move of moves.slice(0, order.indexOf(status))) await move();
  }

  private async changeStatus(button: string, status: TicketStatus): Promise<void> {
    await this.sidePanel.getByRole('button', { name: button, exact: true }).click();
    await expect(this.status).toHaveText(status);
  }

  /** The page of the ticket with this title is on screen, in this status. `DEMO` is the demo project. */
  @step
  async expectTicket(title: string, status: TicketStatus, projectKey = 'DEMO'): Promise<void> {
    await expect(this.page).toHaveURL(/#\/tickets\/\d+$/);
    await expect(this.heading).toHaveText(new RegExp(`^${projectKey}-\\d+\\s*${title}$`));
    await expect(this.titleInput).toHaveValue(title);
    await expect(this.status).toHaveText(status);
  }

  @step
  async goBackToTickets(): Promise<void> {
    await this.backToTicketsLink.click();
  }
}

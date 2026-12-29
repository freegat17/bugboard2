import { expect, type Locator, type Page } from '@playwright/test';
import { step } from '../step';
import type { TicketStatus } from './tickets.page';

/** `#/reports`: counts the tickets of one project, or of the whole workspace, by status. */
export class ReportsPage {
  constructor(readonly page: Page) {}

  get heading(): Locator {
    return this.page.getByRole('heading', { name: 'Reports', exact: true });
  }

  get scopeSelect(): Locator {
    return this.page.getByRole('combobox', { name: 'Scope', exact: true });
  }

  get buildReportButton(): Locator {
    return this.page.getByRole('button', { name: 'Build report', exact: true });
  }

  /** `Building report…`, then the badge `done`. Its role changes in between, so it is found by test id. */
  get reportStatus(): Locator {
    return this.page.getByTestId('report-status');
  }

  get rows(): Locator {
    return this.page.getByRole('table').getByRole('row');
  }

  /** The row of one status. */
  row(status: TicketStatus): Locator {
    return this.rows.filter({ has: this.page.getByRole('cell', { name: status, exact: true }) });
  }

  get totalRow(): Locator {
    return this.rows.filter({ has: this.page.getByRole('rowheader', { name: 'Total', exact: true }) });
  }

  @step
  async expectOpen(): Promise<void> {
    await expect(this.page).toHaveURL(/#\/reports$/);
    await expect(this.heading).toBeVisible();
  }

  /** The project can be chosen for a report. An option of a closed list is never "visible", so it is counted. */
  @step
  async expectScopeOffers(project: { key: string; name: string }): Promise<void> {
    const option = this.scopeSelect.getByRole('option', { name: `${project.key} · ${project.name}`, exact: true });
    await expect(option).toHaveCount(1);
  }

  /** Chooses the project and builds its report. Returns once the report is done. */
  @step
  async buildReport(project: { key: string; name: string }): Promise<void> {
    await this.scopeSelect.selectOption({ label: `${project.key} · ${project.name}` });
    await this.buildReportButton.click();
    // The service builds the report in the background: a few seconds, longer than the default wait.
    await expect(this.reportStatus).toHaveText('done', { timeout: 20_000 });
  }

  /** The table holds exactly these counts, and their sum as the total. */
  @step
  async expectCounts(counts: Record<TicketStatus, number>): Promise<void> {
    // The header, four statuses and the total.
    await expect(this.rows).toHaveCount(6);
    for (const [status, count] of Object.entries(counts) as [TicketStatus, number][]) {
      await expect(this.row(status).getByRole('cell')).toHaveText([status, String(count)]);
    }
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
    await expect(this.totalRow.getByRole('cell')).toHaveText([String(total)]);
  }
}

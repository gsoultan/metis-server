import { expect, type Locator, type Page } from '@playwright/test';

/** The designer's canvas, step settings and toolbar, by what a person sees. */
export class Designer {
  constructor(readonly page: Page) {}

  get canvas(): Locator {
    return this.page.getByRole('application');
  }

  /** A step on the canvas, found by the name written on it. */
  step(name: string): Locator {
    return this.canvas.getByRole('group').filter({ has: this.page.getByText(name, { exact: true }) });
  }

  /** The settings panel of the selected step. */
  settings(stepName?: string): Locator {
    return this.page.getByRole('complementary', { name: stepName ? `Settings for ${stepName}` : /^Settings for / });
  }

  /** What the header says about saving: "Draft saved at …", "Unsaved changes", … */
  get status(): Locator {
    return this.page.getByRole('status').filter({ hasText: /draft|saved|live|deployed|step/i }).first();
  }

  get checksButton(): Locator {
    return this.page.getByRole('button', { name: /^Checks:/ });
  }

  async openFromProcesses(processName: string): Promise<void> {
    await this.page.goto('/models?tab=processes');
    await this.page.getByRole('button', { name: `Edit ${processName}` }).click();
    await expect(this.canvas).toBeVisible();
  }

  async select(stepName: string): Promise<Locator> {
    await this.step(stepName).click();
    const panel = this.settings(stepName);
    await expect(panel).toBeVisible();
    return panel;
  }

  async openTab(stepName: string, tab: 'About' | 'Setup' | 'Data' | 'Checks'): Promise<Locator> {
    const panel = await this.select(stepName);
    await panel.getByRole('tab', { name: tab }).click();
    return panel.getByRole('tabpanel', { name: tab });
  }

  /**
   * Deploys what is on the canvas as the live version, through whatever the
   * designer asks first: the checklist when there are warnings, and, from the
   * second version on, whether the new one goes live now or is staged.
   */
  async deploy(version: string): Promise<void> {
    const page = this.page;
    await page.getByRole('button', { name: 'Deploy', exact: true }).click();
    const checklist = page.getByRole('dialog', { name: 'Pre-deployment Checklist' });
    const confirm = page.getByRole('dialog', { name: new RegExp(`^Deploy .* ${version}$`) });
    const deployed = page.getByText('Process definition deployed successfully!');
    await expect(checklist.or(confirm).or(deployed)).toBeVisible();
    if (await checklist.isVisible()) await checklist.getByRole('button', { name: 'Deploy Anyway' }).click();
    await expect(confirm.or(deployed)).toBeVisible();
    if (await confirm.isVisible()) {
      await expect(confirm.getByRole('radio', { name: new RegExp(`Make ${version} the live version`) })).toBeChecked();
      await confirm.getByRole('button', { name: `Deploy ${version} live` }).click();
    }
    await expect(deployed).toBeVisible();
  }
}

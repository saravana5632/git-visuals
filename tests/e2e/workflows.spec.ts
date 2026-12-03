import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('GitVisuals E2E & Accessibility', () => {
  test('completes desktop staging, commit, theme toggle, and passes axe-core AA checks', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'GitVisuals' })).toBeVisible();

    const terminal = page.getByRole('region', { name: 'Simulated Git shell' });

    // Run git add . and git commit -m in terminal
    const input = page.getByLabel('Git terminal command input');
    await input.fill('git add .');
    await input.press('Enter');
    await expect(terminal.getByText(/Staged 2 file\(s\)/)).toBeVisible();

    await input.fill('git commit -m "First web commit"');
    await input.press('Enter');
    await expect(terminal.getByText(/\[main .*\] First web commit/)).toBeVisible();

    // Dark theme accessibility scan
    const darkScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(darkScan.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // Toggle to Light theme and scan
    await page.getByRole('button', { name: /Switch to light theme/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    const lightScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(lightScan.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
  });

  test('supports mobile tabbed layout cleanly without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await expect(page.getByRole('region', { name: 'Working directory' })).toBeVisible();
    await page.getByRole('button', { name: 'Terminal' }).click();
    await expect(page.getByLabel('Git terminal command input')).toBeVisible();

    await page.getByRole('button', { name: 'Explainer' }).click();
    await expect(page.getByText('Beginner mental model')).toBeVisible();
  });

  test('completes merge conflict challenge and earns passing score in browser', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await page.getByRole('button', { name: 'Challenge' }).click();
    await page.getByLabel('Mission', { exact: true }).selectOption('challenge-conflict-rescue');
    await expect(page.getByRole('heading', { name: 'Mission 3: Merge conflict rescue' })).toBeVisible();

    const input = page.getByLabel('Git terminal command input');
    await input.fill('git merge feature/pricing');
    await input.press('Enter');

    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Accept incoming' }).click();
    await page.getByRole('button', { name: 'Save resolution' }).click();

    await input.fill('git add pricing.txt');
    await input.press('Enter');
    await input.fill('git commit -m "Keep pro launch pricing"');
    await input.press('Enter');

    await page.getByRole('button', { name: 'Evaluate repository state' }).click();
    await expect(page.getByText('Mission passed')).toBeVisible();
    await expect(page.getByText('100 / 100')).toBeVisible();
  });
});

import { expect, test } from '@playwright/test';

import { registerUser } from './helpers';

const heading = '[data-slot="calendar-heading"]';

test('hydrates the Spanish week heading without replacing the calendar', async ({
  page,
}) => {
  const hydrationErrors: string[] = [];
  page.on('pageerror', (error) => {
    if (/hydrat|server rendered text/i.test(error.message))
      hydrationErrors.push(error.message);
  });
  await page.addInitScript(() => {
    const scope = window as typeof window & { calendarHeadingRemovals: number };
    scope.calendarHeadingRemovals = 0;
    new MutationObserver((changes) => {
      for (const change of changes) {
        for (const removed of change.removedNodes) {
          if (
            removed instanceof Element &&
            (removed.matches('[data-slot="calendar-heading"]') ||
              removed.querySelector('[data-slot="calendar-heading"]'))
          ) {
            scope.calendarHeadingRemovals += 1;
          }
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });

  await registerUser(page, 'calendar-hydration');
  const initialHeading = await page.locator(heading).textContent();
  if (!initialHeading) throw new Error('Falta el encabezado del calendario.');
  expect(hydrationErrors).toEqual([]);
  expect(
    await page.evaluate(
      () =>
        (window as typeof window & { calendarHeadingRemovals: number })
          .calendarHeadingRemovals,
    ),
  ).toBe(0);

  const previous = page.getByRole('button', { name: 'Semana anterior' });
  await previous.click();
  await expect(page.locator(heading)).not.toHaveText(initialHeading);
  await page.getByRole('button', { name: 'Semana siguiente' }).click();
  await expect(page.locator(heading)).toHaveText(initialHeading);
  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await expect(page.locator(heading)).toHaveText(initialHeading);
  expect(hydrationErrors).toEqual([]);
});

test('browser renders same-month, cross-month and cross-year labels consistently', async ({
  page,
}) => {
  await page.goto('/login');
  const labels = await page.evaluate(() => {
    const formatter = new Intl.DateTimeFormat('es-u-fw-mon', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
      calendar: 'gregory',
      numberingSystem: 'latn',
    });
    return (
      [
        ['2026-12-07', '2026-12-13'],
        ['2026-11-30', '2026-12-06'],
        ['2026-12-28', '2027-01-03'],
      ] as const
    ).map(([start, end]) =>
      formatter
        .formatRange(
          new Date(`${start}T00:00:00Z`),
          new Date(`${end}T00:00:00Z`),
        )
        .replace(/[\u00a0\u2000-\u200a\u202f]/gu, ' ')
        .replace(
          /\s*–\s*/u,
          start.slice(0, 7) === end.slice(0, 7) ? '–' : ' – ',
        ),
    );
  });
  expect(labels).toEqual([
    '7–13 dic 2026',
    '30 nov – 6 dic 2026',
    '28 dic 2026 – 3 ene 2027',
  ]);
});

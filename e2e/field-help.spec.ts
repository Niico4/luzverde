import { expect, test } from '@playwright/test';

import { registerUser } from './helpers';

test('all credit field help opens by pointer and keyboard', async ({
  page,
}, testInfo) => {
  test.setTimeout(90_000);
  const touch = testInfo.project.name === 'mobile-chrome';
  const activate = (target: ReturnType<typeof page.getByRole>) =>
    touch ? target.tap() : target.click();

  await registerUser(page, 'field-help');
  await page.goto('/credits/new');
  await expect(
    page.getByText('Incluye las cuotas que ya pagaste.'),
  ).toBeVisible();

  async function checkHelp(label: string, content: RegExp) {
    const trigger = page.getByRole('button', { name: label, exact: true });
    const dialog = page.getByRole('dialog', { name: label, exact: true });
    await expect(trigger).toHaveAttribute('type', 'button');
    await activate(trigger);
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(content);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect
      .poll(() =>
        dialog.evaluate((node) => {
          const { top, right, bottom, left } = node.getBoundingClientRect();
          return (
            top >= 0 &&
            left >= 0 &&
            right <= innerWidth &&
            bottom <= innerHeight &&
            node.scrollWidth <= node.clientWidth
          );
        }),
      )
      .toBe(true);

    if (touch) await page.touchscreen.tap(8, 8);
    else await page.mouse.click(8, 8);
    await expect(dialog).toBeHidden();

    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }

  await checkHelp(
    'Información sobre el valor de cada cuota',
    /Importe acordado/,
  );
  await checkHelp('Información sobre el número de cuotas', /Otro plazo/);
  await checkHelp('Información sobre fecha de inicio', /adquiriste el crédito/);
  await checkHelp('Información sobre primer vencimiento', /primera cuota/);

  await page.getByRole('radio', { name: /Cuotas calculadas/ }).press('Space');
  await checkHelp('Información sobre el capital inicial', /Importe original/);
  await checkHelp('Información sobre la tasa de interés', /24 %/);
  await checkHelp('Información sobre el tipo de tasa', /efectiva anual/);

  await page
    .getByRole('switch', { name: /Registrar pagos anteriores/ })
    .press('Space');
  await checkHelp('Información sobre las cuotas pagadas', /cuotas completas/);
  const paid = page.getByRole('textbox', { name: 'Cuotas ya pagadas' });
  await paid.fill('1');
  await paid.press('Tab');
  await checkHelp(
    'Información sobre la Fecha del último pago',
    /fecha como referencia/,
  );
  await expect(page).toHaveURL(/\/credits\/new$/);
});

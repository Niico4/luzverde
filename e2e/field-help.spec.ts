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

  await expect(page.getByText('¿Ya pagaste algunas cuotas?')).toBeVisible();

  async function checkHelp(label: string, content: RegExp) {
    const trigger = page.getByRole('button', {
      name: label,
      exact: true,
    });

    const dialog = page.getByRole('dialog', {
      name: label,
      exact: true,
    });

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

    // React Aria hides the background from the accessibility tree while open.
    // Pick a viewport corner away from the popover to exercise outside dismissal.
    const bounds = await dialog.boundingBox();
    const viewport = page.viewportSize();
    if (!bounds || !viewport) throw new Error('No se pudo medir el popover');
    const y = bounds.y > 8 ? 8 : viewport.height - 8;
    if (touch) await page.touchscreen.tap(8, y);
    else await page.mouse.click(8, y);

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
    /valor mensual acordado/i,
  );

  await checkHelp('Información sobre el número de cuotas', /Otro plazo/i);

  await checkHelp(
    'Información sobre fecha de inicio',
    /adquiriste el crédito/i,
  );

  await checkHelp('Información sobre primer vencimiento', /primera cuota/i);

  const calculatedMode = page.getByRole('radio', {
    name: /^Quiero calcular mis cuotas/,
  });

  await calculatedMode.press('Space');
  await expect(calculatedMode).toBeChecked();

  await checkHelp(
    'Información sobre el importe del crédito',
    /dinero que recibiste originalmente/i,
  );

  await checkHelp('Información sobre la tasa de interés', /24 %/);

  await checkHelp('Información sobre el tipo de tasa', /efectiva anual/i);

  const historySwitch = page.getByRole('switch', {
    name: /¿Ya pagaste algunas cuotas\?/i,
  });

  await historySwitch.press('Space');

  await expect(historySwitch).toBeChecked();

  await checkHelp('Información sobre las cuotas pagadas', /cuotas completas/i);

  const paid = page.getByRole('textbox', {
    name: /^Cuotas pagadas/,
  });

  await paid.fill('1');
  await paid.press('Tab');

  await checkHelp(
    'Información sobre la fecha del último pago',
    /servirá como referencia/i,
  );

  await expect(page).toHaveURL(/\/credits\/new$/);
});

import { expect, test } from '@playwright/test';

import { registerUser } from './helpers';

const helpLabel = 'Información sobre el número de cuotas';

test.describe('ayuda contextual de campos', () => {
  test.beforeEach(async ({ page }) => {
    await registerUser(page, 'field-help');
    await page.goto('/credits/new');
    await expect(
      page.getByRole('heading', { name: 'Nuevo crédito' }),
    ).toBeVisible();
  });

  test('abre con clic o toque, cabe en el viewport y cierra al pulsar fuera', async ({
    page,
  }, testInfo) => {
    const isMobile = testInfo.project.name === 'mobile-chrome';
    const trigger = page.getByRole('button', { name: helpLabel });

    await expect(trigger).toBeVisible();
    await expect(
      page.getByText('Incluye las cuotas que ya pagaste.'),
    ).toBeVisible();

    await trigger.scrollIntoViewIfNeeded();
    const triggerBox = await trigger.boundingBox();
    expect(triggerBox).not.toBeNull();

    if (isMobile) {
      await trigger.tap();
    } else {
      await trigger.click();
    }

    const dialog = page.getByRole('dialog', { name: helpLabel });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      'Si tu plazo no aparece en la lista, selecciona Otro plazo.',
    );

    const dialogBox = await dialog.boundingBox();
    const viewport = page.viewportSize();
    expect(dialogBox).not.toBeNull();
    expect(viewport).not.toBeNull();
    expect(dialogBox?.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox?.y).toBeGreaterThanOrEqual(0);
    expect((dialogBox?.x ?? 0) + (dialogBox?.width ?? 0)).toBeLessThanOrEqual(
      viewport?.width ?? 0,
    );
    expect((dialogBox?.y ?? 0) + (dialogBox?.height ?? 0)).toBeLessThanOrEqual(
      viewport?.height ?? 0,
    );

    if (isMobile) {
      await page.touchscreen.tap(8, 8);
    } else {
      await page.mouse.click(8, 8);
    }

    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/credits\/new$/);

    const hitX = (triggerBox?.x ?? 0) + (triggerBox?.width ?? 0) / 2 + 9;
    const hitY = (triggerBox?.y ?? 0) + (triggerBox?.height ?? 0) / 2;

    if (isMobile) {
      await page.touchscreen.tap(hitX, hitY);
    } else {
      await page.mouse.click(hitX, hitY);
    }

    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('abre con Enter y Espacio, cierra con Escape y devuelve el foco', async ({
    page,
  }) => {
    const trigger = page.getByRole('button', { name: helpLabel });
    const dialog = page.getByRole('dialog', { name: helpLabel });

    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await page.keyboard.press('Space');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await expect(page).toHaveURL(/\/credits\/new$/);
    await expect(
      page.getByRole('button', { name: 'Crear crédito' }),
    ).toBeEnabled();
  });
});

import { expect, test } from '@playwright/test';

import { registerUser } from './helpers';

for (const entry of ['settings', 'account menu'] as const) {
  test(`submits feedback from ${entry} without waiting for Linear`, async ({
    page,
  }) => {
    await registerUser(page, 'feedback');
    if (entry === 'settings') {
      await page.goto('/settings');
      await page
        .getByRole('button', { name: 'Enviar comentarios' })
        .press('Enter');
    } else {
      await page.getByRole('button', { name: /Menú de cuenta/ }).click();
      await page
        .getByRole('menuitem', { name: 'Enviar comentarios' })
        .press('Enter');
    }

    const dialog = page.getByRole('dialog', { name: 'Enviar comentarios' });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText(/No incluyas datos financieros/),
    ).toBeVisible();
    await expect(dialog.getByText(/Compartiremos con Linear/)).toBeVisible();
    await dialog
      .getByRole('radio', { name: 'Sugerir una mejora' })
      .press('Space');
    const description = dialog.getByRole('textbox', {
      name: '¿Qué te gustaría mejorar?',
    });
    await description.fill('Corto');
    const submit = dialog.getByRole('button', { name: 'Enviar comentario' });
    await submit.click();
    await expect(dialog.getByText('Cuéntanos un poco más.')).toBeVisible();
    await expect(description).toHaveValue('Corto');
    await description.fill('Comentario sintético de la suite local.');
    await submit.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('¡Gracias por tu comentario!')).toBeVisible();
  });
}

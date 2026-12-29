import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

import { addDays, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser, signOut } from './helpers';

test('pages incomes on the server and preserves the return context', async ({
  page,
}) => {
  const { email } = await registerUser(page, 'income-pages');
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      process.env.PLAYWRIGHT_DB_CONTAINER ?? 'supabase_db_luzverde',
      'psql',
      '-XqAt',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'postgres',
      '-d',
      'postgres',
    ],
    {
      encoding: 'utf8',
      input: `insert into public.incomes(user_id,title,amount,scheduled_date)
        select u.id, 'Página ingreso ' || n, 1.01,
          public.current_business_date() + n
        from auth.users u cross join generate_series(1,26) n
        where u.email = '${email}';`,
    },
  );
  await page.goto('/incomes?type=single&state=pending');
  await expect(
    page.getByRole('link', { name: /^Ver detalle: Página ingreso/ }),
  ).toHaveCount(25);
  await expect(page.getByText('26 ingresos')).toBeVisible();
  await page.getByRole('link', { name: 'Siguiente' }).click();
  await expect(page).toHaveURL(/\/incomes\?type=single&state=pending&page=2$/);
  await expect(
    page.getByRole('link', { name: /^Ver detalle: Página ingreso/ }),
  ).toHaveCount(1);
  await page
    .getByRole('link', { name: /^Ver detalle: Página ingreso/ })
    .first()
    .click();
  await expect(page).toHaveURL(
    /\/incomes\/[0-9a-f-]+\?type=single&state=pending&page=2$/,
  );
  await page.getByRole('link', { name: 'Mis ingresos' }).click();
  await expect(page).toHaveURL(/\/incomes\?type=single&state=pending&page=2$/);
  await page.goBack();
  await page.goForward();
  await expect(
    page.getByRole('link', { name: /^Ver detalle: Página ingreso/ }),
  ).toHaveCount(1);
  await chooseOption(page, /Estado/, 'Recibidos');
  await expect(page).toHaveURL(/\/incomes\?type=single&state=received$/);
  await page.goto('/incomes?type=single&state=pending&page=99');
  await expect(page).toHaveURL(/\/incomes\?type=single&state=pending&page=2$/);
  await page
    .getByRole('link', { name: /^Ver detalle: Página ingreso/ })
    .click();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar ingreso' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Eliminar ingreso' })
    .click();
  await expect(page).toHaveURL(/\/incomes\?type=single&state=pending$/);
  await expect(page.getByText('25 ingresos')).toBeVisible();
});

test('recovers a committed recurring creation after the SDK loses its response', async ({
  page,
}) => {
  const faultFile = process.env.INCOME_CREATE_FAULT_FILE;
  test.skip(!faultFile, 'Requires the local Supabase fault proxy.');
  if (!faultFile) return;

  const { email } = await registerUser(page, 'income-create-replay');
  expect(email).toMatch(/^income-create-replay-[a-z0-9-]+@example\.com$/);
  const counts = () =>
    execFileSync(
      'docker',
      [
        'exec',
        '-i',
        process.env.PLAYWRIGHT_DB_CONTAINER ?? 'supabase_db_luzverde',
        'psql',
        '-XqAt',
        '-v',
        'ON_ERROR_STOP=1',
        '-U',
        'postgres',
        '-d',
        'postgres',
      ],
      {
        encoding: 'utf8',
        input: `select
        (select count(*) from public.incomes where user_id=u.id and parent_recurring_id is null),
        (select count(*) from public.financial_events where user_id=u.id and event_type='INCOME_CREATED')
        from auth.users u where u.email='${email}';`,
      },
    ).trim();

  await page.goto('/incomes/new');
  const title = 'Serie con respuesta perdida';
  await page.getByRole('textbox', { name: /Nombre del ingreso/ }).fill(title);
  const amount = page.getByRole('textbox', { name: /^Importe/ });
  await amount.fill('100,49');
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Periódicamente/ }).press('Space');
  await chooseOption(page, /Cada cuánto se repite/, 'Semanal');
  const requests: (string | null)[] = [];
  page.on('request', (request) => {
    if (request.headers()['next-action']) requests.push(request.postData());
  });

  try {
    writeFileSync(faultFile, 'income-create-drop-response');
    await page
      .getByRole('button', { name: 'Crear ingreso', exact: true })
      .click();
    const warning = page
      .getByRole('alert')
      .filter({ hasText: 'La creación podría haberse completado' });
    await expect(warning).toBeVisible();
    expect(counts()).toBe('1|1');
    await expect(amount).not.toBeEditable();
    await expect(
      page.getByRole('button', { name: 'Abandonar intento y editar datos' }),
    ).toBeDisabled();

    // Even a changed DOM draft and a submit event cannot produce a new creation.
    await amount.evaluate((element: HTMLInputElement) => {
      element.value = '200,99';
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.form?.requestSubmit();
    });
    const retry = page.getByRole('button', { name: 'Reintentar creación' });
    await retry.click();
    await expect(warning).toBeVisible();
    await expect(retry).toBeEnabled();
    expect(counts()).toBe('1|1');

    writeFileSync(faultFile, 'healthy');
    await retry.click();
    await expect(page).toHaveURL(/\/incomes$/);
    expect(requests).toHaveLength(3);
    expect(requests[0]).toContain('"amount":"100.49"');
    expect(requests[1]).toBe(requests[0]);
    expect(requests[2]).toBe(requests[0]);
    expect(counts()).toBe('1|1');
  } finally {
    writeFileSync(faultFile, 'healthy');
  }
});

test('replays a future series closure after a lost response and returns to the list', async ({
  page,
}) => {
  await registerUser(page, 'income-close-replay');
  await page.goto('/incomes/new');
  const title = 'Serie futura para cerrar';
  await page.getByRole('textbox', { name: /Nombre del ingreso/ }).fill(title);
  await fillDate(page, 'Fecha prevista', addDays(todayInBogota(), 2));
  await page.getByRole('radio', { name: /^Periódicamente/ }).press('Space');
  await chooseOption(page, /Cada cuánto se repite/, 'Semanal');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('10');
  await page
    .getByRole('button', { name: 'Crear ingreso', exact: true })
    .click();
  await page.goto('/incomes?type=recurring');
  await page
    .getByRole('link', { name: `Ver detalle: ${title}`, exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]+\?type=recurring$/);
  await page.getByRole('button', { name: 'Finalizar recurrencia' }).click();
  const dialog = page.getByRole('dialog', { name: 'Finalizar recurrencia' });
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await expect(
    dialog.getByText(/ingreso original está pendiente y tiene fecha futura/),
  ).toBeVisible();
  let requests = 0;
  await page.route('**/incomes/*', async (route) => {
    if (!route.request().headers()['next-action']) return route.continue();
    if (++requests === 1) {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort();
      return;
    }
    await route.continue();
  });
  await dialog.getByRole('button', { name: 'Finalizar', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    'No pudimos confirmar el cierre',
  );
  await dialog.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page).toHaveURL(/\/incomes\?type=recurring$/);
  await expect(
    page.getByRole('link', { name: `Ver detalle: ${title}` }),
  ).toHaveCount(0);
  expect(requests).toBe(2);
});

test('keeps a stale edit draft and explicitly reloads the received version', async ({
  page,
  context,
}) => {
  await registerUser(page, 'income-edit-revision');
  await page.goto('/incomes/new');
  const name = page.getByRole('textbox', { name: /Nombre del ingreso/ });
  await name.fill('Ingreso con revisión');
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('10');
  await page
    .getByRole('button', { name: 'Crear ingreso', exact: true })
    .click();
  await page
    .getByRole('link', { name: 'Ver detalle: Ingreso con revisión' })
    .click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]+$/);
  const detail = new URL(page.url()).pathname;
  await page.goto(`${detail}/edit`);
  await name.fill('Mi borrador');

  const receiver = await context.newPage();
  await receiver.goto(detail);
  await receiver
    .getByRole('button', { name: 'Registrar ingreso recibido' })
    .click();
  await receiver
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click();
  await expect(
    receiver.getByText('Fecha de recepción', { exact: true }),
  ).toBeVisible();
  await receiver.close();

  const save = page.getByRole('button', { name: 'Guardar cambios' });
  await save.click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'El ingreso cambió' }),
  ).toBeVisible();
  await expect(name).toHaveValue('Mi borrador');
  await expect(save).toBeDisabled();
  await expect(
    page.getByRole('link', { name: /Consultar versión vigente/ }),
  ).toHaveAttribute('href', detail);
  await page
    .getByRole('button', {
      name: 'Descartar borrador y recargar',
    })
    .click();
  await expect(name).toHaveValue('Ingreso con revisión');
  await expect(save).toBeDisabled();
  await page
    .getByRole('checkbox', { name: /Entiendo y quiero guardar los cambios/ })
    .press('Space');
  await name.fill('Corrección confirmada');

  let writes = 0;
  await page.route('**/incomes/*/edit', async (route) => {
    if (!route.request().headers()['next-action']) return route.continue();
    writes++;
    const response = await route.fetch({ maxRedirects: 0 });
    expect(response.status()).toBeLessThan(400);
    await route.abort();
  });
  await save.click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'No pudimos confirmar los cambios' }),
  ).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(name).toHaveValue('Corrección confirmada');
  await page
    .getByRole('button', {
      name: 'Descartar borrador y recargar',
    })
    .click();
  await expect(name).toHaveValue('Corrección confirmada');
  await expect(save).toBeDisabled();
  expect(writes).toBe(1);
});

test('refreshes a stale receipt and replays an unconfirmed response with the same amount and key', async ({
  page,
  context,
}) => {
  await registerUser(page, 'income-receipt');
  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Recepción exacta');
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('100,49');
  await page
    .getByRole('button', { name: 'Crear ingreso', exact: true })
    .click();
  await page
    .getByRole('link', { name: 'Ver detalle: Recepción exacta' })
    .click();
  await page
    .getByRole('button', { name: 'Registrar ingreso recibido' })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Registrar ingreso recibido',
  });
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await expect(dialog.getByText('$100,49', { exact: true })).toBeVisible();

  const editor = await context.newPage();
  await editor.goto(`${new URL(page.url()).pathname}/edit`);
  await editor.getByRole('textbox', { name: /^Importe/ }).fill('100,50');
  await editor.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(editor).toHaveURL(/\/incomes$/);
  await editor.close();

  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('El importe cambió');
  await expect(
    dialog.getByRole('button', { name: 'Confirmar', exact: true }),
  ).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  const receiveButton = page.getByRole('button', {
    name: 'Registrar ingreso recibido',
  });
  await expect(receiveButton).toBeVisible();
  await receiveButton.click();
  await expect(dialog.getByText('$100,50', { exact: true })).toBeVisible();

  const requests: string[] = [];
  await page.route('**/incomes/*', async (route) => {
    if (!route.request().headers()['next-action']) return route.continue();
    requests.push(route.request().postData() ?? '');
    if (requests.length === 1) {
      const committed = await route.fetch();
      expect(committed.ok()).toBe(true);
      await route.abort();
      return;
    }
    await route.continue();
  });
  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('No pudimos confirmar');
  await expect(dialog.getByText('$100,50', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText('Fecha de recepción', { exact: true }),
  ).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toContain('"expectedAmount":"100.50"');
  expect(requests[1]).toBe(requests[0]);
});

test('income detail and edit reject malformed, missing and other users’ IDs', async ({
  page,
}) => {
  await registerUser(page, 'income-route-owner');
  const title = 'Ingreso privado para rutas';
  await page.goto('/incomes/new');
  await page.getByRole('textbox', { name: /Nombre del ingreso/ }).fill(title);
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('100');
  await page
    .getByRole('button', { name: 'Crear ingreso', exact: true })
    .click();
  await page.getByRole('link', { name: `Ver detalle: ${title}` }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const ownerPath = new URL(page.url()).pathname;
  await page.goto(`${ownerPath}/edit`);
  await expect(
    page.getByRole('textbox', { name: /Nombre del ingreso/ }),
  ).toHaveValue(title);

  await signOut(page);
  await registerUser(page, 'income-route-other');
  for (const path of [
    '/incomes/not-a-uuid',
    '/incomes/00000000-0000-0000-0000-000000000001',
    ownerPath,
  ]) {
    for (const suffix of ['', '/edit']) {
      await page.goto(`${path}${suffix}`);
      await expect(
        page.getByRole('heading', { name: 'No encontramos esta página' }),
      ).toBeVisible();
      await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    }
  }
});

test('shows a Server Action validation error on the income amount field', async ({
  page,
}) => {
  await registerUser(page, 'income-server-validation');
  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Validación');
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  const amount = page.getByRole('textbox', { name: /^Importe/ });
  await amount.fill('10');

  await page.route('**/incomes/new', async (route) => {
    const request = route.request();
    if (!request.headers()['next-action']) return route.continue();
    const body = request.postData() ?? '';
    expect(body).toContain('"amount":"10.00"');
    await route.continue({
      postData: body.replace('"amount":"10.00"', '"amount":"0"'),
    });
  });

  await page
    .getByRole('button', { name: 'Crear ingreso', exact: true })
    .click();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(/Ingresa un monto mayor a \$0/)).toBeVisible();
  await expect(page).toHaveURL(/\/incomes\/new$/);
});

test('creates received and future incomes', async ({ page }) => {
  await registerUser(page, 'income');

  await page.getByRole('button', { name: 'Anotar' }).click();
  await page.getByRole('link', { name: /Nuevo ingreso/ }).click();
  await expect(
    page.getByRole('button', { name: 'Crear ingreso', exact: true }),
  ).toHaveCount(1);
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Ingreso recibido E2E');
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('500000');
  await page
    .getByRole('checkbox', { name: /Ya recibí este dinero/ })
    .press('Space');
  await page.getByRole('button', { name: 'Crear ingreso' }).click();

  await expect(page).toHaveURL(/\/incomes$/, { timeout: 20_000 });
  const received = page.getByRole('link', {
    name: 'Ver detalle: Ingreso recibido E2E',
    exact: true,
  });
  await expect(received.getByText('Recibido', { exact: true })).toBeVisible();
  await expect(
    received.getByText('$500.000,00', { exact: true }),
  ).toBeVisible();

  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Ingreso futuro E2E');
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('250000');
  await fillDate(page, 'Fecha prevista', addDays(todayInBogota(), 14));
  await page.getByRole('button', { name: 'Crear ingreso' }).click();

  await expect(page).toHaveURL(/\/incomes$/, { timeout: 20_000 });
  const pending = page.getByRole('link', {
    name: 'Ver detalle: Ingreso futuro E2E',
    exact: true,
  });
  await expect(pending.getByText('Por recibir', { exact: true })).toBeVisible();
  await expect(pending.getByText('$250.000,00', { exact: true })).toBeVisible();

  const single = page.getByRole('tab', { name: 'Únicos' });
  await single.click();
  await expect(single).toHaveAttribute('aria-selected', 'true');
  await chooseOption(page, /Estado/, 'Por recibir');
  await expect(page).toHaveURL(/type=single&state=pending/);
  await pending.click();
  await expect(
    page.getByRole('heading', { name: 'Ingreso futuro E2E' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Mis ingresos' }).click();
  await expect(page).toHaveURL(/type=single&state=pending/);
  await page.goto('/incomes?type=recurring&state=pending');
  await expect(
    page.getByRole('link', { name: 'Limpiar filtros', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Ingreso futuro E2E')).toHaveCount(0);
  await page.goto('/dashboard');
  await expect(
    page.getByRole('region', { name: 'Agenda semanal' }).getByRole('link', {
      name: /Ingreso recibido E2E.*Recibido.*\$500\.000/,
    }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Ver panorama financiero' }).click();
  await expect(page).toHaveURL(/\/dashboard\/metrics$/);
  await expect(
    page.getByText('Saldo registrado', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Pagos registrados', { exact: true }),
  ).toBeVisible();
});

test('ends recurrence without removing the received income', async ({
  page,
}) => {
  await registerUser(page, 'recurrence');
  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Serie E2E');
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('textbox', { name: /^Importe/ }).fill('200000');
  await page.getByRole('radio', { name: /^Periódicamente/ }).press('Space');
  await chooseOption(page, /Cada cuánto se repite/, 'Semanal');
  await page
    .getByRole('checkbox', { name: /Ya recibí este dinero/ })
    .press('Space');
  await page.getByRole('button', { name: 'Crear ingreso' }).click();
  await expect(page).toHaveURL(/\/incomes$/);
  await chooseOption(page, /Estado/, 'Recibidos');
  await expect(page).toHaveURL(/state=received/);
  await expect(
    page.getByRole('link', { name: 'Ver detalle: Serie E2E' }),
  ).toHaveCount(1);
  await page.getByRole('link', { name: 'Ver detalle: Serie E2E' }).click();
  await page.getByRole('button', { name: 'Finalizar recurrencia' }).click();
  await page
    .getByRole('dialog', { name: 'Finalizar recurrencia' })
    .getByRole('button', { name: 'Finalizar', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Finalizar recurrencia' }),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Serie E2E', { exact: true })).toHaveCount(1);
  await expect(
    page.getByText('Este ingreso ya forma parte de tus ingresos reales.', {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar ingreso' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('checkbox').press('Space');
  await dialog.getByRole('button', { name: 'Eliminar ingreso' }).click();
  await expect(page).toHaveURL(/\/incomes\?state=received$/);
  await expect(page.getByText('Serie E2E', { exact: true })).toHaveCount(0);
});

test('requires a fresh delete confirmation after the income changed', async ({
  page,
  context,
}) => {
  await registerUser(page, 'income-delete-conflict');
  await page.goto('/incomes/new');
  const title = 'Ingreso para eliminar';
  await page.getByRole('textbox', { name: /Nombre del ingreso/ }).fill(title);
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('100');
  await page
    .getByRole('checkbox', { name: /Ya recibí este dinero/ })
    .press('Space');
  await page
    .getByRole('button', { name: 'Crear ingreso', exact: true })
    .click();
  await expect(page).toHaveURL(/\/incomes$/, { timeout: 20_000 });
  await page
    .getByRole('link', { name: `Ver detalle: ${title}`, exact: true })
    .click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]+$/);
  const detail = new URL(page.url()).pathname;

  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar ingreso' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  const confirmation = dialog.getByRole('checkbox');
  await confirmation.press('Space');
  await expect(confirmation).toBeChecked();
  await expect(
    dialog.getByRole('button', { name: 'Eliminar ingreso' }),
  ).toBeEnabled();

  const editor = await context.newPage();
  await editor.goto(`${detail}/edit`);
  await editor.getByRole('textbox', { name: /^Importe/ }).fill('150000');
  await editor
    .getByRole('checkbox', { name: /Entiendo y quiero guardar los cambios/ })
    .press('Space');
  await editor.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(editor).toHaveURL(/\/incomes$/);
  await editor.close();

  await dialog.getByRole('button', { name: 'Eliminar ingreso' }).click();
  await expect(dialog.getByRole('alert')).toContainText(
    'El ingreso cambió desde que abriste la confirmación',
  );
  await expect(
    dialog.getByRole('button', { name: 'Eliminar ingreso' }),
  ).toBeDisabled();
  await expect(dialog.getByRole('checkbox')).toBeDisabled();
  await expect(dialog.getByRole('checkbox')).not.toBeChecked();
  const consult = dialog.getByRole('link', {
    name: 'Consultar ingreso vigente (nueva pestaña)',
  });
  await expect(consult).toHaveAttribute('href', detail);
  await expect(consult).toHaveAttribute('target', '_blank');
  const reload = dialog.getByRole('button', {
    name: 'Descartar confirmación y recargar versión vigente',
  });
  await expect(reload).toBeVisible();
  await expect(reload).toBeFocused();

  await reload.click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('$150.000,00', { exact: true })).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar ingreso' }).click();
  const currentDialog = page.getByRole('alertdialog');
  await expect(currentDialog.getByRole('checkbox')).not.toBeChecked();
  await expect(
    currentDialog.getByRole('button', { name: 'Eliminar ingreso' }),
  ).toBeDisabled();
  await currentDialog.getByRole('checkbox').press('Space');
  await currentDialog.getByRole('button', { name: 'Eliminar ingreso' }).click();
  await expect(page).toHaveURL(/\/incomes$/);
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
});

test('a hidden category stays on its existing income but is not offered for new incomes', async ({
  page,
}) => {
  await registerUser(page, 'category');
  await page.goto('/incomes/new');
  await page
    .getByRole('textbox', { name: /Nombre del ingreso/ })
    .fill('Referencia histórica');
  await fillDate(page, 'Fecha prevista', todayInBogota());
  await page.getByRole('radio', { name: /^Una sola vez/ }).press('Space');
  await page.getByRole('textbox', { name: /^Importe/ }).fill('100');
  await chooseOption(page, /Categoría/, 'Salario');
  await page.getByRole('button', { name: 'Crear ingreso' }).click();
  await page
    .getByRole('link', { name: 'Ver detalle: Referencia histórica' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Referencia histórica' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Editar ingreso' }).click();
  await expect(page).toHaveURL(/\/incomes\/[0-9a-f-]+\/edit$/);
  const editUrl = page.url();
  await page.goto('/settings/categories');
  await page.getByRole('tab', { name: 'Ingresos', exact: true }).click();
  await page.getByRole('button', { name: 'Ocultar Salario' }).click();
  await expect(
    page.getByRole('button', { name: 'Mostrar Salario' }),
  ).toBeVisible();
  await page.goto('/incomes/new');
  await page.getByRole('button', { name: /Categoría/ }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await expect(page.getByRole('option', { name: 'Salario' })).toHaveCount(0);
  await page.goto(editUrl);
  await expect(
    page.getByRole('button', { name: /Categoría.*Salario|Salario.*Categoría/ }),
  ).toBeVisible();
});

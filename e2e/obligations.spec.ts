import { execFileSync } from 'node:child_process';
import { expect, type Page, test } from '@playwright/test';

import { addDays, formatDateLong, todayInBogota } from '../src/lib/dates';
import { chooseOption, fillDate, registerUser } from './helpers';

async function expectSummary(page: Page, amounts: string[]) {
  await expect(
    page
      .locator('main dl')
      .filter({ hasText: /Pagos vencidos|Cobros vencidos/ })
      .locator('dd'),
  ).toHaveText(amounts);
}

test('pages accounts, returns to the same view and recovers after deleting the last row', async ({
  page,
}) => {
  const { email } = await registerUser(page, 'obligations-pages');
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_luzverde',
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
      input: `insert into public.simple_accounts(
        user_id,title,type,initial_amount,remaining_balance,initial_due_date,due_date
      ) select u.id,'Cuenta escala '||n,'ACCOUNT_PAYABLE',10,10,
        public.current_business_date()+n,public.current_business_date()+n
        from auth.users u cross join generate_series(1,26) n
        where u.email='${email}';`,
    },
  );
  await page.goto('/obligations?view=accounts');
  await expect(page.locator('main li a')).toHaveCount(25);
  await page.getByRole('link', { name: 'Siguiente' }).click();
  await expect(page).toHaveURL(/view=accounts&page=2$/);
  await expect(page.locator('main li a')).toHaveCount(1);
  const searchRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/obligations' && url.searchParams.has('search'))
      searchRequests.push(url.searchParams.get('search') ?? '');
  });
  await page.getByLabel('Buscar cuentas').fill('Cuenta escala 26');
  await expect(page).toHaveURL(/view=accounts&search=Cuenta\+escala\+26$/);
  await expect(page.locator('main li a')).toHaveCount(1);
  expect(
    searchRequests.filter((term) => term === 'Cuenta escala 26').length,
  ).toBe(1);
  await page.getByLabel('Buscar cuentas').fill('Cuenta escala');
  await expect(page).toHaveURL(/view=accounts&search=Cuenta\+escala$/);
  await expect(page.locator('main li a')).toHaveCount(25);
  await page.getByLabel('Buscar cuentas').fill('Cuenta escala 26');
  await expect(page).toHaveURL(/view=accounts&search=Cuenta\+escala\+26$/);
  await page.goBack();
  await expect(page).toHaveURL(/view=accounts&page=2$/);
  await page.goForward();
  await expect(page).toHaveURL(/view=accounts&search=Cuenta\+escala\+26$/);
  await expect(page.getByLabel('Buscar cuentas')).toHaveValue(
    'Cuenta escala 26',
  );
  await page.getByLabel('Buscar cuentas').fill('');
  await expect(page).toHaveURL(/\/obligations\?view=accounts$/);
  await page.goBack();
  await expect(page).toHaveURL(/view=accounts&search=Cuenta\+escala\+26$/);
  await expect(page.getByLabel('Buscar cuentas')).toHaveValue(
    'Cuenta escala 26',
  );
  await page.goForward();
  await expect(page).toHaveURL(/\/obligations\?view=accounts$/);
  await expect(page.getByLabel('Buscar cuentas')).toHaveValue('');
  await page.goBack();
  await expect(page).toHaveURL(/view=accounts&search=Cuenta\+escala\+26$/);
  await page.goBack();
  await expect(page).toHaveURL(/view=accounts&page=2$/);
  await expect(page.locator('main li a')).toHaveCount(1);
  await page.getByLabel('Buscar cuentas').fill('pendiente');
  await page.goBack();
  await expect(page).toHaveURL(/\/obligations\?view=accounts$/);
  await expect(page.locator('main li a')).toHaveCount(25);
  await page.waitForTimeout(450);
  await expect(page).toHaveURL(/\/obligations\?view=accounts$/);
  await page.goForward();
  await expect(page).toHaveURL(/view=accounts&page=2$/);
  await expect(page.getByLabel('Buscar cuentas')).toHaveValue('');
  await page.locator('main li a').click();
  await expect(page).toHaveURL(/\/accounts\/[\da-f-]+\?view=accounts&page=2$/);
  await page.getByRole('link', { name: 'Mis cuentas' }).click();
  await expect(page).toHaveURL(/view=accounts&page=2$/);
  await expect(page.locator('main li a')).toHaveCount(1);
  await page.goBack();
  await expect(page).toHaveURL(/\/accounts\/[\da-f-]+\?view=accounts&page=2$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/obligations\?view=accounts&page=2$/);
  await expect(page.locator('main li a')).toHaveCount(1);
  await page.locator('main li a').click();
  await page.getByRole('button', { name: 'Más acciones' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar cuenta' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Eliminar cuenta' })
    .click();
  await expect(page).toHaveURL(/\/obligations\?view=accounts$/);
  await expect(page.locator('main li a')).toHaveCount(25);
  await page.goto('/obligations?view=accounts&page=2');
  await expect(page).toHaveURL(/\/obligations\?view=accounts$/);
  await page.goto('/obligations?view=accounts&search=Cuenta+escala+25');
  await expect(page.getByLabel('Buscar cuentas')).toHaveValue(
    'Cuenta escala 25',
  );
  await expect(page.locator('main li a')).toHaveCount(1);
  await page.getByLabel('Buscar cuentas').fill('debounce obsoleto');
  await chooseOption(page, /Movimiento/, 'Por cobrar');
  await expect(page).toHaveURL(
    /direction=ACCOUNT_RECEIVABLE&search=Cuenta\+escala\+25$/,
  );
  await page.waitForTimeout(450);
  await expect(page).toHaveURL(
    /direction=ACCOUNT_RECEIVABLE&search=Cuenta\+escala\+25$/,
  );
  await expect(page.getByLabel('Buscar cuentas')).toHaveValue(
    'Cuenta escala 25',
  );
  await page.getByLabel('Buscar cuentas').fill('otro debounce');
  await page.getByRole('tab', { name: 'Créditos' }).click();
  await expect(page).toHaveURL(/\/obligations\?view=credits$/);
  await page.waitForTimeout(450);
  await expect(page).toHaveURL(/\/obligations\?view=credits$/);
  await page.goBack();
  await expect(page).toHaveURL(
    /direction=ACCOUNT_RECEIVABLE&search=Cuenta\+escala\+25$/,
  );
  await expect(page.getByLabel('Buscar cuentas')).toHaveValue(
    'Cuenta escala 25',
  );
});

test('keeps global balances across panels, filters and normalized search', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await registerUser(page, 'obligations');
  await page.goto('/obligations?view=invalid');
  await expect(page.getByRole('tab', { name: 'Todo' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByText('Nada pendiente por ahora')).toBeVisible();
  await expectSummary(page, ['$0', '$0', '$0', '$0']);
  for (const [tab, empty] of [
    ['Créditos', 'Aún no tienes créditos'],
    ['Cuentas', 'Aún no tienes cuentas'],
  ] as const) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(page.getByText(empty)).toBeVisible();
  }
  let receivableUrl = '';
  for (const [name, amount, days, receivable] of [
    ['Matrícula', '120', -3, true],
    ['Alquiler', '75', -1, false],
  ] as const) {
    await page.goto('/accounts/new');
    if (receivable)
      await page
        .getByRole('radio', { name: /^Cuenta por cobrar/ })
        .press('Space');
    await page.getByRole('textbox', { name: /Nombre de la cuenta/ }).fill(name);
    await page.getByRole('textbox', { name: /Importe total/ }).fill(amount);
    await fillDate(
      page,
      receivable ? 'Fecha límite de cobro' : 'Fecha límite de pago',
      addDays(todayInBogota(), days),
    );
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page).toHaveURL(/\/accounts\/[\da-f-]+$/);
    if (receivable) receivableUrl = page.url();
  }
  await page.goto('/obligations?view=all');
  const totals = ['$75', '$75', '$120', '$120'];
  await expectSummary(page, totals);
  const items = page.locator('main li a');
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText('Matrícula');
  await chooseOption(page, /Orden/, 'Más reciente');
  await expect(items.first()).toContainText('Alquiler');
  await chooseOption(page, /Movimiento/, 'Por cobrar');
  await expect(items).toHaveCount(1);
  await expectSummary(page, totals);
  await page.getByRole('link', { name: 'Limpiar', exact: true }).click();
  await expect(items).toHaveCount(2);
  await page.getByRole('tab', { name: 'Créditos' }).click();
  await expectSummary(page, totals);
  await expect(page.getByText('Aún no tienes créditos')).toBeVisible();
  await page.getByRole('tab', { name: 'Cuentas' }).click();
  await expect(page).toHaveURL(/view=accounts$/);
  const search = page.getByLabel('Buscar cuentas');
  await search.fill('  MATRICULA ');
  await expect(items).toHaveCount(1);
  await expect(page.getByRole('link', { name: /Matrícula/ })).toBeVisible();
  await expectSummary(page, totals);
  await search.fill('ninguna');
  await expect(page.getByText('No encontramos cuentas')).toBeVisible();
  await page.getByRole('link', { name: 'Limpiar filtros' }).click();
  await expect(items).toHaveCount(2);
  await page.getByRole('link', { name: /Matrícula/ }).click();
  await expect(page).toHaveURL(`${receivableUrl}?view=accounts`);
  await page.getByRole('button', { name: 'Reprogramar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Reprogramar cuenta' });
  await expect(dialog).toBeVisible();
  const effective = addDays(todayInBogota(), 8);
  await fillDate(page, 'Nueva fecha de vencimiento', effective);
  await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  const reschedule = page
    .getByRole('region', { name: 'Historial de reprogramaciones' })
    .getByRole('listitem');
  await expect(reschedule).toHaveCount(1);
  await expect(
    reschedule.getByText(formatDateLong(effective), { exact: true }),
  ).toHaveAttribute('datetime', effective);
  await page.goto('/obligations');
  await expectSummary(page, ['$75', '$75', '$120', '$0']);
  await expect(items.last()).toContainText('Matrícula');
});

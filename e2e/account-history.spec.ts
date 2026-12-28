import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

import { registerUser, signOut } from './helpers';

test('paginates complete account histories without changing the account', async ({
  page,
  baseURL,
}) => {
  test.skip(
    process.env.ACCOUNT_HISTORY_LOCAL_FIXTURE !== '1' ||
      !baseURL ||
      new URL(baseURL).hostname !== '127.0.0.1',
    'Requiere Supabase Docker local para el fixture masivo.',
  );
  test.setTimeout(180_000);
  const { email } = await registerUser(page, 'account-history');
  expect(email).toMatch(/^account-history-[a-z0-9-]+@example\.com$/);
  const fixture = JSON.parse(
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
        input: `
          begin;
          select user_id as owner, id as session from auth.sessions
            where user_id=(select id from auth.users where email='${email}')
            order by created_at desc limit 1 \\gset
          select set_config('request.jwt.claims', json_build_object(
            'role','authenticated','sub',:'owner','session_id',:'session')::text, true) as claims \\gset
          select public.create_simple_account('Historial masivo',null,null,null,'ACCOUNT_PAYABLE',
            2000,public.current_business_date()+1) as account \\gset
          select public.create_simple_account('Historial vacío',null,null,null,'ACCOUNT_PAYABLE',
            20,public.current_business_date()+1) as empty \\gset
          ${Array.from(
            { length: 26 },
            (_, index) => `
              select public.reschedule_simple_account(:'account',
                public.current_business_date()+${index + 2},'Cambio ${index + 2}',
                (select edit_revision from public.simple_accounts_decimal where id=:'account'),
                gen_random_uuid()) \\gset`,
          ).join('\n')}
          select count(public.pay_simple_account(:'account',1,gen_random_uuid())) as payments
            from generate_series(1,1001) \\gset
          select json_build_object('account',:'account','empty',:'empty','paymentIds',
            (select json_agg(id order by business_date desc, recorded_at desc, id desc)
              from public.payments where simple_account_id=:'account'));
          commit;
        `,
      },
    ),
  ) as { account: string; empty: string; paymentIds: string[] };
  expect(fixture.paymentIds).toHaveLength(1001);

  const path = `/accounts/${fixture.account}`;
  await page.goto(path);
  const payments = page.getByRole('region', { name: 'Historial de pagos' });
  const changes = page.getByRole('region', {
    name: 'Historial de reprogramaciones',
  });
  const summary = page.getByRole('region', { name: 'Resumen de la cuenta' });
  await expect(payments).toContainText('1001 movimientos');
  await expect(changes).toContainText('26 cambios');
  await expect(payments.getByRole('listitem')).toHaveCount(25);
  await changes.getByRole('link', { name: 'Siguiente' }).click();
  await expect(changes.getByRole('listitem')).toHaveCount(1);
  await expect(changes.getByRole('link', { name: 'Anterior' })).toBeVisible();
  await expect(changes.getByRole('link', { name: 'Siguiente' })).toHaveCount(0);

  for (let offset = 0; offset < fixture.paymentIds.length; offset += 25) {
    const ids = fixture.paymentIds.slice(offset, offset + 25);
    await expect(payments.getByRole('listitem')).toHaveCount(ids.length);
    expect(
      await payments
        .getByRole('listitem')
        .evaluateAll((rows) => rows.map((row) => row.id)),
    ).toEqual(ids.map((id) => `movimiento-${id}`));
    if (offset + 25 < fixture.paymentIds.length) {
      await payments.getByRole('link', { name: 'Siguiente' }).click();
      await expect(payments).toContainText(`Página ${offset / 25 + 2}`);
    }
  }
  await expect(changes.getByRole('listitem')).toHaveCount(1);
  await expect(payments.getByRole('link', { name: 'Siguiente' })).toHaveCount(
    0,
  );
  await expect(
    summary.getByRole('heading', { name: '$999,00', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Reprogramada', { exact: true }).first(),
  ).toBeVisible();
  await page.goto(`${path}/edit`);
  await expect(page.getByText('Esta cuenta no se puede editar')).toBeVisible();
  const oldest = fixture.paymentIds.at(-1);
  await page.goto(`${path}?movement=${oldest}#movimiento-${oldest}`);
  await expect(payments.getByRole('listitem')).toHaveCount(1);
  await expect(payments.locator(`[id="movimiento-${oldest}"]`)).toBeVisible();
  await page.goto(`${path}?paymentsPage=9999`);
  await expect(payments.getByRole('listitem')).toHaveCount(25);

  await page.goto(`/accounts/${fixture.empty}`);
  await expect(payments).toContainText('0 movimientos');
  await expect(payments).toContainText('Aún no hay pagos registrados');
  await signOut(page);
  await registerUser(page, 'account-history-other');
  await page.goto(`${path}?paymentsPage=41&reschedulesPage=2`);
  await expect(payments).toHaveCount(0);
  await expect(page.getByText('Historial masivo')).toHaveCount(0);
});

import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

import { registerUser } from './helpers';

const captureDir = join(process.cwd(), 'artifacts', 'p7.2.2');

for (const { name, width, height } of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test.describe(`${name} navigation feedback`, () => {
    test.use({
      viewport: { width, height },
      isMobile: name === 'mobile',
      hasTouch: name === 'mobile',
      deviceScaleFactor: 1,
    });

    test('shows pending feedback without changing navigation or return geometry', async ({
      page,
    }) => {
      const { email } = await registerUser(page, `navigation-${name}`);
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
          ) select u.id,'Cuenta navegación '||n,'ACCOUNT_PAYABLE',10,10,
            public.current_business_date()+n,public.current_business_date()+n
            from auth.users u cross join generate_series(1,26) n
            where u.email='${email}';`,
        },
      );

      if (process.env.P7_CAPTURE === '1')
        await mkdir(captureDir, { recursive: true });

      const delayedRequests: string[] = [];
      let responseDelay = name === 'desktop' ? 700 : 300;
      await page.route(/_rsc=/, async (route) => {
        const requestUrl = new URL(route.request().url());
        if (
          !['/obligations', '/accounts', '/incomes'].some(
            (path) =>
              requestUrl.pathname === path ||
              requestUrl.pathname.startsWith(`${path}/`),
          )
        ) {
          await route.continue();
          return;
        }
        delayedRequests.push(requestUrl.pathname);
        const response = await route.fetch();
        await new Promise((resolve) => setTimeout(resolve, responseDelay));
        await route.fulfill({ response });
      });

      const nav = page.getByRole('navigation', {
        name: 'Navegación principal',
      });
      const obligations = nav.getByRole('link', { name: 'Obligaciones' });
      const navBox = await obligations.boundingBox();
      if (process.env.P7_CAPTURE === '1') {
        await page.screenshot({
          path: join(captureDir, `${name}-dashboard-normal.png`),
        });
      }
      await obligations.click();
      await expect(obligations.getByRole('status')).toHaveText(
        'Abriendo pantalla…',
      );
      await expect(page).toHaveURL(/\/dashboard/);
      expect(await obligations.boundingBox()).toMatchObject({
        width: navBox?.width,
        height: navBox?.height,
      });
      if (process.env.P7_CAPTURE === '1') {
        await page.screenshot({
          path: join(captureDir, `${name}-nav-pending.png`),
        });
      }
      await expect(page).toHaveURL(/\/obligations$/);
      await expect(obligations.getByRole('status')).toHaveCount(0);
      expect(
        delayedRequests.filter((path) => path === '/obligations'),
      ).toHaveLength(1);

      await page.getByRole('tab', { name: 'Cuentas' }).click();
      await expect(
        page.getByRole('tab', { name: /Cuentas/ }).getByRole('status'),
      ).toBeVisible();
      await expect(page).toHaveURL(/view=accounts/);
      await expect(
        page.getByRole('tab', { name: /Cuentas/ }).getByRole('status'),
      ).toHaveCount(0);
      if (process.env.P7_CAPTURE === '1') {
        await page.screenshot({
          path: join(captureDir, `${name}-accounts-normal.png`),
        });
      }

      const next = page.getByRole('link', { name: 'Siguiente' });
      await next.click();
      await expect(next.getByRole('status')).toBeVisible();
      await expect(page).toHaveURL(/page=2/);
      await expect(page.locator('main li a')).toHaveCount(1);
      const detail = page.locator('main li a').first();
      await detail.click();
      await expect(detail.getByRole('status')).toBeVisible();
      await expect(page).toHaveURL(
        /\/accounts\/[\da-f-]+\?view=accounts&page=2/,
      );
      const back = page.getByRole('link', { name: 'Mis cuentas' });
      const backBox = await back.boundingBox();
      if (process.env.P7_CAPTURE === '1') {
        await page.screenshot({
          path: join(captureDir, `${name}-detail-normal.png`),
        });
      }
      await back.click();
      await expect(back.getByRole('status')).toHaveText('Abriendo pantalla…');
      expect(await back.boundingBox()).toMatchObject({
        width: backBox?.width,
        height: backBox?.height,
      });
      if (process.env.P7_CAPTURE === '1') {
        await page.screenshot({
          path: join(captureDir, `${name}-return-pending.png`),
        });
      }
      await expect(page).toHaveURL(/view=accounts&page=2/);
      await expect(page.getByRole('link', { name: 'Mis cuentas' })).toHaveCount(
        0,
      );
      await page.goBack();
      await expect(page).toHaveURL(
        /\/accounts\/[\da-f-]+\?view=accounts&page=2/,
      );
      await page.goForward();
      await expect(page).toHaveURL(/view=accounts&page=2/);

      const search = page.getByRole('searchbox', { name: 'Buscar cuentas' });
      await search.fill('Cuenta navegación 26');
      await expect(page.getByText('Preparando búsqueda…')).toBeVisible();
      if (process.env.P7_CAPTURE === '1') {
        await page.screenshot({
          path: join(captureDir, `${name}-search-pending.png`),
        });
      }
      await expect(page).toHaveURL(/search=Cuenta\+navegaci%C3%B3n\+26/);
      await expect(search).toHaveValue('Cuenta navegación 26');
      await expect(page.getByText('Actualizando…')).toHaveCount(0);
      await expect(page.locator('main li a')).toHaveCount(1);

      responseDelay = 700;
      const firstSearchRequest = page.waitForRequest((request) =>
        request.url().includes('search=Cuenta+navegaci%C3%B3n+1'),
      );
      await search.fill('Cuenta navegación 1');
      await firstSearchRequest;
      await expect(page.getByText('Actualizando…')).toBeVisible();
      await search.fill('Cuenta navegación 2');
      await expect(page).toHaveURL(/search=Cuenta\+navegaci%C3%B3n\+2/);
      await expect(search).toHaveValue('Cuenta navegación 2');
      await expect(page.getByText('Actualizando…')).toHaveCount(0);
      await search.fill('Cuenta navegación 26');
      await expect(page).toHaveURL(/search=Cuenta\+navegaci%C3%B3n\+26/);

      await page.locator('main li a').first().click();
      await expect(page).toHaveURL(/\/accounts\/[\da-f-]+/);
      await page.getByRole('button', { name: 'Más acciones' }).click();
      await page.getByRole('menuitem', { name: 'Editar' }).click();
      await expect(
        page.getByRole('button', { name: 'Más acciones' }).getByRole('status'),
      ).toHaveText('Abriendo edición…');
      await expect(page).toHaveURL(/\/accounts\/[\da-f-]+\/edit/);
      await page.getByRole('link', { name: 'Volver a la cuenta' }).click();
      await expect(page).toHaveURL(/\/accounts\/[\da-f-]+$/);

      const incomes = nav.getByRole('link', { name: 'Ingresos' });
      await incomes.click();
      await expect(incomes.getByRole('status')).toBeVisible();
      await nav.getByRole('link', { name: 'Inicio' }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await page.waitForTimeout(750);
      await expect(nav.getByRole('status')).toHaveCount(0);
      await page.unroute(/_rsc=/);
      await incomes.click();
      await expect(page).toHaveURL(/\/incomes$/);
      await expect(nav.getByRole('status')).toHaveCount(0);
    });
  });
}

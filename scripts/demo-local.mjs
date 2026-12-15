import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

import { addDays, todayInBogota } from '../src/lib/dates.ts';

// Solo loopback: el puerto alternativo corresponde al stack desechable de auditoría.
const auditWorkdir = process.env.AUDIT_SUPABASE_WORKDIR;
const origin = auditWorkdir
  ? 'http://127.0.0.1:54521'
  : 'http://127.0.0.1:54321';
const status = JSON.parse(
  execFileSync(
    'npx',
    [
      'supabase',
      ...(auditWorkdir ? ['--workdir', auditWorkdir] : []),
      'status',
      '-o',
      'json',
    ],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  ),
);
if (status.API_URL !== origin || !status.PUBLISHABLE_KEY) {
  throw new Error('Se requiere el stack local de LuzVerde.');
}
const client = createClient(origin, status.PUBLISHABLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
  global: {
    fetch(input, init) {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.origin !== origin) throw new Error('Destino no local.');
      return fetch(input, { ...init, redirect: 'error' });
    },
  },
});

const today = todayInBogota();
const onDay = (offset) => addDays(today, offset);
const email = `demo-${today}@example.com`;
const credentials = { email, password: 'LuzVerde-Demo-Local1' };

async function authenticate() {
  const login = await client.auth.signInWithPassword(credentials);
  if (!login.error) return login.data.user;
  if (login.error.code !== 'invalid_credentials') throw login.error;
  const signup = await client.auth.signUp({
    ...credentials,
    options: {
      data: {
        legal: {
          adult: true,
          accepted: true,
          authorized: true,
          terms: '1',
          privacy: '1',
        },
        first_name: 'Mariana',
        last_name: 'Demo',
      },
    },
  });
  if (signup.error) throw signup.error;
  if (!signup.data.session)
    throw new Error('Se requiere Auth local sin confirmación por correo.');
  return signup.data.user;
}

async function rpc(name, parameters) {
  const { data, error } = await client.rpc(name, parameters);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data;
}

async function category(userId, scope, name) {
  const lookup = () =>
    client
      .from('categories')
      .select('id')
      .eq('user_id', userId)
      .eq('entity_scope', scope)
      .eq('name', name)
      .maybeSingle()
      .throwOnError();
  const { data } = await lookup();
  if (data) return data.id;
  const created = await client.rpc('create_category', {
    p_entity_scope: scope,
    p_name: name,
  });
  if (!created.error) return created.data;
  // Otra ejecución pudo crearla entre la lectura y la RPC.
  const retry = await lookup();
  if (retry.data) return retry.data.id;
  throw new Error(`create_category: ${created.error.message}`);
}

// Identificadores de operación estables, únicos dentro de cada cuenta demo.
const key = (id) => `45cde3dc-b5af-4057-8642-${String(id).padStart(12, '0')}`;

async function seed() {
  const user = await authenticate();
  await rpc('update_notification_preferences', { p_email_enabled: false });
  const creditCategory = await category(
    user.id,
    'CREDIT',
    'Equipamiento del estudio',
  );
  const accountCategory = await category(
    user.id,
    'SIMPLE_ACCOUNT',
    'Proyectos compartidos',
  );
  const incomeCategory = await category(user.id, 'INCOME', 'Trabajo creativo');

  for (const [id, title, principal, firstDue, paid] of [
    [1, 'Portátil de trabajo', '6400000.00', -40, 1],
    [2, 'Equipo fotográfico', '3850000.00', 1, 0],
  ]) {
    await rpc('create_credit', {
      p_request_id: key(id),
      p_title: title,
      p_creditor_name: 'Cooperativa del estudio',
      p_category_id: creditCategory,
      p_description: null,
      p_principal: principal,
      p_interest_rate: '18.50',
      p_rate_type: 'EA',
      p_installment_count: 12,
      p_start_date: onDay(firstDue - 28),
      p_first_due_date: onDay(firstDue),
      p_historical_paid_installments: paid,
      p_historical_paid_on: paid ? onDay(firstDue) : null,
    });
  }
  for (const [id, type, title, party, total, partial, due] of [
    [
      3,
      'ACCOUNT_PAYABLE',
      'Alquiler del estudio',
      'Casa Taller',
      '1450000.49',
      '450000.00',
      -2,
    ],
    [
      4,
      'ACCOUNT_RECEIVABLE',
      'Producción de catálogo',
      'Editorial Horizonte',
      '2100000.00',
      '800000.50',
      0,
    ],
    [
      20,
      'ACCOUNT_PAYABLE',
      'Internet del taller',
      'Red Local',
      '119900.00',
      null,
      -1,
    ],
    [
      21,
      'ACCOUNT_RECEIVABLE',
      'Diseño de etiquetas',
      'Café del Valle',
      '480000.00',
      null,
      -2,
    ],
    [
      22,
      'ACCOUNT_PAYABLE',
      'Impresión de pruebas',
      'Gráficas Norte',
      '237500.00',
      null,
      -3,
    ],
    [
      23,
      'ACCOUNT_RECEIVABLE',
      'Sesión de retratos',
      'Teatro Central',
      '650000.00',
      null,
      -3,
    ],
    [
      24,
      'ACCOUNT_PAYABLE',
      'Marcos para exposición',
      'Maderas Sur',
      '382000.00',
      null,
      -5,
    ],
    [
      25,
      'ACCOUNT_RECEIVABLE',
      'Edición de fotografías',
      'Revista Patio',
      '795000.00',
      null,
      -7,
    ],
    [
      26,
      'ACCOUNT_PAYABLE',
      'Mensajería de originales',
      'Ruta Urbana',
      '68500.00',
      null,
      -8,
    ],
    [
      27,
      'ACCOUNT_RECEIVABLE',
      'Diseño de afiches',
      'Festival del Río',
      '520000.00',
      null,
      -12,
    ],
    [
      30,
      'ACCOUNT_PAYABLE',
      'Impresión de postales',
      'Taller Tinta',
      '184500.00',
      null,
      0,
    ],
    [
      31,
      'ACCOUNT_RECEIVABLE',
      'Fotografía de producto',
      'Mercado Botánico',
      '640000.00',
      null,
      0,
    ],
    [
      32,
      'ACCOUNT_PAYABLE',
      'Alquiler de iluminación',
      'Luz de Patio',
      '275000.00',
      null,
      0,
    ],
    [
      33,
      'ACCOUNT_RECEIVABLE',
      'Licencia de ilustración',
      'Ediciones Ceiba',
      '920000.00',
      null,
      0,
    ],
    [
      34,
      'ACCOUNT_PAYABLE',
      'Entrega de catálogos',
      'Envíos Centro',
      '48500.50',
      null,
      0,
    ],
    [
      40,
      'ACCOUNT_RECEIVABLE',
      'Anticipo de mural',
      'Biblioteca del Parque',
      '850000.00',
      null,
      1,
    ],
    [
      41,
      'ACCOUNT_PAYABLE',
      'Papel para acuarela',
      'Papelería Nube',
      '156800.00',
      null,
      2,
    ],
    [
      42,
      'ACCOUNT_RECEIVABLE',
      'Retoque de retratos',
      'Estudio Naranjo',
      '315000.00',
      null,
      2,
    ],
    [
      43,
      'ACCOUNT_PAYABLE',
      'Montaje de exhibición',
      'Taller Roble',
      '427500.50',
      null,
      3,
    ],
    [
      44,
      'ACCOUNT_RECEIVABLE',
      'Diseño de cubierta',
      'Librería del Sur',
      '560000.00',
      null,
      4,
    ],
    [
      45,
      'ACCOUNT_PAYABLE',
      'Transporte de paneles',
      'Fletes Rivera',
      '128000.00',
      null,
      5,
    ],
    [
      46,
      'ACCOUNT_RECEIVABLE',
      'Registro de concierto',
      'Colectivo Sonoro',
      '745000.00',
      null,
      6,
    ],
    [
      47,
      'ACCOUNT_PAYABLE',
      'Encuadernación de muestras',
      'Oficio Papel',
      '193200.00',
      null,
      7,
    ],
    [
      48,
      'ACCOUNT_RECEIVABLE',
      'Entrega de bocetos',
      'Casa Jacaranda',
      '380000.00',
      null,
      7,
    ],
  ]) {
    const account = await rpc('create_simple_account', {
      p_request_id: key(id),
      p_type: type,
      p_title: title,
      p_description: null,
      p_counterparty_name: party,
      p_category_id: accountCategory,
      p_amount: total,
      p_due_date: onDay(due),
    });
    if (partial !== null) {
      await rpc('pay_simple_account', {
        p_idempotency_key: key(10 + id),
        p_account_id: account,
        p_amount: partial,
      });
    }
  }
  for (const [id, title, amount, frequency, offset] of [
    [5, 'Ilustración por encargo', '720000.00', null, 0],
    [6, 'Dirección de arte', '3200000.00', 'MONTHLY', -30],
    [7, 'Taller de fotografía', '680000.00', 'SEMIMONTHLY', -16],
  ]) {
    await rpc('create_income', {
      p_request_id: key(id),
      p_title: title,
      p_category_id: incomeCategory,
      p_description: null,
      p_amount: amount,
      p_is_recurring: frequency !== null,
      p_frequency: frequency,
      p_scheduled_date: onDay(offset),
      p_received: true,
    });
  }
  await rpc('refresh_my_financial_state', {});
  process.stdout.write(
    `Demo preparada para ${today}. Usuario local: ${email}\n`,
  );
}

await seed();

import Decimal from 'decimal.js';

/**
 * Individual persisted amounts are NUMERIC(14,2): up to 999,999,999,999.99.
 * Calculated totals and percentages are intentionally not capped by this value.
 */
export const MAX_MONEY_AMOUNT = '999999999999.99';

const MONEY_PRECISION = 28;
const MONEY_DECIMAL_PLACES = 2;
const MONEY_ROUNDING = Decimal.ROUND_HALF_UP;
const DECIMAL_TEXT_PATTERN = /^-?\d+(?:\.\d+)?$/;
const AMOUNT_INPUT_PATTERN = /^\d+(?:[.,]\d{1,2})?$/;

// Isolate the configuration instead of mutating decimal.js globally.
const MoneyDecimal = Decimal.clone({
  precision: MONEY_PRECISION,
  rounding: MONEY_ROUNDING,
});
const ZERO = new MoneyDecimal(0);

export type MoneyValue = string | number | Decimal;

function normalizeZero(value: Decimal): Decimal {
  return value.isZero() ? ZERO : value;
}

function isSafeFiniteNumber(value: number): boolean {
  if (!Number.isFinite(value)) return false;

  return Number.isInteger(value)
    ? Number.isSafeInteger(value)
    : Math.abs(value) <= Number.MAX_SAFE_INTEGER;
}

function assertSafeNumber(value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError('Monetary value must be finite');
  }

  if (!isSafeFiniteNumber(value)) {
    throw new RangeError('Monetary value must be a safe number');
  }
}

function parseMoney(value: MoneyValue): Decimal {
  if (typeof value === 'string') {
    if (!DECIMAL_TEXT_PATTERN.test(value)) {
      throw new TypeError(`Invalid monetary value: ${value}`);
    }

    const parsed = new MoneyDecimal(value);

    if (!parsed.isFinite()) {
      throw new RangeError(`Monetary value must be finite: ${value}`);
    }

    return normalizeZero(parsed);
  }

  if (typeof value === 'number') {
    assertSafeNumber(value);

    const parsed = new MoneyDecimal(value);

    if (!parsed.isFinite()) {
      throw new RangeError(`Monetary value must be finite: ${value}`);
    }

    return normalizeZero(parsed);
  }

  if (Decimal.isDecimal(value)) {
    if (!value.isFinite()) {
      throw new RangeError('Monetary value must be finite');
    }

    return normalizeZero(new MoneyDecimal(value));
  }

  throw new TypeError('Invalid monetary value');
}

/**
 * Parses a monetary value as an exact decimal. Missing and empty values are
 * zero; invalid strings, non-finite values and unsafe numbers are rejected.
 */
export function money(value: MoneyValue | null | undefined): Decimal {
  if (value === null || value === undefined || value === '') {
    return ZERO;
  }

  return parseMoney(value);
}

export function roundMoney(value: MoneyValue | null | undefined): Decimal {
  return normalizeZero(
    money(value).toDecimalPlaces(MONEY_DECIMAL_PLACES, MONEY_ROUNDING),
  );
}

export function addMoney(
  ...values: Array<MoneyValue | null | undefined>
): Decimal {
  return values.reduce<Decimal>(
    (total, value) => total.plus(money(value)),
    ZERO,
  );
}

export function sumMoney<T>(
  items: readonly T[],
  pick: (item: T) => MoneyValue | null | undefined,
): Decimal {
  return items.reduce<Decimal>(
    (total, item) => total.plus(money(pick(item))),
    ZERO,
  );
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function splitRoundedMoney(value: MoneyValue | null | undefined) {
  const amount = roundMoney(value);
  const [whole = '0', cents = '00'] = amount.abs().toFixed(2).split('.');

  return {
    negative: amount.isNegative(),
    whole: groupThousands(whole),
    cents,
  };
}

export function formatCOP(value: MoneyValue | null | undefined): string {
  const { negative, whole, cents } = splitRoundedMoney(value);
  const sign = negative ? '-' : '';
  const decimalPart = cents === '00' ? '' : `,${cents}`;

  return `${sign}$${whole}${decimalPart}`;
}

export function formatCOPDecimal(value: MoneyValue | null | undefined): string {
  const { negative, whole, cents } = splitRoundedMoney(value);
  const sign = negative ? '-' : '';

  return `${sign}$${whole},${cents}`;
}

export function formatCOPAccessible(
  value: MoneyValue | null | undefined,
): string {
  const amount = roundMoney(value);
  const sign = amount.isNegative() ? 'menos ' : '';
  const [whole = '0', cents = '00'] = amount.abs().toFixed(2).split('.');
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const wholeLabel = whole === '1' ? 'peso' : 'pesos';
  const centsDigits = cents === '00' ? null : cents.replace(/^0+/, '');
  const centsLabel = centsDigits === '1' ? 'centavo' : 'centavos';
  const decimalPart =
    centsDigits === null ? '' : ` con ${centsDigits} ${centsLabel}`;

  return `${sign}${groupedWhole} ${wholeLabel}${decimalPart}`;
}

/** Validates an ungrouped amount before producing canonical decimal text. */
export function parseAmountInput(raw: unknown): string | null {
  if (typeof raw === 'number') {
    if (!isSafeFiniteNumber(raw)) return null;
  } else if (typeof raw !== 'string') {
    return null;
  }

  const text = String(raw).trim();

  if (!AMOUNT_INPUT_PATTERN.test(text)) return null;

  const value = money(text.replace(',', '.'));

  return value.lte(MAX_MONEY_AMOUNT) ? value.toFixed(2) : null;
}

export function formatAmountInput(
  value: MoneyValue | null | undefined,
): string {
  if (value === null || value === undefined || value === '') return '';

  const [whole = '0', cents = '00'] = roundMoney(value).toFixed(2).split('.');

  return cents === '00' ? whole : `${whole},${cents}`;
}

export function percent(value: MoneyValue): string {
  return `${roundMoney(value).toString()}%`;
}

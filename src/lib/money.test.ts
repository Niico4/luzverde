import Decimal from 'decimal.js';
import { describe, expect, it } from 'vitest';

import {
  addMoney,
  formatAmountInput,
  formatCOP,
  formatCOPAccessible,
  formatCOPDecimal,
  MAX_MONEY_AMOUNT,
  money,
  parseAmountInput,
  percent,
  roundMoney,
  sumMoney,
} from './money';

describe('money parsing and arithmetic', () => {
  it('treats missing and empty values as zero without preserving negative zero', () => {
    for (const value of [null, undefined, '']) {
      const parsed = money(value);
      expect(parsed.isZero()).toBe(true);
      expect(parsed.isNegative()).toBe(false);
    }

    expect(money('-0').isZero()).toBe(true);
    expect(money('-0').isNegative()).toBe(false);
    expect(money(-0).isNegative()).toBe(false);
    expect(money(new Decimal('-0.00')).isNegative()).toBe(false);
    expect(money(new Decimal('123.45')).toFixed(2)).toBe('123.45');
  });

  it('keeps exact decimal values and arithmetic without binary float noise', () => {
    expect(money('1234.50').toFixed(2)).toBe('1234.50');
    expect(money('-10.005').toString()).toBe('-10.005');
    expect(money('0001.20').toFixed(2)).toBe('1.20');
    expect(money('0.1').plus(money('0.2')).toString()).toBe('0.3');
    expect(money(0.1).plus(money(0.2)).toString()).toBe('0.3');
    expect(addMoney('0.1', '0.2', '-0.3').toString()).toBe('0');
    expect(addMoney().toString()).toBe('0');
    expect(sumMoney([], (value: string) => value).toString()).toBe('0');
    expect(
      addMoney(...Array.from({ length: 360 }, () => '0.01')).toFixed(2),
    ).toBe('3.60');
    expect(
      sumMoney(['0.10', '0.20', null, undefined, ''], (value) => value).toFixed(
        2,
      ),
    ).toBe('0.30');
  });

  it('rejects invalid strings, non-finite numbers and unsafe number values', () => {
    for (const value of [
      ' ',
      ' 100',
      '100 ',
      '1,23',
      '1.234.567',
      '$100',
      '1e3',
      '0x10',
      '1_000',
      '.5',
      '5.',
      '+100',
      'Infinity',
      'NaN',
      'abc',
    ]) {
      expect(() => money(value)).toThrow();
    }

    for (const value of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
      -Number.MAX_SAFE_INTEGER - 1,
    ]) {
      expect(() => money(value)).toThrow();
    }

    expect(money('9007199254740993').toFixed(0)).toBe('9007199254740993');

    for (const value of [
      new Decimal(Number.NaN),
      new Decimal(Number.POSITIVE_INFINITY),
      new Decimal(Number.NEGATIVE_INFINITY),
    ]) {
      expect(() => money(value)).toThrow();
    }
  });

  it('rounds half up at the cent level for positive and negative values', () => {
    expect(roundMoney('10.005').toFixed(2)).toBe('10.01');
    expect(roundMoney('10.004').toFixed(2)).toBe('10.00');
    expect(roundMoney('-10.005').toFixed(2)).toBe('-10.01');
    expect(roundMoney('-10.004').toFixed(2)).toBe('-10.00');
    expect(roundMoney('0.004').toFixed(2)).toBe('0.00');

    const negativeZero = roundMoney('-0.004');
    expect(negativeZero.toFixed(2)).toBe('0.00');
    expect(negativeZero.isNegative()).toBe(false);
  });

  it('sums large monetary totals without losing cents', () => {
    const items = Array.from({ length: 360 }, () => MAX_MONEY_AMOUNT);
    expect(sumMoney(items, (value) => value).toFixed(2)).toBe(
      '359999999999996.40',
    );
    expect(addMoney(...items).toFixed(2)).toBe('359999999999996.40');
  });

  it('keeps decimal.js configuration isolated from the rest of the application', () => {
    expect(Decimal.precision).toBe(20);
    expect(new Decimal('1').div('3').toString()).toBe('0.33333333333333333333');
    expect(money('1').div('3').toString()).toBe(
      '0.3333333333333333333333333333',
    );
  });
});

describe('money formatting', () => {
  it('formats COP with thousands separators and no decimals', () => {
    expect(formatCOP(10345000)).toBe('$10.345.000');
    expect(formatCOP(396533)).toBe('$396.533');
    expect(formatCOP(0)).toBe('$0');
    expect(formatCOP(-1500)).toBe('-$1.500');
    expect(formatCOP('10.00')).toBe('$10');
    expect(formatCOP('10.005')).toBe('$10,01');
    expect(formatCOP(money('1234.50'))).toBe('$1.234,50');
    expect(formatCOP('-10.005')).toBe('-$10,01');
    expect(formatCOP('0.01')).toBe('$0,01');
    expect(formatCOP('0.004')).toBe('$0');
    expect(formatCOP('-0.004')).toBe('$0');
    expect(formatCOP(null)).toBe('$0');
    expect(formatCOP(undefined)).toBe('$0');
    expect(formatCOP('')).toBe('$0');
  });

  it('formats cents only when explicitly requested', () => {
    expect(formatCOPDecimal('93452.51')).toBe('$93.452,51');
    expect(formatCOPDecimal(1000)).toBe('$1.000,00');
    expect(formatCOPDecimal('-1234.5')).toBe('-$1.234,50');
    expect(formatCOPDecimal('-0.004')).toBe('$0,00');
    expect(formatCOPDecimal(roundMoney('10.005'))).toBe('$10,01');
    expect(formatCOPDecimal(null)).toBe('$0,00');
  });

  it('formats large values and calculated totals beyond the input limit', () => {
    expect(formatCOP('70999999999999.29')).toBe('$70.999.999.999.999,29');
    expect(formatCOP('999999999999.99')).toBe('$999.999.999.999,99');
    expect(formatCOP('1000000000000')).toBe('$1.000.000.000.000');
  });

  it('produces an accessible spoken amount with singular and plural labels', () => {
    expect(formatCOPAccessible(1234567)).toBe('1 234 567 pesos');
    expect(formatCOPAccessible(-500)).toBe('menos 500 pesos');
    expect(formatCOPAccessible(0)).toBe('0 pesos');
    expect(formatCOPAccessible(1)).toBe('1 peso');
    expect(formatCOPAccessible(2)).toBe('2 pesos');
    expect(formatCOPAccessible('1.01')).toBe('1 peso con 1 centavo');
    expect(formatCOPAccessible('1.02')).toBe('1 peso con 2 centavos');
    expect(formatCOPAccessible('1.10')).toBe('1 peso con 10 centavos');
    expect(formatCOPAccessible('0.05')).toBe('0 pesos con 5 centavos');
    expect(formatCOPAccessible('0.01')).toBe('0 pesos con 1 centavo');
    expect(formatCOPAccessible('1234567.89')).toBe(
      '1 234 567 pesos con 89 centavos',
    );
    expect(formatCOPAccessible(money('1234.50'))).toBe(
      '1 234 pesos con 50 centavos',
    );
    expect(formatCOPAccessible('-1.01')).toBe('menos 1 peso con 1 centavo');
    expect(formatCOPAccessible('-0.004')).toBe('0 pesos');
  });

  it('formats editable amounts without grouping and without trailing zeros', () => {
    expect(formatAmountInput(1234567)).toBe('1234567');
    expect(formatAmountInput('100.49')).toBe('100,49');
    expect(formatAmountInput('100.50')).toBe('100,50');
    expect(formatAmountInput('100.00')).toBe('100');
    expect(formatAmountInput('0')).toBe('0');
    expect(formatAmountInput('-100.50')).toBe('-100,50');
    expect(formatAmountInput('-0.004')).toBe('0');
    expect(formatAmountInput(roundMoney('10.005'))).toBe('10,01');
    expect(formatAmountInput(money('100.50'))).toBe('100,50');
    expect(formatAmountInput(null)).toBe('');
    expect(formatAmountInput(undefined)).toBe('');
    expect(formatAmountInput('')).toBe('');
  });

  it('formats percentages with explicit half-up rounding', () => {
    expect(percent('24.000000')).toBe('24%');
    expect(percent('0.125')).toBe('0.13%');
    expect(percent('0.124')).toBe('0.12%');
    expect(percent('-0.001')).toBe('0%');
    expect(percent('999.995')).toBe('1000%');
    expect(percent(money('12.345'))).toBe('12.35%');
    expect(() => percent(Number.NaN)).toThrow();
    expect(() => percent(Number.POSITIVE_INFINITY)).toThrow();
  });
});

describe('parseAmountInput', () => {
  it('accepts comma decimals, plain values and whitespace around form input', () => {
    expect(parseAmountInput('1234,50')).toBe('1234.50');
    expect(parseAmountInput('1234.50')).toBe('1234.50');
    expect(parseAmountInput(' 1234,5 ')).toBe('1234.50');
    expect(parseAmountInput('001,50')).toBe('1.50');
    expect(parseAmountInput(100.5)).toBe('100.50');
    expect(parseAmountInput('0')).toBe('0.00');
    expect(parseAmountInput(0)).toBe('0.00');
  });

  it('accepts the exact persisted boundary and rejects values above it', () => {
    expect(MAX_MONEY_AMOUNT).toBe('999999999999.99');
    expect(parseAmountInput(MAX_MONEY_AMOUNT)).toBe(MAX_MONEY_AMOUNT);
    expect(parseAmountInput('999999999999.98')).toBe('999999999999.98');
    expect(parseAmountInput(999999999999.99)).toBe('999999999999.99');
    expect(parseAmountInput('999999999999.999')).toBeNull();
    expect(parseAmountInput('1000000000000')).toBeNull();
    expect(parseAmountInput('1000000000000.00')).toBeNull();
  });

  it('rejects invalid, ambiguous, non-finite and unsafe values', () => {
    expect(parseAmountInput('-100')).toBeNull();
    expect(parseAmountInput('abc')).toBeNull();
    for (const input of [
      '',
      ' ',
      '\t',
      '-100',
      '+100',
      '1e3',
      '0x10',
      '1_000',
      '1.234.567',
      '$1234',
      '1 234',
      '1.234,56',
      '0.005',
      '0,005',
      '100.49,00',
      '100,4.9',
      '1.',
      '.5',
      'Infinity',
      'NaN',
    ]) {
      expect(parseAmountInput(input)).toBeNull();
    }

    for (const input of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
      -Number.MAX_SAFE_INTEGER - 1,
      Number.MAX_SAFE_INTEGER,
      1000000000000,
      0.005,
      -1,
      null,
      undefined,
      true,
      {},
      [],
    ]) {
      expect(parseAmountInput(input)).toBeNull();
    }
  });

  it('preserves canonical serialization and deserialization', () => {
    const canonical = parseAmountInput('1234,5');

    expect(canonical).toBe('1234.50');
    expect(money(canonical).toFixed(2)).toBe('1234.50');
    expect(
      JSON.stringify({ amount: roundMoney('0.1').plus('0.2').toFixed(2) }),
    ).toBe('{"amount":"0.30"}');
    expect(JSON.parse(JSON.stringify({ amount: canonical })).amount).toBe(
      '1234.50',
    );
  });
});

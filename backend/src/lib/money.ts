import { Decimal } from "decimal.js";

// Financial arithmetic never uses IEEE-754 floats. All money values flow through
// Decimal and are rounded to 2 dp (PKR has no sub-paisa denomination in practice).
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export type MoneyInput = string | number | Decimal;

export const D = (value: MoneyInput): Decimal => new Decimal(value);

export const money = (value: MoneyInput): Decimal => new Decimal(value).toDecimalPlaces(2);

export const toMoneyString = (value: MoneyInput): string => money(value).toFixed(2);

export const sumMoney = (values: MoneyInput[]): Decimal =>
  values.reduce<Decimal>((total, value) => total.plus(D(value)), new Decimal(0)).toDecimalPlaces(2);

/** Percentage discount on a base amount, e.g. 5 (%) of 1000 => 50.00 */
export const percentOf = (base: MoneyInput, percent: MoneyInput): Decimal =>
  money(D(base).mul(D(percent)).div(100));

export const quantity = (value: number): number => {
  if (!Number.isInteger(value)) {
    throw new Error("Quantities must be whole numbers");
  }
  return value;
};

export const serializeMoney = <T>(value: T): T => value;

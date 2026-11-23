import DecimalJS from "decimal.js";

// Financial arithmetic never uses IEEE-754 floats. All money values flow through
// Decimal and are rounded to 2 dp (PKR has no sub-paisa denomination in practice).
(DecimalJS as any).set({ precision: 20, rounding: (DecimalJS as any).ROUND_HALF_UP });

export type MoneyInput = string | number | DecimalJS;

export const D = (value: MoneyInput): DecimalJS => new DecimalJS(value);

export const money = (value: MoneyInput): DecimalJS => new DecimalJS(value).toDecimalPlaces(2);

export const toMoneyString = (value: MoneyInput): string => money(value).toFixed(2);

export const sumMoney = (values: MoneyInput[]): DecimalJS =>
  values.reduce<DecimalJS>((total, value) => total.plus(D(value)), new DecimalJS(0)).toDecimalPlaces(2);

/** Percentage discount on a base amount, e.g. 5 (%) of 1000 => 50.00 */
export const percentOf = (base: MoneyInput, percent: MoneyInput): DecimalJS =>
  money(D(base).mul(D(percent)).div(100));

export const quantity = (value: number): number => {
  if (!Number.isInteger(value)) {
    throw new Error("Quantities must be whole numbers");
  }
  return value;
};

export const serializeMoney = <T>(value: T): T => value;

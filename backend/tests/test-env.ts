export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://mediflow:mediflow@localhost:55432/mediflow_test?schema=public";

export const TEST_ADMIN = {
  email: "admin@test.local",
  password: "Test!Password2026",
  name: "Test Administrator",
};

export const TEST_CASHIER = {
  email: "cashier@test.local",
  password: "Cashier!Password2026",
  name: "Test Cashier",
};

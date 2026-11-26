import { describe, expect, it } from "vitest";

import { normalizeApiBaseUrl } from "@/lib/api-client";

describe("normalizeApiBaseUrl", () => {
  it("keeps an already correct /api/v1 base URL unchanged", () => {
    expect(normalizeApiBaseUrl("https://api.example.com/api/v1")).toBe(
      "https://api.example.com/api/v1",
    );
    expect(normalizeApiBaseUrl("http://localhost:4000/api/v1/")).toBe(
      "http://localhost:4000/api/v1",
    );
  });

  it("appends /api/v1 when the base URL is a bare host", () => {
    // Regression: a bare host made requests hit /auth/login instead of
    // /api/v1/auth/login, which the API's default-deny hook rejected with 401.
    expect(normalizeApiBaseUrl("https://backend.example.vercel.app")).toBe(
      "https://backend.example.vercel.app/api/v1",
    );
    expect(normalizeApiBaseUrl("http://localhost:4000")).toBe("http://localhost:4000/api/v1");
  });

  it("completes a partial /api suffix", () => {
    expect(normalizeApiBaseUrl("https://api.example.com/api")).toBe(
      "https://api.example.com/api/v1",
    );
  });

  it("returns an empty string for empty input", () => {
    expect(normalizeApiBaseUrl("")).toBe("");
    expect(normalizeApiBaseUrl("   ")).toBe("");
  });
});

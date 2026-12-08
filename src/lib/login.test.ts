import { describe, it, expect } from "vitest";
import { validateLogin, loginErrorMessage, INVALID_CREDENTIALS } from "@/lib/login";

describe("validateLogin", () => {
  it("returns no errors for a valid email and password", () => {
    expect(validateLogin("user@example.com", "secret")).toEqual({});
  });

  it("flags a missing email", () => {
    expect(validateLogin("", "secret").email).toBe("Ingresá tu correo electrónico");
  });

  it("treats a whitespace-only email as missing", () => {
    expect(validateLogin("   ", "secret").email).toBe("Ingresá tu correo electrónico");
  });

  it("flags a malformed email", () => {
    expect(validateLogin("noesunmail", "secret").email).toBe(
      "Ingresá un correo electrónico válido"
    );
  });

  it("trims surrounding whitespace before validating the email", () => {
    expect(validateLogin("  user@example.com  ", "secret")).toEqual({});
  });

  it("flags a missing password", () => {
    expect(validateLogin("user@example.com", "").password).toBe("Ingresá tu contraseña");
  });

  it("reports both fields when both are missing", () => {
    expect(validateLogin("", "")).toEqual({
      email: "Ingresá tu correo electrónico",
      password: "Ingresá tu contraseña",
    });
  });
});

describe("loginErrorMessage", () => {
  it("maps a 401 response to invalid credentials", () => {
    expect(loginErrorMessage({ isAxiosError: true, response: { status: 401 } })).toBe(
      INVALID_CREDENTIALS
    );
  });

  it("reports a connection problem when there is no response", () => {
    expect(loginErrorMessage({ isAxiosError: true })).toBe(
      "No se pudo conectar con el servidor."
    );
  });

  it("falls back to a generic message for other response statuses", () => {
    expect(loginErrorMessage({ isAxiosError: true, response: { status: 500 } })).toBe(
      "No se pudo iniciar sesión."
    );
  });

  it("returns a generic message for a non-axios error", () => {
    expect(loginErrorMessage(new Error("boom"))).toBe("No se pudo iniciar sesión.");
  });
});

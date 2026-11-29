import axios from "axios";

export const INVALID_CREDENTIALS = "Correo electrónico o contraseña incorrectos";

export type FieldErrors = { email?: string; password?: string };

// Basic shape check (text@text.tld); the API remains the source of truth for credentials.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateLogin = (email: string, password: string): FieldErrors => {
  const errors: FieldErrors = {};
  const trimmedEmail = email.trim();
  if (!trimmedEmail) errors.email = "Ingresá tu correo electrónico";
  else if (!EMAIL_PATTERN.test(trimmedEmail)) errors.email = "Ingresá un correo electrónico válido";
  if (!password) errors.password = "Ingresá tu contraseña";
  return errors;
};

export const loginErrorMessage = (err: unknown): string => {
  if (!axios.isAxiosError(err)) return "No se pudo iniciar sesión.";
  if (!err.response) return "No se pudo conectar con el servidor.";
  if (err.response.status === 401) return INVALID_CREDENTIALS;
  return "No se pudo iniciar sesión.";
};

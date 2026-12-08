import { describe, it, expect } from "vitest";
import { canWriteProperties, canManageUsers } from "@/lib/types";

// Roles are functional, not hierarchical: 1=Admin, 2=Usuario común (viewer), 3=Superusuario.
// Each permission belongs to exactly one role, so an admin cannot manage users and a
// superuser cannot write properties.

describe("canWriteProperties", () => {
  it("allows the administrator (role 1)", () => {
    expect(canWriteProperties(1)).toBe(true);
  });

  it("denies the viewer (role 2)", () => {
    expect(canWriteProperties(2)).toBe(false);
  });

  it("denies the superuser (role 3) — permissions are not hierarchical", () => {
    expect(canWriteProperties(3)).toBe(false);
  });

  it("denies an undefined role", () => {
    expect(canWriteProperties(undefined)).toBe(false);
  });

  it("denies an unknown role number", () => {
    expect(canWriteProperties(0)).toBe(false);
    expect(canWriteProperties(99)).toBe(false);
  });
});

describe("canManageUsers", () => {
  it("allows the superuser (role 3)", () => {
    expect(canManageUsers(3)).toBe(true);
  });

  it("denies the administrator (role 1) — permissions are not hierarchical", () => {
    expect(canManageUsers(1)).toBe(false);
  });

  it("denies the viewer (role 2)", () => {
    expect(canManageUsers(2)).toBe(false);
  });

  it("denies an undefined role", () => {
    expect(canManageUsers(undefined)).toBe(false);
  });

  it("denies an unknown role number", () => {
    expect(canManageUsers(0)).toBe(false);
    expect(canManageUsers(99)).toBe(false);
  });
});

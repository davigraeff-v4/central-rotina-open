import { afterEach, describe, expect, it, vi } from "vitest";
import { assertGoogleEmailAllowed, getAllowedGoogleEmails } from "@/lib/integrations/google-auth";

afterEach(() => vi.unstubAllEnvs());

describe("ALLOWED_GOOGLE_EMAILS", () => {
  it("aceita lista separada por vírgula, espaço e caixa diferente", () => {
    vi.stubEnv("ALLOWED_GOOGLE_EMAILS", "Ana@exemplo.com, bia@exemplo.com");
    expect(getAllowedGoogleEmails()).toEqual(["ana@exemplo.com", "bia@exemplo.com"]);
    expect(() => assertGoogleEmailAllowed("ANA@exemplo.com")).not.toThrow();
    expect(() => assertGoogleEmailAllowed("intruso@exemplo.com")).toThrow(/não está autorizada/);
  });

  it("em produção, sem a lista, ninguém entra", () => {
    vi.stubEnv("ALLOWED_GOOGLE_EMAILS", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => assertGoogleEmailAllowed("ana@exemplo.com")).toThrow(/ALLOWED_GOOGLE_EMAILS/);
  });

  it("em desenvolvimento, sem a lista, mantém a primeira conta vinculada", () => {
    vi.stubEnv("ALLOWED_GOOGLE_EMAILS", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(() => assertGoogleEmailAllowed("ana@exemplo.com")).not.toThrow();
    expect(() => assertGoogleEmailAllowed("ana@exemplo.com", "ANA@exemplo.com")).not.toThrow();
    expect(() => assertGoogleEmailAllowed("outra@exemplo.com", "ana@exemplo.com")).toThrow(/não está autorizada/);
  });
});

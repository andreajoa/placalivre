import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runVehicleConsultation } from "@/lib/providers/orchestrator";
import {
  PaidDataUnavailableError,
  isDemoSource,
  missingSourcesForTier,
  tierForProduct,
} from "@/lib/providers/paid-readiness";

// Trava anti-laudo inventado (18/12/2026): camada paga NUNCA sai do simulador.
const KEYS = [
  "OWN_VEHICLE_API_URL",
  "OWN_VEHICLE_API_KEY",
  "API_PLACAS_TOKEN",
  "APIPLACAS_TOKEN",
  "SIMPLES_API_TOKEN",
  "SIMPLESAPI_TOKEN",
  "GETBYTE_API_KEY",
  "DIRECT_DATA_TOKEN",
  "DIRECTDATA_TOKEN",
  "ANYCAR_API_KEY",
];
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
  for (const k of KEYS) delete process.env[k];
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("Trava anti-laudo inventado", () => {
  it("sem base oficial, toda camada paga fica indisponível e o raio-x grátis não", () => {
    expect(missingSourcesForTier("FREE_XRAY")).toEqual([]);
    for (const tier of ["BIN_ONLY", "GRAVAME_ONLY", "AUCTION_ONLY", "ESSENTIAL", "COMPLETE", "REFRESH_DYNAMIC"] as const) {
      expect(missingSourcesForTier(tier).length).toBeGreaterThan(0);
    }
  });

  it("só libera cada camada quando a base que ela usa está ligada", () => {
    process.env.API_PLACAS_TOKEN = "x";
    expect(missingSourcesForTier("BIN_ONLY")).toEqual([]);
    expect(missingSourcesForTier("COMPLETE")).toContain("ROUBO_RENAJUD");
    process.env.ANYCAR_API_KEY = "x";
    expect(missingSourcesForTier("AUCTION_ONLY")).toEqual([]);
    expect(missingSourcesForTier("COMPLETE")).toEqual(["ROUBO_RENAJUD","DEBITOS"]);
    process.env.DIRECT_DATA_TOKEN = "x";
    expect(missingSourcesForTier("COMPLETE")).toEqual(["DEBITOS"]);
  });

  it("todo produto vendido mapeia para uma camada paga", () => {
    expect(tierForProduct("BIN_1")).toBe("BIN_ONLY");
    expect(tierForProduct("GRAVAME_1")).toBe("GRAVAME_ONLY");
    expect(tierForProduct("AUCTION_1")).toBe("AUCTION_ONLY");
    expect(tierForProduct("ESSENTIAL_1")).toBe("ESSENTIAL");
    for (const c of ["COMPLETE_1", "COMBO_2", "COMBO_3", "SUB_CACADOR_MENSAL", "SUB_GARAGEM_ANUAL", "SUB_LOJISTA_PRO"]) {
      expect(tierForProduct(c)).toBe("COMPLETE");
    }
    expect(tierForProduct("FREE")).toBeNull();
  });

  it("reconhece dado simulado", () => {
    expect(isDemoSource("MODO_DEMONSTRACAO_BIRO")).toBe(true);
    expect(isDemoSource("MODO_DEMONSTRACAO_BASE_PLACALIVRE")).toBe(true);
    expect(isDemoSource("DEMO_SANDBOX")).toBe(true);
    expect(isDemoSource("DIRECT_DATA_REAL")).toBe(false);
    expect(isDemoSource(null)).toBe(false);
  });

  it("consulta paga sem base oficial é recusada, nunca inventada", async () => {
    await expect(runVehicleConsultation({ plate: "QWE1R23", tier: "COMPLETE" })).rejects.toBeInstanceOf(
      PaidDataUnavailableError
    );
    await expect(runVehicleConsultation({ plate: "QWE1R23", tier: "BIN_ONLY" })).rejects.toBeInstanceOf(
      PaidDataUnavailableError
    );
  }, 15000);

  it("placa-vitrine (exemplo) continua abrindo", async () => {
    const r = await runVehicleConsultation({ plate: "BRA2E19", tier: "COMPLETE", allowDemo: true });
    expect(r.payload.plate).toBe("BRA2E19");
    expect(r.payload.medium).toBeDefined();
  }, 15000);
});

import type { ReportTier } from "./types";

/**
 * Trava contra laudo inventado (18/12/2026).
 * Nenhuma camada paga pode ser vendida ou entregue a partir do simulador
 * (MODO_DEMONSTRACAO / DEMO_SANDBOX). Se a base oficial não está ligada
 * ou falhou, a venda é recusada e o crédito do cliente é devolvido.
 */

export const DEMO_PROVIDER = "DEMO_SANDBOX";
export const SHOWCASE_PLATES = new Set(["BRA2E19", "LEI4F88", "SIN9X01"]);

export class PaidDataUnavailableError extends Error {
  readonly missing: string[];
  constructor(missing: string[]) {
    super(
      "A base oficial desta consulta está indisponível agora. Nada foi cobrado por este laudo — tente de novo em alguns minutos."
    );
    this.name = "PaidDataUnavailableError";
    this.missing = missing;
  }
}

/** Consulta por placa sem nenhuma fonte real de cadastro ligada (ou fora do ar). */
export class VehicleSourceUnavailableError extends Error {
  constructor() {
    super(
      "A consulta por placa ainda não está disponível. Use a Tabela FIPE oficial por marca, modelo e ano — é grátis e 100% oficial."
    );
    this.name = "VehicleSourceUnavailableError";
  }
}

/** A base oficial respondeu, mas não tem essa placa. */
export class VehicleNotFoundError extends Error {
  constructor() {
    super("Não encontramos essa placa na base oficial. Confira as letras e os números e tente de novo.");
    this.name = "VehicleNotFoundError";
  }
}

export function isDemoSource(source?: string | null): boolean {
  if (!source) return false;
  const s = source.toUpperCase();
  return s.includes("DEMO") || s.includes("SANDBOX");
}

function has(...names: string[]): boolean {
  return names.some((n) => Boolean((process.env[n] || "").trim()));
}

export function configuredSources() {
  return {
    basic: has("API_PLACAS_TOKEN", "APIPLACAS_TOKEN", "SIMPLES_API_TOKEN", "SIMPLESAPI_TOKEN"),
    credPro: /^cpk_live_[A-Za-z0-9_-]{20,}$/.test(process.env.CREDPRO_API_KEY?.trim()||''),
    getByte: has("GETBYTE_API_KEY") && process.env.GETBYTE_ENABLED === "true",
    directData: has("DIRECT_DATA_TOKEN", "DIRECTDATA_TOKEN"),
    anyCar: has("ANYCAR_API_KEY"),
  };
}

/** Quais bases reais cada camada paga precisa (espelha o orchestrator/bureaus). */
export function missingSourcesForTier(tier: ReportTier): string[] {
  if (tier === "FREE_XRAY") return [];
  const s = configuredSources();
  const missing: string[] = [];
  if (!s.basic) missing.push("CADASTRO_PLACA");
  if(s.credPro) return missing;
  const needsGravameDd = tier === "GRAVAME_ONLY" || tier === "ESSENTIAL";
  const needsAuction = tier === "AUCTION_ONLY" || tier === "COMPLETE";
  const needsShort = tier === "ESSENTIAL" || tier === "COMPLETE" || tier === "REFRESH_DYNAMIC";
  if (needsGravameDd && !s.directData && !s.getByte) missing.push("GRAVAME");
  if (needsAuction && !s.anyCar && !s.getByte) missing.push("LEILAO_SINISTRO");
  if (needsShort && !s.directData && !s.getByte) missing.push("ROUBO_RENAJUD");
  if (tier==="COMPLETE" && !s.getByte) missing.push("DEBITOS");
  return missing;
}

/** Camada que cada produto vendido entrega. Assinaturas e combos dão Dossiê Completo. */
export function tierForProduct(productCode: string): ReportTier | null {
  const code = productCode.toUpperCase();
  if (code === "FREE") return null;
  if (code.startsWith("BIN")) return "BIN_ONLY";
  if (code.startsWith("GRAVAME")) return "GRAVAME_ONLY";
  if (code.startsWith("AUCTION")) return "AUCTION_ONLY";
  if (code.startsWith("ESSENTIAL")) return "ESSENTIAL";
  return "COMPLETE";
}

import type {
  ChronicIssue,
  InmetroConsumption,
  ModelSpec,
  PartPriceItem,
  RecallCampaign,
  SeedOwnerReview,
} from "@/data/brazil-models";
import type { TcoBreakdown } from "@/lib/ipva-tco";
import type { DecodedVin } from "@/lib/vin-decoder";

export type RiskSignal = "VERDE" | "AMARELO" | "VERMELHO";
export type ReportTier =
  | "FREE_XRAY"
  | "BIN_ONLY"
  | "GRAVAME_ONLY"
  | "AUCTION_ONLY"
  | "ESSENTIAL"
  | "COMPLETE"
  | "REFRESH_DYNAMIC";

export interface FipeHistoryPoint {
  month: string;
  valueBrl: number;
}

export interface PermanentFlags {
  auctionDetected: boolean;
  sinistroDetected: boolean;
  ptDetected: boolean;
  stolenEverDetected: boolean;
  photosUrls: string[];
  lockedAt?: string;
}

export interface BasicVehicleData {
  plate: string;
  plateMercosul: string;
  brand: string;
  model: string;
  version: string;
  yearFab: number;
  yearModel: number;
  color: string;
  fuel: string;
  category: string;
  city: string;
  uf: string;
  vin?: string;
  engineNumber?: string;
  fipeCode?: string;
  fipeValueBrl: number;
  fipeHistory: FipeHistoryPoint[];
  originCountry?: string;
  source: string;
}

export interface MediumBureauData {
  validated?: boolean;
  gravame: {
    status: "LIVRE" | "ATIVO" | "BAIXADO";
    institution?: string;
    contractDate?: string;
    plainNote: string;
  };
  auction: {
    hasAuction: boolean | null;
    riskScore: number | null; // 0 = limpo, 100 = critico
    category?: "FINANCEIRO" | "SEGURADORA" | "FROTA" | "JUDICIAL";
    auctioneer?: string;
    lotNumber?: string;
    date?: string;
    condition?: string;
    photos?: string[];
    plainNote: string;
  };
  sinistro: {
    hasSinistro: boolean | null;
    severity?: "PEQUENA_MONTA" | "MEDIA_MONTA" | "GRANDE_MONTA" | "INDICIO";
    date?: string;
    description?: string;
    plainNote: string;
  };
  owners: {
    totalOwners: number;
    hasCompanyOwner: boolean;
    statesHistory: string[];
    plainNote: string;
  };
  kmHistory: Array<{
    date: string;
    km: number;
    source: string;
  }>;
  kmTamperingAlert: boolean;
  recallsBureau: Array<{
    code: string;
    component: string;
    status: "PENDENTE" | "REALIZADO";
    date: string;
  }>;
  source: string;
  fetchedAt: string;
}

export interface ShortBureauData {
  validated?: boolean;
  theft: {
    activeAlert: boolean | null;
    historicalAlert: boolean;
    plainNote: string;
  };
  renajud: {
    hasBlock: boolean;
    blocksCount: number;
    blockType?: string;
    court?: string;
    plainNote: string;
  };
  adminRestrictions: {
    hasRestriction: boolean | null;
    items: string[];
    plainNote: string;
  };
  debts: {
    totalDebtsBrl: number | null;
    ipvaPendingBrl: number | null;
    licensingDebtBrl?: number;
    otherDebtsBrl?: number;
    finesBrl: number | null;
    finesCount: number | null;
    licensingOk: boolean | null;
    items: Array<{
      type: string;
      description: string;
      amountBrl: number;
      date?: string;
    }>;
    plainNote: string;
  };
  source: string;
  fetchedAt: string;
}

export interface HumanVerdictAI {
  signal: RiskSignal;
  score: number;
  headline: string;
  plainSummary: string;
  topRisks: Array<{
    title: string;
    severity: RiskSignal;
    explanation: string;
    impactBrl?: number;
  }>;
  falsePositiveWarnings: string[];
  recommendedDiscountPct: number;
  recommendedFairPriceBrl: number;
  questionsForSeller: string[];
  negotiationScript: string;
  generatedBy: "ANALISE" | "RULE_ENGINE";
}

export interface FullVehicleReportPayload {
  plate: string;
  plateMercosul: string;
  tier: ReportTier;
  generatedAt: string;
  askingPriceBrl?: number;
  askingKm?: number;
  basic: BasicVehicleData;
  vinDecoded?: DecodedVin;
  specs?: ModelSpec;
  inmetro?: InmetroConsumption;
  chronicIssues: ChronicIssue[];
  partsBasket: PartPriceItem[];
  openRecalls: RecallCampaign[];
  ownerReviews?: SeedOwnerReview[];
  modelSlug?: string;
  locatorGuide: string;
  /** Só com fonte verificada (Fase B). */
  insuranceScore?: number;
  liquidityScore?: number;
  /** Variação REAL da tabela FIPE oficial no período do histórico. */
  depreciation12mPct?: number;
  /** Custo mensal: só volta quando consumo, seguro e IPVA tiverem fonte oficial. */
  tco?: TcoBreakdown;
  medium?: MediumBureauData;
  short?: ShortBureauData;
  timeline: Array<{
    eventType: string;
    eventDate: string;
    km?: number | null;
    priceBrl?: number | null;
    city?: string | null;
    uf?: string | null;
    source: string;
    summary: string;
    verified: boolean;
  }>;
  cacheMeta: {
    cachedLayersUsed: string[];
    apiCostBrl: number;
    cacheSavedBrl: number;
    isDemoBureau: boolean;
    basicAgeDays?: number;
    mediumAgeDays?: number;
    shortAgeHours?: number;
  };
  verdict: HumanVerdictAI;
}

import { BUREAU_UNIT_COSTS } from "@/data/plans-pricing";
import type { BasicVehicleData, MediumBureauData, PermanentFlags, ShortBureauData } from "./providers/types";

export interface CacheTtlConfig {
  mediumTtlDays: number;
  shortTtlHours: number;
}

export const DEFAULT_CACHE_TTL: CacheTtlConfig = {
  mediumTtlDays: 21,
  shortTtlHours: 48,
};

export interface CachedVehicleRecord {
  plate: string;
  plateMercosul?: string | null;
  vin?: string | null;
  brand?: string | null;
  model?: string | null;
  version?: string | null;
  yearFab?: number | null;
  yearModel?: number | null;
  color?: string | null;
  fuel?: string | null;
  category?: string | null;
  city?: string | null;
  uf?: string | null;
  fipeCode?: string | null;
  fipeValueBrl?: number | null;
  basicData?: BasicVehicleData | null;
  basicFetchedAt?: string | null;
  permanentFlags?: PermanentFlags | null;
  mediumData?: MediumBureauData | null;
  mediumFetchedAt?: string | null;
  mediumSource?: string | null;
  shortData?: ShortBureauData | null;
  shortFetchedAt?: string | null;
  shortSource?: string | null;
  hitCount: number;
  totalSavedBrl: number;
}

export interface CacheEvaluation {
  basicFresh: boolean;
  mediumFresh: boolean;
  shortFresh: boolean;
  permanentRiskLocked: boolean;
  basicAgeDays?: number;
  mediumAgeDays?: number;
  shortAgeHours?: number;
  estimatedSavingsIfReusedBrl: number;
}

export function evaluateThreeTierCache(
  record: CachedVehicleRecord | null | undefined,
  ttl: CacheTtlConfig = DEFAULT_CACHE_TTL,
  forceRefreshShort = false
): CacheEvaluation {
  if (!record) {
    return {
      basicFresh: false,
      mediumFresh: false,
      shortFresh: false,
      permanentRiskLocked: false,
      estimatedSavingsIfReusedBrl: 0,
    };
  }

  const now = Date.now();
  const permanentFlags = record.permanentFlags;
  const permanentRiskLocked = Boolean(
    permanentFlags?.auctionDetected || permanentFlags?.sinistroDetected || permanentFlags?.ptDetected
  );

  // Layer 1: Permanent (Basic data never expires)
  const basicFresh = Boolean(record.basicData && record.basicFetchedAt);
  const basicAgeDays = record.basicFetchedAt
    ? Math.max(0, Math.floor((now - new Date(record.basicFetchedAt).getTime()) / (1000 * 60 * 60 * 24)))
    : undefined;

  // Layer 2: Medium (15-30 days OR permanent if auction/sinistro already detected)
  let mediumFresh = false;
  let mediumAgeDays: number | undefined;
  if (record.mediumData && record.mediumFetchedAt) {
    mediumAgeDays = Math.max(
      0,
      Math.floor((now - new Date(record.mediumFetchedAt).getTime()) / (1000 * 60 * 60 * 24))
    );
    mediumFresh = permanentRiskLocked || mediumAgeDays <= ttl.mediumTtlDays;
  }

  // Layer 3: Short (24-72 hours unless forceRefreshShort)
  let shortFresh = false;
  let shortAgeHours: number | undefined;
  if (record.shortData && record.shortFetchedAt) {
    shortAgeHours = Math.max(
      0,
      Math.round((now - new Date(record.shortFetchedAt).getTime()) / (1000 * 60 * 60))
    );
    shortFresh = !forceRefreshShort && shortAgeHours <= ttl.shortTtlHours;
  }

  const basicCost = BUREAU_UNIT_COSTS.find((c) => c.module === "BASIC")?.retailApiCostBrl ?? 0.08;
  const mediumCost = 22.5;
  const shortCost = 6.85;

  const estimatedSavingsIfReusedBrl = Number(
    (
      (basicFresh ? basicCost : 0) +
      (mediumFresh ? mediumCost : 0) +
      (shortFresh ? shortCost : 0)
    ).toFixed(2)
  );

  return {
    basicFresh,
    mediumFresh,
    shortFresh,
    permanentRiskLocked,
    basicAgeDays,
    mediumAgeDays,
    shortAgeHours,
    estimatedSavingsIfReusedBrl,
  };
}

export function extractPermanentFlags(
  existing: PermanentFlags | null | undefined,
  medium?: MediumBureauData | null,
  short?: ShortBureauData | null
): PermanentFlags {
  const photos = new Set<string>(existing?.photosUrls || []);
  for (const p of medium?.auction?.photos || []) {
    if (p) photos.add(p);
  }

  const auctionDetected = Boolean(existing?.auctionDetected || medium?.auction?.hasAuction);
  const sinistroDetected = Boolean(existing?.sinistroDetected || medium?.sinistro?.hasSinistro);
  const ptDetected = Boolean(
    existing?.ptDetected || medium?.sinistro?.severity === "GRANDE_MONTA"
  );
  const stolenEverDetected = Boolean(
    existing?.stolenEverDetected || short?.theft?.activeAlert || short?.theft?.historicalAlert
  );

  return {
    auctionDetected,
    sinistroDetected,
    ptDetected,
    stolenEverDetected,
    photosUrls: Array.from(photos),
    lockedAt:
      existing?.lockedAt ||
      (auctionDetected || sinistroDetected || ptDetected ? new Date().toISOString() : undefined),
  };
}

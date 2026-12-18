import { BRAZIL_MODELS_PART_1, type BrazilianVehicleProfile } from "./brazil-models-part1";
import { BRAZIL_MODELS_PART_2 } from "./brazil-models-part2";
import { BRAZIL_MODELS_PART_3 } from "./brazil-models-part3";

export type {
  BrazilianVehicleProfile,
  ChronicIssue,
  InmetroConsumption,
  ModelSpec,
  PartPriceItem,
  RecallCampaign,
  SeedOwnerReview,
} from "./brazil-models-part1";

export const BRAZIL_MODEL_CATALOG: BrazilianVehicleProfile[] = [
  ...BRAZIL_MODELS_PART_1,
  ...BRAZIL_MODELS_PART_2,
  ...BRAZIL_MODELS_PART_3,
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findVehicleProfile(
  brand?: string | null,
  model?: string | null
): BrazilianVehicleProfile | undefined {
  const query = normalizeText(`${brand || ""} ${model || ""}`);
  if (!query) return undefined;

  const exactSlug = BRAZIL_MODEL_CATALOG.find(
    (item) => normalizeText(item.slug.replace(/-/g, " ")) === query
  );
  if (exactSlug) return exactSlug;

  const modelOnly = normalizeText(model || "");
  if (modelOnly) {
    const byModel = BRAZIL_MODEL_CATALOG.find((item) => {
      const m = normalizeText(item.model);
      return m === modelOnly || modelOnly.includes(m) || m.includes(modelOnly);
    });
    if (byModel) return byModel;
  }

  let best: { profile: BrazilianVehicleProfile; score: number } | undefined;
  const tokens = query.split(" ").filter((t) => t.length >= 2);
  for (const profile of BRAZIL_MODEL_CATALOG) {
    const haystack = normalizeText(`${profile.brand} ${profile.model} ${profile.category}`);
    let score = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) score += token.length;
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { profile, score };
    }
  }
  return best?.profile;
}

export function findVehicleProfileBySlug(slug: string): BrazilianVehicleProfile | undefined {
  return BRAZIL_MODEL_CATALOG.find((item) => item.slug === slug);
}

export function searchVehicleProfiles(search: string, category?: string): BrazilianVehicleProfile[] {
  const q = normalizeText(search);
  return BRAZIL_MODEL_CATALOG.filter((item) => {
    if (category && category !== "Todos" && item.category !== category) {
      return false;
    }
    if (!q) return true;
    const hay = normalizeText(`${item.brand} ${item.model} ${item.category} ${item.specs.engine}`);
    return q.split(" ").every((token) => hay.includes(token));
  });
}

export function getCatalogBrands(): string[] {
  return Array.from(new Set(BRAZIL_MODEL_CATALOG.map((m) => m.brand))).sort();
}

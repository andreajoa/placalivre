import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";

/**
 * Expande a faixa de anos de cada modelo (ex.: "2019–2026") em anos individuais
 * para nossa fábrica de SEO programático (/carro/[slug]/[ano]).
 */
export function expandModelYears(yearsRange: string): number[] {
  const matches = yearsRange.match(/\d{4}/g);
  if (!matches || matches.length === 0) return [2022, 2023, 2024, 2025];
  const start = Math.max(2012, Number(matches[0]));
  const end = Math.min(2026, Number(matches[matches.length - 1] || matches[0]));
  const years: number[] = [];
  for (let y = Math.min(start, end); y <= Math.max(start, end); y++) {
    years.push(y);
  }
  return years;
}

export function getAllProgrammaticModelYearParams(): Array<{ slug: string; ano: string }> {
  const out: Array<{ slug: string; ano: string }> = [];
  for (const m of BRAZIL_MODEL_CATALOG) {
    for (const y of expandModelYears(m.yearsRange)) {
      out.push({ slug: m.slug, ano: String(y) });
    }
  }
  return out;
}

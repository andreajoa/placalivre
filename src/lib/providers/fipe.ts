import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";

export interface FipeBrand {
  codigo: string;
  nome: string;
}

export interface FipeModel {
  codigo: string;
  nome: string;
}

export interface FipePriceResult {
  fipeCode: string;
  brand: string;
  model: string;
  yearModel: number;
  fuel: string;
  valueBrl: number;
  referenceMonth: string;
  source: "BRASILAPI" | "PARALLELUM" | "CATALOG_FALLBACK";
}

function parseBrlCurrency(raw: string): number {
  const digits = raw.replace(/[^\d,]/g, "").replace(",", ".");
  const parsed = Number.parseFloat(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function fetchFipeBrands(vehicleType: "carros" | "motos" | "caminhoes" = "carros"): Promise<FipeBrand[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`https://brasilapi.com.br/api/fipe/marcas/v1/${vehicleType}`, {
      signal: controller.signal,
      next: { revalidate: 86400 },
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as Array<{ nome: string; valor: string }>;
      if (Array.isArray(data) && data.length > 0) {
        return data.map((item) => ({ codigo: item.valor, nome: item.nome }));
      }
    }
  } catch {
    // Fallback to catalog brands
  }

  const brands = Array.from(new Set(BRAZIL_MODEL_CATALOG.map((m) => m.brand))).sort();
  return brands.map((nome, idx) => ({ codigo: String(idx + 1), nome }));
}

export async function fetchFipeByCode(fipeCode: string): Promise<FipePriceResult | null> {
  const clean = fipeCode.trim();
  if (!clean) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`https://brasilapi.com.br/api/fipe/preco/v1/${encodeURIComponent(clean)}`, {
      signal: controller.signal,
      next: { revalidate: 86400 },
    });
    clearTimeout(timer);
    if (res.ok) {
      const list = (await res.json()) as Array<{
        valor: string;
        marca: string;
        modelo: string;
        anoModelo: number;
        combustivel: string;
        codigoFipe: string;
        mesReferencia: string;
      }>;
      const first = Array.isArray(list) ? list[0] : undefined;
      if (first) {
        return {
          fipeCode: first.codigoFipe,
          brand: first.marca,
          model: first.modelo,
          yearModel: first.anoModelo,
          fuel: first.combustivel,
          valueBrl: parseBrlCurrency(first.valor),
          referenceMonth: first.mesReferencia,
          source: "BRASILAPI",
        };
      }
    }
  } catch {
    // Fallback to seeded catalog
  }

  // Sem catálogo escrito à mão: sem resposta oficial, sem preço.
  return null;
}

/**
 * FIPE OFICIAL (veiculos.fipe.org.br) — fonte única de preço do PlacaLivre.
 * Reserva: Parallelum (fipe.parallelum.com.br, mesma tabela FIPE).
 * Nada aqui é estimado: todo valor vem da tabela FIPE do mês, com código de autenticação.
 */
import type { FipeHistoryPoint } from "./types";

const FIPE = "https://veiculos.fipe.org.br/api/veiculos";
const PARALLELUM = "https://fipe.parallelum.com.br/api/v2";

export type FipeTipo = "carros" | "motos" | "caminhoes";
const TIPO_CODE: Record<FipeTipo, number> = { carros: 1, motos: 2, caminhoes: 3 };
const TIPO_NOME: Record<FipeTipo, string> = { carros: "carro", motos: "moto", caminhoes: "caminhao" };
const PARALLELUM_TIPO: Record<FipeTipo, string> = { carros: "cars", motos: "motorcycles", caminhoes: "trucks" };

export interface FipeOption {
  code: string;
  name: string;
}

export interface FipeOfficialPrice {
  fipeCode: string;
  brand: string;
  model: string;
  yearModel: number; // 32000 = zero km
  fuel: string;
  valueBrl: number;
  referenceMonth: string;
  authCode?: string;
  source: "FIPE_OFICIAL" | "PARALLELUM_FIPE";
}

// Cache em memória (a FIPE muda 1x por mês).
const cache = new Map<string, { at: number; value: unknown }>();
const TTL_MS = 6 * 60 * 60 * 1000;
async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 5000) cache.delete(cache.keys().next().value as string);
  return value;
}

export function parseBrl(raw: string): number {
  const n = Number.parseFloat(raw.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

async function fipePost<T>(endpoint: string, params: Record<string, string | number>): Promise<T> {
  const body = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(`${FIPE}/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Referer: "https://veiculos.fipe.org.br/",
        "User-Agent": "Mozilla/5.0 (PlacaLivre FIPE)",
      },
      body,
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`FIPE ${endpoint} HTTP ${res.status}`);
    const json = (await res.json()) as T & { erro?: string };
    if (json && typeof json === "object" && "erro" in json && json.erro) throw new Error(`FIPE ${endpoint}: ${json.erro}`);
    return json;
  } finally {
    clearTimeout(timer);
  }
}

async function parallelumGet<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const headers: Record<string, string> = { "User-Agent": "Mozilla/5.0 (PlacaLivre FIPE)" };
    const token = (process.env.FIPE_API_TOKEN || "").trim();
    if (token) headers["X-Subscription-Token"] = token;
    const res = await fetch(`${PARALLELUM}${path}`, { headers, signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`Parallelum ${path} HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Tabelas de referência mensais, da mais nova para a mais antiga. */
export async function fipeReferences(): Promise<Array<{ code: number; month: string }>> {
  return cached("refs", async () => {
    const data = await fipePost<Array<{ Codigo: number; Mes: string }>>("ConsultarTabelaDeReferencia", {});
    return data.map((d) => ({ code: d.Codigo, month: d.Mes.trim() }));
  });
}

async function currentRef(): Promise<number> {
  return (await fipeReferences())[0].code;
}

export async function fipeBrands(tipo: FipeTipo): Promise<FipeOption[]> {
  return cached(`brands:${tipo}`, async () => {
    try {
      const data = await fipePost<Array<{ Label: string; Value: string }>>("ConsultarMarcas", {
        codigoTabelaReferencia: await currentRef(),
        codigoTipoVeiculo: TIPO_CODE[tipo],
      });
      return data.map((d) => ({ code: String(d.Value), name: d.Label }));
    } catch {
      const data = await parallelumGet<Array<{ code: string; name: string }>>(`/${PARALLELUM_TIPO[tipo]}/brands`);
      return data.map((d) => ({ code: String(d.code), name: d.name }));
    }
  });
}

export async function fipeModels(tipo: FipeTipo, brand: string): Promise<FipeOption[]> {
  return cached(`models:${tipo}:${brand}`, async () => {
    try {
      const data = await fipePost<{ Modelos: Array<{ Label: string; Value: number }> }>("ConsultarModelos", {
        codigoTabelaReferencia: await currentRef(),
        codigoTipoVeiculo: TIPO_CODE[tipo],
        codigoMarca: brand,
      });
      return data.Modelos.map((d) => ({ code: String(d.Value), name: d.Label }));
    } catch {
      const data = await parallelumGet<Array<{ code: string; name: string }>>(
        `/${PARALLELUM_TIPO[tipo]}/brands/${encodeURIComponent(brand)}/models`
      );
      return data.map((d) => ({ code: String(d.code), name: d.name }));
    }
  });
}

/** Anos no formato FIPE "2024-5" (ano-combustível). 32000 = zero km. */
export async function fipeYears(tipo: FipeTipo, brand: string, model: string): Promise<FipeOption[]> {
  return cached(`years:${tipo}:${brand}:${model}`, async () => {
    try {
      const data = await fipePost<Array<{ Label: string; Value: string }>>("ConsultarAnoModelo", {
        codigoTabelaReferencia: await currentRef(),
        codigoTipoVeiculo: TIPO_CODE[tipo],
        codigoMarca: brand,
        codigoModelo: model,
      });
      return data.map((d) => ({ code: d.Value, name: d.Label.replace(/^32000/, "Zero km") }));
    } catch {
      const data = await parallelumGet<Array<{ code: string; name: string }>>(
        `/${PARALLELUM_TIPO[tipo]}/brands/${encodeURIComponent(brand)}/models/${encodeURIComponent(model)}/years`
      );
      return data.map((d) => ({ code: d.code, name: d.name.replace(/^32000/, "Zero km") }));
    }
  });
}

interface FipeValorRaw {
  Valor: string;
  Marca: string;
  Modelo: string;
  AnoModelo: number;
  Combustivel: string;
  CodigoFipe: string;
  MesReferencia: string;
  Autenticacao?: string;
}

function fromRaw(d: FipeValorRaw): FipeOfficialPrice {
  return {
    fipeCode: d.CodigoFipe,
    brand: d.Marca,
    model: d.Modelo,
    yearModel: d.AnoModelo,
    fuel: d.Combustivel,
    valueBrl: parseBrl(d.Valor),
    referenceMonth: d.MesReferencia.trim(),
    authCode: d.Autenticacao,
    source: "FIPE_OFICIAL",
  };
}

function splitYear(yearCode: string): { year: number; fuel: number } {
  const [y, f] = yearCode.split("-");
  return { year: Number(y), fuel: Number(f || 1) };
}

/** Preço do mês pela escolha marca → modelo → ano. */
export async function fipePrice(
  tipo: FipeTipo,
  brand: string,
  model: string,
  yearCode: string,
  refCode?: number
): Promise<FipeOfficialPrice> {
  const ref = refCode ?? "current";
  return cached(`price:${tipo}:${brand}:${model}:${yearCode}:${ref}`, async () => {
    const { year, fuel } = splitYear(yearCode);
    try {
      const d = await fipePost<FipeValorRaw>("ConsultarValorComTodosParametros", {
        codigoTabelaReferencia: refCode ?? await currentRef(),
        codigoTipoVeiculo: TIPO_CODE[tipo],
        codigoMarca: brand,
        codigoModelo: model,
        anoModelo: year,
        codigoTipoCombustivel: fuel,
        tipoVeiculo: TIPO_NOME[tipo],
        modeloCodigoExterno: "",
        tipoConsulta: "tradicional",
      });
      const price = fromRaw(d);
      if (!price.fipeCode || !price.valueBrl || !price.referenceMonth) throw Error('Preço FIPE ausente');
      return price;
    } catch (err) {
      if (refCode) throw err; // histórico: só a fonte oficial
      const d = await parallelumGet<{
        price: string;
        brand: string;
        model: string;
        modelYear: number;
        fuel: string;
        codeFipe: string;
        referenceMonth: string;
      }>(
        `/${PARALLELUM_TIPO[tipo]}/brands/${encodeURIComponent(brand)}/models/${encodeURIComponent(model)}/years/${encodeURIComponent(yearCode)}`
      );
      if (!d.codeFipe || !d.referenceMonth || !d.price || !parseBrl(d.price) || Number(d.modelYear)!==year) throw Error("Cotação FIPE incompleta");
      return {
        fipeCode: d.codeFipe,
        brand: d.brand,
        model: d.model,
        yearModel: d.modelYear,
        fuel: d.fuel,
        valueBrl: parseBrl(d.price),
        referenceMonth: d.referenceMonth,
        source: "PARALLELUM_FIPE",
      };
    }
  });
}

/** Preço do mês pelo código FIPE (usado quando o cadastro da placa traz o código). */
export async function fipePriceByCode(
  tipo: FipeTipo,
  fipeCode: string,
  yearModel: number,
  fuelCode: number,
  refCode?: number
): Promise<FipeOfficialPrice> {
  const ref = refCode ?? (await currentRef());
  return cached(`code:${tipo}:${fipeCode}:${yearModel}:${fuelCode}:${ref}`, async () => {
    const d = await fipePost<FipeValorRaw>("ConsultarValorComTodosParametros", {
      codigoTabelaReferencia: ref,
      codigoMarca: "",
      codigoModelo: "",
      codigoTipoVeiculo: TIPO_CODE[tipo],
      anoModelo: yearModel,
      codigoTipoCombustivel: fuelCode,
      tipoVeiculo: TIPO_NOME[tipo],
      modeloCodigoExterno: fipeCode,
      tipoConsulta: "codigo",
    });
    return fromRaw(d);
  });
}

/**
 * Histórico REAL dos últimos N meses da tabela FIPE (um valor oficial por mês).
 * Mês sem valor publicado fica de fora — nunca é preenchido por estimativa.
 */
export async function fipeHistory(
  get: (refCode: number) => Promise<FipeOfficialPrice>,
  months = 12
): Promise<FipeHistoryPoint[]> {
  const refs = (await fipeReferences()).slice(0, months);
  const results = await Promise.allSettled(refs.map((r) => get(r.code)));
  const points: FipeHistoryPoint[] = [];
  results.forEach((res, i) => {
    if (res.status === "fulfilled" && res.value.valueBrl > 0) {
      points.push({ month: refs[i].month, valueBrl: res.value.valueBrl });
    }
  });
  return points.reverse(); // mais antigo → mais novo
}

/** Variação real em % entre o mês mais antigo e o mais novo do histórico. */
export function realVariationPct(history: FipeHistoryPoint[]): number | undefined {
  if (history.length < 2) return undefined;
  const first = history[0].valueBrl;
  const last = history[history.length - 1].valueBrl;
  if (!first) return undefined;
  return Number((((last - first) / first) * 100).toFixed(1));
}

/** Se a tabela direta não respondeu, buscar o histórico da mesma versão no espelho. */
export async function mirrorHistory(tipo: FipeTipo, price: FipeOfficialPrice, yearCode: string) {
  if (!/^\d{6}-\d$/.test(price.fipeCode) || !/^\d{4,5}-\d+$/.test(yearCode)) return [];
  const path = `/${PARALLELUM_TIPO[tipo]}/${price.fipeCode}/years/${yearCode}/history`;
  return cached("history:"+path, async () => {
    const result = await parallelumGet<{codeFipe:string;modelYear:number;priceHistory:{price:string;month:string;reference:string}[]}>(path);
    if(result.codeFipe !== price.fipeCode || Number(result.modelYear)!==price.yearModel) return [];
    const points = new Map<number,FipeHistoryPoint>();
    for (const item of result.priceHistory) {
      const id=Number(item.reference);
      const valueBrl=typeof item.price==="string" ? parseBrl(item.price) : 0;
      if(Number.isInteger(id)&&id>0&&item.month&&valueBrl>0) points.set(id,{month:item.month,valueBrl});
    }
    return [...points.entries()].sort(([a],[b])=>a-b).slice(-12).map(([,point])=>point);
  });
}

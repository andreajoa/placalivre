import { consultarCurta, consultarMedia, semDebitosConsultados } from "./getbyte";
import { placaEstrita } from "./placadata";
import { toMercosulPlate } from "../plate";
import { configuredSources, PaidDataUnavailableError, VehicleNotFoundError, VehicleSourceUnavailableError } from "./paid-readiness";
import type { BasicVehicleData, MediumBureauData, ShortBureauData } from "./types";

export interface BureauFetchOutput<T> {
  data: T;
  provider: string;
  costBrl: number;
  isDemo: boolean;
  latencyMs: number;
}

/** Uma etiqueta de origem não garante que a resposta incluiu dados do BIN. */
export function hasBinIdentifier(...values: unknown[]): boolean {
  return values.some(value => {
    if (typeof value !== "string" && typeof value !== "number") return false;
    const id = String(value).trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    if (/^(NAO (IDENTIFICADO|INFORMADO|DISPONIVEL|CONSTA)|DESCONHECIDO|SEM INFORMACAO|NULL|UNDEFINED|N\/A|S\/N)$/.test(id)) return false;
    return /[A-Z1-9]/.test(id) && !/^[X*0.\s-]+$/.test(id);
  });
}

export function getConfiguredBureausStatus() {
  return {
    ownApi: Boolean(process.env.OWN_VEHICLE_API_URL && process.env.OWN_VEHICLE_API_KEY),
    apiPlacas: Boolean(
      process.env.API_PLACAS_TOKEN ||
        process.env.APIPLACAS_TOKEN ||
        process.env.SIMPLES_API_TOKEN ||
        process.env.SIMPLESAPI_TOKEN
    ),
    getByte: configuredSources().getByte,
    directData: Boolean(process.env.DIRECT_DATA_TOKEN || process.env.DIRECTDATA_TOKEN),
    anyCar: Boolean(process.env.ANYCAR_API_KEY),
    checktudo: Boolean(
      process.env.CHECKTUDO_TOKEN ||
        (process.env.CHECKTUDO_API_KEY && process.env.CHECKTUDO_API_SECRET)
    ),
    gemini: Boolean(process.env.GEMINI_API_KEY),
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
  };
}

/**
 * Grava toda placa 100% REAL no cofre próprio na Cloudflare D1 (placalivre-api.nexaclouds.online)
 * para nunca mais pagar duas vezes pela mesma placa.
 */
export async function ingestRealPlateToOwnApi(payload: {
  plate: string;
  basic?: BasicVehicleData;
  medium?: MediumBureauData;
  short?: ShortBureauData;
  basicProvider?: string;
  mediumProvider?: string;
  shortProvider?: string;
  km?: number;
  adPriceBrl?: number;
  kmSource?: string;
}): Promise<void> {
  const baseUrl = (process.env.OWN_VEHICLE_API_URL || "").trim().replace(/\/+$/, "");
  const apiKey = (process.env.OWN_VEHICLE_API_KEY || "").trim();
  if (!baseUrl || !apiKey) return;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    await fetch(`${baseUrl}/v1/veiculo/ingest`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        plate: payload.plate,
        basic: payload.basic
          ? {
              brand: payload.basic.brand,
              model: payload.basic.model,
              version: payload.basic.version,
              yearFab: payload.basic.yearFab,
              yearModel: payload.basic.yearModel,
              color: payload.basic.color,
              fuel: payload.basic.fuel,
              uf: payload.basic.uf,
              city: payload.basic.city,
              chassi: payload.basic.vin,
              motor: payload.basic.engineNumber,
              fipeCode: payload.basic.fipeCode,
              fipePriceBrl: payload.basic.fipeValueBrl,
              raw: payload.basic,
            }
          : undefined,
        medium: payload.medium,
        short: payload.short,
        basicProvider: payload.basicProvider,
        mediumProvider: payload.mediumProvider,
        shortProvider: payload.shortProvider,
        auctionConfirmed: Boolean(payload.medium?.auction?.hasAuction),
        claimConfirmed: Boolean(payload.medium?.sinistro?.hasSinistro),
        km: payload.km,
        adPriceBrl: payload.adPriceBrl,
        kmSource: payload.kmSource,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
  } catch {
    // Sincronização em melhor esforço
  }
}

// Tarifas de referência por rota em https://apiplacas.com.br/valores
export const COMPLETE_COST = 0.20;
export const BASIC_COST = 0.03;
export async function hasPlateBalance(requiredBrl = BASIC_COST) {
  if (!process.env.API_PLACAS_TOKEN?.trim() && !process.env.APIPLACAS_TOKEN?.trim()) {
    return Boolean(process.env.SIMPLES_API_TOKEN?.trim() || process.env.SIMPLESAPI_TOKEN?.trim());
  }
  const balance = await fetchApiPlacasLiveBalance();
  return balance.ok && (balance.balanceBrl ?? 0) >= requiredBrl && (balance.queriesAvailable ?? 0) > 0;
}

export async function fetchApiPlacasLiveBalance(): Promise<{
  ok: boolean;
  balanceBrl?: number;
  queriesAvailable?: number;
  pricePerQueryBrl?: number;
}> {
  const token = (process.env.API_PLACAS_TOKEN || process.env.APIPLACAS_TOKEN || "").trim();
  if (!token) return { ok: false };
  try {
    const res = await fetch("https://wdapi2.com.br/v3/saldo", {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as {
      saldo_centavos?: number;
      consultas_disponiveis?: number;
      preco_consulta_centavos?: number;
    };
    if (typeof json.saldo_centavos !== "number" || typeof json.preco_consulta_centavos !== "number" ||
        json.preco_consulta_centavos <= 0 || json.saldo_centavos < 0) return { ok: false };
    return {
      ok: true,
      balanceBrl: Number(((json.saldo_centavos || 0) / 100).toFixed(2)),
      queriesAvailable: json.consultas_disponiveis ?? Math.floor(json.saldo_centavos / json.preco_consulta_centavos),
      pricePerQueryBrl: Number(((json.preco_consulta_centavos || 3) / 100).toFixed(2)),
    };
  } catch {
    return { ok: false };
  }
}

/**
 * Cadastro da placa: SÓ fontes reais (API Placas / Simples API).
 * Sem fonte ligada ou fonte fora do ar → VehicleSourceUnavailableError. Nada é inventado.
 */
export async function fetchBasicPlateFromBureau(plate: string, full = true): Promise<BureauFetchOutput<BasicVehicleData>> {
  const start = Date.now();
  const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const mercosul = toMercosulPlate(cleanPlate);
  const str = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());
  // Se alguma base respondeu "não existe", a placa não existe; se todas falharam, a fonte está fora.
  let answeredNotFound = false;
  const statuses: string[] = [];
  const num = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  // 0) PRIORIDADE #1: Cofre próprio permanente na Cloudflare D1 (custo R$ 0,00 — só placas 100% reais já consultadas)
  const ownApiUrl = (process.env.OWN_VEHICLE_API_URL || "").trim().replace(/\/+$/, "");
  const ownApiKey = (process.env.OWN_VEHICLE_API_KEY || "").trim();
  if (ownApiUrl && ownApiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`${ownApiUrl}/v1/veiculo/${cleanPlate}`, {
        headers: { Authorization: `Bearer ${ownApiKey}`, Accept: "application/json" },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          cacheHit?: boolean;
          vehicle?: {
            brand?: string;
            model?: string;
            version?: string;
            yearFab?: number;
            yearModel?: number;
            color?: string;
            fuel?: string;
            uf?: string;
            city?: string;
            chassi?: string;
            motor?: string;
            fipeCode?: string;
            fipePriceBrl?: number;
            basic?: { raw?: BasicVehicleData };
          } | null;
        };
        if (json.ok && json.cacheHit && json.vehicle?.brand && json.vehicle?.model) {
          const rawBasic = json.vehicle.basic?.raw;
          if (rawBasic && rawBasic.brand && rawBasic.model && (!full || hasBinIdentifier(rawBasic.vin, rawBasic.engineNumber))) {
            return {
              provider: "OWN_PLACALIVRE_D1",
              costBrl: 0,
              isDemo: false,
              latencyMs: Date.now() - start,
              data: {
                ...rawBasic,
                plate: cleanPlate,
                plateMercosul: mercosul,
                source: "OWN_PLACALIVRE_D1_VAULT",
              },
            };
          }
          if (!full || hasBinIdentifier(json.vehicle.chassi, json.vehicle.motor)) return {
            provider: "OWN_PLACALIVRE_D1",
            costBrl: 0,
            isDemo: false,
            latencyMs: Date.now() - start,
            data: {
              plate: cleanPlate,
              plateMercosul: mercosul,
              brand: json.vehicle.brand,
              model: json.vehicle.model,
              version: json.vehicle.version || "",
              yearFab: num(json.vehicle.yearFab),
              yearModel: num(json.vehicle.yearModel) || num(json.vehicle.yearFab),
              color: json.vehicle.color || "",
              fuel: json.vehicle.fuel || "",
              category: "",
              city: json.vehicle.city || "",
              uf: (json.vehicle.uf || "").toUpperCase().slice(0, 2),
              vin: json.vehicle.chassi || undefined,
              engineNumber: json.vehicle.motor || undefined,
              fipeCode: json.vehicle.fipeCode || undefined,
              fipeValueBrl: num(json.vehicle.fipePriceBrl),
              fipeHistory: [],
              source: "OWN_PLACALIVRE_D1_VAULT",
            },
          };
        }
      }
    } catch {
      // Continua para API Placas / Simples API
    }
  }

  // 1) API Placas v3 (wdapi2.com.br): /v3/completa = básico + chassi + renavam + motor + FIPE.
  //    Formato: { basico: { dados }, chassi: { dados: { chassi } }, motor, renavam, fipe: { dados: [...] } }
  const apiPlacasToken = (process.env.API_PLACAS_TOKEN || process.env.APIPLACAS_TOKEN || "").trim();
  if (apiPlacasToken) {
    for (const endpoint of [`https://wdapi2.com.br/v3/${full ? "completa" : "basico"}/${cleanPlate}`]) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        const res = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${apiPlacasToken}`, Accept: "application/json" },
          signal: controller.signal,
        });
        clearTimeout(timer);
        statuses.push(`apiplacas:${res.status}`);
        const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (raw.codigo === "placa_nao_encontrada") {
          answeredNotFound = true;
          break; // a base respondeu: essa placa não existe
        }
        if (!res.ok) continue;
        const part = (k: string) => {
          const v = raw[k] as { error?: boolean; dados?: unknown } | undefined;
          return v && !v.error ? v.dados : undefined;
        };
        const d = (part("basico") || raw.dados || raw) as Record<string, unknown>;
        const brand = str(d.marca);
        const model = str(d.modelo);
        if (!brand || !model || raw.error || raw.erro || raw.success===false || raw.demo) continue;
        const placas = [raw.placa, d.placa, ...["chassi","motor"].map(k=>(part(k) as {placa?:unknown}|undefined)?.placa)];
        if (placas.some(p=>p!=null && toMercosulPlate(placaEstrita(p) || "")!==mercosul)) continue;
        const chassi = part("chassi") as { chassi?: string } | undefined;
        const motor = part("motor") as { motor?: string } | undefined;
        const fipeList = (part("fipe") as Array<{ codigo_fipe?: string; valor?: string | number }> | undefined) || [];
        const fipe0 = Array.isArray(fipeList) ? fipeList[0] : undefined;
        const clean = (v: unknown) => {
          const t = str(v);
          return /^(nao identificado|desconhecido|0|0\.0)$/i.test(t) ? "" : t;
        };
        if (full && !hasBinIdentifier(chassi?.chassi, motor?.motor)) continue;
        const yearFab = num(d.ano);
        return {
          provider: "API_PLACAS",
          costBrl: full ? COMPLETE_COST : BASIC_COST,
          isDemo: false,
          latencyMs: Date.now() - start,
          data: {
            plate: cleanPlate,
            plateMercosul: mercosul,
            brand,
            model,
            version: "",
            yearFab,
            yearModel: num(d.anoModelo) || yearFab,
            color: str(d.cor),
            fuel: str(d.combustivel),
            category: clean(d.segmento) || clean(d.tipoVeiculo) || clean(d.especie),
            city: str(d.municipio),
            uf: str(d.uf).toUpperCase().slice(0, 2),
            vin: hasBinIdentifier(chassi?.chassi) ? str(chassi?.chassi) : undefined,
            engineNumber: hasBinIdentifier(motor?.motor) ? clean(motor?.motor) : undefined,
            fipeCode: fipe0?.codigo_fipe,
            fipeValueBrl: typeof fipe0?.valor === "string" && fipe0.valor.includes(",") ? num(fipe0.valor.replace(/[^\d,]/g, "").replace(",", ".")) : num(fipe0?.valor),
            fipeHistory: [],
            originCountry: clean(d.procedencia) || clean(d.origem) || undefined,
            source: full ? "API_PLACAS_COMPLETA" : "API_PLACAS_BASICA",
          },
        };
      } catch {
        // tenta o próximo endpoint
      }
    }
  }

  // 2) Simples API
  const simplesToken = (process.env.SIMPLES_API_TOKEN || process.env.SIMPLESAPI_TOKEN || "").trim();
  if (simplesToken) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`https://api.simplesapi.com.br/v1/placa/${cleanPlate}`, {
        headers: { Authorization: `Bearer ${simplesToken}` },
        signal: controller.signal,
      });
      clearTimeout(timer);
      statuses.push(`simples:${res.status}`);
      if (res.status === 404) answeredNotFound = true;
      if (res.ok) {
        const json = (await res.json()) as Record<string, unknown>;
        if (!str(json.marca) && !str(json.modelo)) answeredNotFound = true;
        if ((!full || hasBinIdentifier(json.chassi)) && (str(json.marca) || str(json.modelo))) {
          return {
            provider: "SIMPLES_API",
            costBrl: 0.1,
            isDemo: false,
            latencyMs: Date.now() - start,
            data: {
              plate: cleanPlate,
              plateMercosul: mercosul,
              brand: str(json.marca),
              model: str(json.modelo),
              version: str(json.versao),
              yearFab: num(json.ano_fabricacao),
              yearModel: num(json.ano_modelo) || num(json.ano_fabricacao),
              color: str(json.cor),
              fuel: str(json.combustivel),
              category: str(json.categoria),
              city: str(json.municipio),
              uf: str(json.uf).toUpperCase().slice(0, 2),
              vin: json.chassi ? str(json.chassi) : undefined,
              fipeCode: json.codigo_fipe ? str(json.codigo_fipe) : undefined,
              fipeValueBrl: num(json.valor_fipe),
              fipeHistory: [],
              source: "SIMPLES_API_REAL",
            },
          };
        }
      }
    } catch {
      // sem fonte real
    }
  }

  if (statuses.length) console.warn(`[placa] ${cleanPlate} sem cadastro: ${statuses.join(" ")}`);
  if (answeredNotFound) throw new VehicleNotFoundError();
  throw new VehicleSourceUnavailableError();
}

/**
 * Conector real: Direct Data / AnyCar / Checktudo (Camada Média: Gravame, Leilão, Sinistro, Proprietários, KM)
 */
export async function fetchMediumBureauData(
  plate: string,
  includeAuctionAndSinistro: boolean
): Promise<BureauFetchOutput<MediumBureauData>> {
  const start = Date.now();
  const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const now = new Date().toISOString();

  if (configuredSources().getByte) {
    try {
      const data = await consultarMedia(cleanPlate, process.env.GETBYTE_API_KEY!.trim(), includeAuctionAndSinistro);
      return { provider:"GETBYTE",data,latencyMs:Date.now()-start,isDemo:false,costBrl:includeAuctionAndSinistro?32.70:2.90 };
    } catch {
      throw new PaidDataUnavailableError([includeAuctionAndSinistro?"LEILAO_SINISTRO":"GRAVAME"]);
    }
  }

  // 1) Conector real AnyCar API (pacote completo)
  const anyCarKey = process.env.ANYCAR_API_KEY?.trim();
  if (anyCarKey && includeAuctionAndSinistro) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch("https://api.anycar.com.br/v1/consultas/completa", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${anyCarKey}`,
        },
        body: JSON.stringify({ placa: cleanPlate }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as Record<string, unknown>;
        const leilao = json.possui_leilao ?? json.leilao;
        const sinistro = json.possui_sinistro ?? json.sinistro;
        const gravameAtivo = json.gravame_ativo;
        if (json.error || json.erro || json.demo || json.success===false || placaEstrita(json.placa)!==cleanPlate ||
            typeof leilao!=="boolean" || typeof sinistro!=="boolean" || typeof gravameAtivo!=="boolean")
          throw Error("Dados incompletos");
        return {
          provider: "ANYCAR",
          costBrl: 39.99,
          isDemo: false,
          latencyMs: Date.now() - start,
          data: {
            gravame: {
              status: gravameAtivo ? "ATIVO" : "LIVRE",
              institution: json.financeira ? String(json.financeira) : undefined,
              plainNote: gravameAtivo
                ? `Consta financiamento ativo (${String(json.financeira || "instituição bancária")}).`
                : "Sem alienação fiduciária ativa na B3/SNG.",
            },
            auction: {
              hasAuction: leilao,
              riskScore: null,
              auctioneer: json.leiloeiro ? String(json.leiloeiro) : undefined,
              plainNote: leilao
                ? "Registro de passagem por leilão encontrado na base oficial."
                : "Nenhuma passagem por leilão localizada.",
            },
            sinistro: {
              hasSinistro: sinistro,
              severity: sinistro ? "INDICIO" : undefined,
              plainNote: sinistro
                ? "Indício de sinistro identificado em seguradoras."
                : "Nenhum registro de sinistro encontrado.",
            },
            owners: {
              totalOwners: Number(json.quantidade_proprietarios || 0),
              hasCompanyOwner: Boolean(json.teve_proprietario_pj),
              statesHistory: Array.isArray(json.ufs) ? (json.ufs as string[]) : [],
              plainNote: "Histórico consolidado sem exposição de dados pessoais (LGPD).",
            },
            kmHistory: [],
            kmTamperingAlert: false,
            recallsBureau: [],
            source: "ANYCAR_REAL", validated:true,
            fetchedAt: now,
          },
        };
      }
    } catch {
      // Fallback to Direct Data or demo
    }
  }

  // 2) Conector real Direct Data modular
  // Direct Data não entrega sinistro neste conector.
  if (includeAuctionAndSinistro) throw new PaidDataUnavailableError(["LEILAO_SINISTRO"]);
  const directDataToken = (process.env.DIRECT_DATA_TOKEN || process.env.DIRECTDATA_TOKEN || "").trim();
  if (directDataToken) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const gravameRes = await fetch(
        `https://apiv3.directd.com.br/api/Gravame?PLACA=${cleanPlate}&TOKEN=${directDataToken}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (gravameRes.ok) {
        const gJson = await gravameRes.json();
        const status = String(gJson?.retorno?.status || "").toUpperCase().trim();
        if (gJson.erro || gJson.error || gJson.demo || gJson.success===false ||
            placaEstrita(gJson.retorno?.placa)!==cleanPlate ||
            !["ATIVO","INATIVO","BAIXADO","LIVRE"].includes(status)) throw Error("Gravame inconclusivo");
        const isAtivo = status === "ATIVO";
        return {
          provider: "DIRECT_DATA",
          costBrl: 1.80,
          isDemo: false,
          latencyMs: Date.now() - start,
          data: {
            gravame: {
              status: isAtivo ? "ATIVO" : status==="BAIXADO"?"BAIXADO":"LIVRE",
              institution: gJson.retorno?.agenteFinanceiro,
              plainNote: isAtivo
                ? `Financiamento ativo encontrado (${gJson.retorno?.agenteFinanceiro || "banco"}).`
                : "Veículo livre de alienação fiduciária ativa.",
            },
            auction: {hasAuction:null,riskScore:null,plainNote:"Leilão não consultado."},
            sinistro: {hasSinistro:null,plainNote:"Sinistro não consultado."},
            owners: {
              totalOwners: 0,
              hasCompanyOwner: false,
              statesHistory: [],
              plainNote: "Quantidade de donos não informada por esta fonte.",
            },
            kmHistory: [],
            kmTamperingAlert: false,
            recallsBureau: [],
            source: "DIRECT_DATA_REAL", validated:true,
            fetchedAt: now,
          },
        };
      }
    } catch {
      // Fallback
    }
  }

  // Sem base oficial (ou fora do ar): nunca inventar.
  throw new PaidDataUnavailableError([includeAuctionAndSinistro ? "LEILAO_SINISTRO" : "GRAVAME"]);
}

/**
 * Conector real: Camada Curta (Roubo/Furto atual, Renajud atual, Débitos/Multas/IPVA)
 */
export async function fetchShortBureauData(plate: string, incluirDebitos=false): Promise<BureauFetchOutput<ShortBureauData>> {
  const start = Date.now();
  const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const now = new Date().toISOString();

  if (configuredSources().getByte) {
    try {
      const data = await consultarCurta(cleanPlate, process.env.GETBYTE_API_KEY!.trim(), incluirDebitos);
      return { provider:"GETBYTE",data,latencyMs:Date.now()-start,isDemo:false,costBrl:incluirDebitos?(data.debts.finesCount===null?18.70:23.60):5.80 };
    } catch {
      throw new PaidDataUnavailableError(["ROUBO_RENAJUD",...(incluirDebitos?["DEBITOS"]:[])]);
    }
  }
  if (incluirDebitos) throw new PaidDataUnavailableError(["DEBITOS"]);

  const directDataToken = (process.env.DIRECT_DATA_TOKEN || process.env.DIRECTDATA_TOKEN || "").trim();
  if (directDataToken) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const [rouboRes, renajudRes] = await Promise.all([
        fetch(`https://apiv3.directd.com.br/api/RouboFurto?PLACA=${cleanPlate}&TOKEN=${directDataToken}`, {
          signal: controller.signal,
        }),
        fetch(`https://apiv3.directd.com.br/api/Renajud?PLACA=${cleanPlate}&TOKEN=${directDataToken}`, {
          signal: controller.signal,
        }),
      ]);
      clearTimeout(timer);

      if (rouboRes.ok && renajudRes.ok) {
        const rouboJson = await rouboRes.json();
        const renajudJson = await renajudRes.json();
        const activeTheft = rouboJson?.retorno?.possuiAlerta;
        const hasRenajud = renajudJson?.retorno?.possuiRestricao;
        const quantidade = renajudJson?.retorno?.quantidade;
        if ([rouboJson,renajudJson].some(j=>j?.erro || j?.error || j?.demo || j?.success===false || placaEstrita(j?.retorno?.placa)!==cleanPlate) ||
            typeof activeTheft!=="boolean" || typeof hasRenajud!=="boolean" ||
            !Number.isSafeInteger(quantidade) || quantidade<0 || hasRenajud!==(quantidade>0)) throw Error("Resposta inconclusiva");
        return {
          provider: "DIRECT_DATA",
          costBrl: 3.35,
          isDemo: false,
          latencyMs: Date.now() - start,
          data: {
            theft: {
              activeAlert: activeTheft,
              historicalAlert: activeTheft,
              plainNote: activeTheft
                ? "PERIGO: Alerta ativo de roubo ou furto na base nacional!"
                : "Sem alerta ativo de roubo ou furto.",
            },
            renajud: {
              hasBlock: hasRenajud,
              blocksCount: quantidade,
              plainNote: hasRenajud
                ? "BLOQUEIO JUDICIAL ATIVO no Renajud — não transfira sem baixa judicial."
                : "Zero bloqueios judiciais no Renajud.",
            },
            adminRestrictions: {hasRestriction:null,items:[],plainNote:"Restrições administrativas não consultadas."},
            debts: semDebitosConsultados(),
            source: "DIRECT_DATA_REAL", validated:true,
            fetchedAt: now,
          },
        };
      }
    } catch {
      // Fallback
    }
  }

  // Sem base oficial (ou fora do ar): nunca inventar.
  throw new PaidDataUnavailableError(["ROUBO_RENAJUD"]);
}

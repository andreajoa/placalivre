import { toMercosulPlate } from "../plate";
import { PaidDataUnavailableError, VehicleSourceUnavailableError } from "./paid-readiness";
import type { BasicVehicleData, MediumBureauData, ShortBureauData } from "./types";

export interface BureauFetchOutput<T> {
  data: T;
  provider: string;
  costBrl: number;
  isDemo: boolean;
  latencyMs: number;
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
    getByte: Boolean(process.env.GETBYTE_API_KEY),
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
    return {
      ok: true,
      balanceBrl: Number(((json.saldo_centavos || 0) / 100).toFixed(2)),
      queriesAvailable: json.consultas_disponiveis ?? 0,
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
export async function fetchBasicPlateFromBureau(plate: string): Promise<BureauFetchOutput<BasicVehicleData>> {
  const start = Date.now();
  const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const mercosul = toMercosulPlate(cleanPlate);
  const str = (v: unknown) => (v === undefined || v === null ? "" : String(v).trim());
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
          if (rawBasic && rawBasic.brand && rawBasic.model) {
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
          return {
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

  // 1) API Placas v3 (wdapi2.com.br)
  const apiPlacasToken = (process.env.API_PLACAS_TOKEN || process.env.APIPLACAS_TOKEN || "").trim();
  if (apiPlacasToken) {
    for (const endpoint of [
      `https://wdapi2.com.br/v3/completa/${cleanPlate}`,
      `https://wdapi2.com.br/v3/basico/${cleanPlate}`,
    ]) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${apiPlacasToken}`, Accept: "application/json" },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!res.ok) continue;
        const raw = (await res.json()) as Record<string, unknown>;
        const json = raw.dados && typeof raw.dados === "object" ? (raw.dados as Record<string, unknown>) : raw;
        const brand = str(json.marca || json.MARCA);
        const model = str(json.modelo || json.MODELO);
        if (!brand && !model) continue;
        const fipeObj = (json.fipe as { dados?: Array<{ codigo_fipe?: string; texto_valor?: string }> })?.dados?.[0];
        const yearFab = num(json.anofabricacao || json.anoFabricacao || json.ano);
        return {
          provider: "API_PLACAS",
          costBrl: 0.03,
          isDemo: false,
          latencyMs: Date.now() - start,
          data: {
            plate: cleanPlate,
            plateMercosul: mercosul,
            brand,
            model,
            version: str(json.submodelo || json.SUBMODELO || json.versao || json.VERSAO),
            yearFab,
            yearModel: num(json.anomodelo || json.anoModelo) || yearFab,
            color: str(json.cor || json.COR),
            fuel: str(json.combustivel || json.COMBUSTIVEL),
            category: str(json.segmento || json.especie),
            city: str(json.municipio || json.MUNICIPIO),
            uf: str(json.uf || json.UF).toUpperCase().slice(0, 2),
            vin: json.chassi ? str(json.chassi) : undefined,
            engineNumber: json.motor ? str(json.motor) : undefined,
            fipeCode: fipeObj?.codigo_fipe,
            fipeValueBrl: fipeObj?.texto_valor ? num(fipeObj.texto_valor.replace(/[^\d,]/g, "").replace(",", ".")) : 0,
            fipeHistory: [],
            originCountry: str(json.origem || json.procedencia) || undefined,
            source: "API_PLACAS_V3_REAL",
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
      if (res.ok) {
        const json = (await res.json()) as Record<string, unknown>;
        if (str(json.marca) || str(json.modelo)) {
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

  // 0) Conector real getByte (https://api.getbyte.co — pré-pago sem mensalidade)
  const getByteKey = (process.env.GETBYTE_API_KEY || "").trim();
  if (getByteKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getByteKey}`,
      };
      const body = JSON.stringify({ plate: cleanPlate });
      const gravameRes = await fetch("https://api.getbyte.co/api/v1/vehicles/gravame", {
        method: "POST",
        headers,
        body,
        signal: controller.signal,
      });

      let hasAuction = false;
      let auctioneer: string | undefined;
      let auctionCondition: string | undefined;
      let auctionScore = 0;
      let hasSinistro = false;
      let sinistroDesc: string | undefined;
      let cost = 2.9;
      let auctionOk = !includeAuctionAndSinistro;
      let sinistroOk = !includeAuctionAndSinistro;

      if (includeAuctionAndSinistro) {
        const [auctionRes, sinistroRes] = await Promise.all([
          fetch("https://api.getbyte.co/api/v1/vehicles/auction", {
            method: "POST",
            headers,
            body,
            signal: controller.signal,
          }),
          fetch("https://api.getbyte.co/api/v1/vehicles/sinistro", {
            method: "POST",
            headers,
            body,
            signal: controller.signal,
          }),
        ]);
        if (auctionRes.ok) {
          auctionOk = true;
          const aj = (await auctionRes.json()) as {
            data?: {
              consta?: boolean;
              leiloes?: Array<{ comitente?: string; tipo_monta?: string; leiloeiro?: string }>;
              score?: { aceitacao_percentual?: number };
            };
          };
          hasAuction = Boolean(aj.data?.consta);
          auctioneer = aj.data?.leiloes?.[0]?.leiloeiro || aj.data?.leiloes?.[0]?.comitente || undefined;
          auctionCondition = aj.data?.leiloes?.[0]?.tipo_monta || undefined;
          auctionScore = hasAuction ? Math.max(40, 100 - Number(aj.data?.score?.aceitacao_percentual || 50)) : 0;
          cost += 14.9;
        }
        if (sinistroRes.ok) {
          sinistroOk = true;
          const sj = (await sinistroRes.json()) as {
            data?: { consta?: boolean; descricao?: string; tipo?: string };
          };
          hasSinistro = Boolean(sj.data?.consta);
          sinistroDesc = sj.data?.descricao || sj.data?.tipo || undefined;
          cost += 14.9;
        }
      }
      clearTimeout(timer);

      if (gravameRes.ok && auctionOk && sinistroOk) {
        const gj = (await gravameRes.json()) as {
          data?: { consta?: boolean; ativo?: boolean; agente_financeiro?: string; financeira?: string };
        };
        const gravameAtivo = Boolean(gj.data?.consta || gj.data?.ativo);
        const institution = gj.data?.agente_financeiro || gj.data?.financeira || undefined;
        return {
          provider: "GETBYTE",
          costBrl: Number(cost.toFixed(2)),
          isDemo: false,
          latencyMs: Date.now() - start,
          data: {
            gravame: {
              status: gravameAtivo ? "ATIVO" : "LIVRE",
              institution,
              plainNote: gravameAtivo
                ? `Consta financiamento/gravame ativo (${institution || "instituição financeira"}).`
                : "Sem gravame financeiro ativo.",
            },
            auction: {
              hasAuction,
              riskScore: auctionScore,
              auctioneer,
              condition: auctionCondition,
              plainNote: hasAuction
                ? `Passagem por leilão localizada (${auctioneer || "leiloeiro oficial"}${auctionCondition ? ` · ${auctionCondition}` : ""}).`
                : "Nenhuma passagem por leilão localizada na base oficial.",
            },
            sinistro: {
              hasSinistro,
              severity: hasSinistro ? "INDICIO" : undefined,
              description: sinistroDesc,
              plainNote: hasSinistro
                ? `Indício de sinistro identificado (${sinistroDesc || "seguradora"}).`
                : "Sem indício de sinistro registrado.",
            },
            owners: {
              totalOwners: 0,
              hasCompanyOwner: false,
              statesHistory: [],
              plainNote: "Consulta oficial sem exposição de dados pessoais (LGPD).",
            },
            kmHistory: [],
            kmTamperingAlert: false,
            recallsBureau: [],
            source: "GETBYTE_REAL",
            fetchedAt: now,
          },
        };
      }
    } catch {
      // Continua para o próximo provedor oficial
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
        const leilao = Boolean(json.possui_leilao || json.leilao);
        const sinistro = Boolean(json.possui_sinistro || json.sinistro);
        const gravameAtivo = Boolean(json.gravame_ativo);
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
              riskScore: leilao ? 72 : 0,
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
            source: "ANYCAR_REAL",
            fetchedAt: now,
          },
        };
      }
    } catch {
      // Fallback to Direct Data or demo
    }
  }

  // 2) Conector real Direct Data modular
  // 0) Conector real getByte (Roubo/Furto + RENAJUD)
  const getByteKey = (process.env.GETBYTE_API_KEY || "").trim();
  if (getByteKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getByteKey}`,
      };
      const body = JSON.stringify({ plate: cleanPlate });
      const [rouboRes, renajudRes] = await Promise.all([
        fetch("https://api.getbyte.co/api/v1/vehicles/roubo-furto", {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        }),
        fetch("https://api.getbyte.co/api/v1/vehicles/renajud", {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        }),
      ]);
      clearTimeout(timer);

      if (rouboRes.ok && renajudRes.ok) {
        const rj = (await rouboRes.json()) as { data?: { consta?: boolean; alerta?: boolean } };
        const nj = (await renajudRes.json()) as {
          data?: { consta?: boolean; total?: number; restricoes?: unknown[] };
        };
        const activeTheft = Boolean(rj.data?.consta || rj.data?.alerta);
        const hasRenajud = Boolean(nj.data?.consta);
        const blocksCount = Number(nj.data?.total || nj.data?.restricoes?.length || (hasRenajud ? 1 : 0));
        return {
          provider: "GETBYTE",
          costBrl: 5.8,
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
              blocksCount,
              plainNote: hasRenajud
                ? `BLOQUEIO JUDICIAL ATIVO no Renajud (${blocksCount} ocorrência(s)) — não transfira sem baixa judicial.`
                : "Zero bloqueios judiciais ativos no Renajud.",
            },
            adminRestrictions: {
              hasRestriction: false,
              items: [],
              plainNote: "Sem restrições administrativas retornadas.",
            },
            debts: {
              totalDebtsBrl: 0,
              ipvaPendingBrl: 0,
              finesBrl: 0,
              finesCount: 0,
              licensingOk: true,
              items: [],
              plainNote: "Confirme débitos estaduais do dia no portal SEFAZ/Detran do estado.",
            },
            source: "GETBYTE_REAL",
            fetchedAt: now,
          },
        };
      }
    } catch {
      // Continua para o próximo provedor oficial
    }
  }

  const directDataToken = (process.env.DIRECT_DATA_TOKEN || process.env.DIRECTDATA_TOKEN || "").trim();
  if (directDataToken) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const gravameRes = await fetch(
        `https://apiv3.directd.com.br/api/Gravame?PLACA=${cleanPlate}&TOKEN=${directDataToken}`,
        { signal: controller.signal }
      );
      let hasAuction = false;
      let auctioneer: string | undefined;
      let cost = 1.8;

      if (includeAuctionAndSinistro) {
        const leilaoRes = await fetch(
          `https://apiv3.directd.com.br/api/Leilao?PLACA=${cleanPlate}&TOKEN=${directDataToken}`,
          { signal: controller.signal }
        );
        if (leilaoRes.ok) {
          const leilaoJson = (await leilaoRes.json()) as { retorno?: { possuiLeilao?: boolean; leiloeiro?: string } };
          hasAuction = Boolean(leilaoJson.retorno?.possuiLeilao);
          auctioneer = leilaoJson.retorno?.leiloeiro;
          cost += 12.0;
        }
      }
      clearTimeout(timer);

      if (gravameRes.ok) {
        const gJson = (await gravameRes.json()) as { retorno?: { status?: string; agenteFinanceiro?: string } };
        const isAtivo = /ativo|inclus/i.test(gJson.retorno?.status || "");
        return {
          provider: "DIRECT_DATA",
          costBrl: cost,
          isDemo: false,
          latencyMs: Date.now() - start,
          data: {
            gravame: {
              status: isAtivo ? "ATIVO" : "LIVRE",
              institution: gJson.retorno?.agenteFinanceiro,
              plainNote: isAtivo
                ? `Financiamento ativo encontrado (${gJson.retorno?.agenteFinanceiro || "banco"}).`
                : "Veículo livre de alienação fiduciária ativa.",
            },
            auction: {
              hasAuction,
              riskScore: hasAuction ? 70 : 0,
              auctioneer,
              plainNote: hasAuction
                ? `Passagem por leilão localizada (${auctioneer || "base nacional"}).`
                : "Nenhuma passagem por leilão encontrada.",
            },
            sinistro: {
              hasSinistro: false,
              plainNote: "Sinistro não consultado nesta fonte (Direct Data entrega só gravame e leilão).",
            },
            owners: {
              totalOwners: 0,
              hasCompanyOwner: false,
              statesHistory: [],
              plainNote: "Quantidade de donos não informada por esta fonte.",
            },
            kmHistory: [],
            kmTamperingAlert: false,
            recallsBureau: [],
            source: "DIRECT_DATA_REAL",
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
export async function fetchShortBureauData(plate: string): Promise<BureauFetchOutput<ShortBureauData>> {
  const start = Date.now();
  const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const now = new Date().toISOString();

  // 0) Conector real getByte (Roubo/Furto + RENAJUD)
  const getByteKey = (process.env.GETBYTE_API_KEY || "").trim();
  if (getByteKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getByteKey}`,
      };
      const body = JSON.stringify({ plate: cleanPlate });
      const [rouboRes, renajudRes] = await Promise.all([
        fetch("https://api.getbyte.co/api/v1/vehicles/roubo-furto", {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        }),
        fetch("https://api.getbyte.co/api/v1/vehicles/renajud", {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        }),
      ]);
      clearTimeout(timer);

      if (rouboRes.ok && renajudRes.ok) {
        const rj = (await rouboRes.json()) as { data?: { consta?: boolean; alerta?: boolean } };
        const nj = (await renajudRes.json()) as {
          data?: { consta?: boolean; total?: number; restricoes?: unknown[] };
        };
        const activeTheft = Boolean(rj.data?.consta || rj.data?.alerta);
        const hasRenajud = Boolean(nj.data?.consta);
        const blocksCount = Number(nj.data?.total || nj.data?.restricoes?.length || (hasRenajud ? 1 : 0));
        return {
          provider: "GETBYTE",
          costBrl: 5.8,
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
              blocksCount,
              plainNote: hasRenajud
                ? `BLOQUEIO JUDICIAL ATIVO no Renajud (${blocksCount} ocorrência(s)) — não transfira sem baixa judicial.`
                : "Zero bloqueios judiciais ativos no Renajud.",
            },
            adminRestrictions: {
              hasRestriction: false,
              items: [],
              plainNote: "Sem restrições administrativas retornadas.",
            },
            debts: {
              totalDebtsBrl: 0,
              ipvaPendingBrl: 0,
              finesBrl: 0,
              finesCount: 0,
              licensingOk: true,
              items: [],
              plainNote: "Confirme débitos estaduais do dia no portal SEFAZ/Detran do estado.",
            },
            source: "GETBYTE_REAL",
            fetchedAt: now,
          },
        };
      }
    } catch {
      // Continua para o próximo provedor oficial
    }
  }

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
        const rouboJson = (await rouboRes.json()) as { retorno?: { possuiAlerta?: boolean } };
        const renajudJson = (await renajudRes.json()) as { retorno?: { possuiRestricao?: boolean; quantidade?: number } };
        const activeTheft = Boolean(rouboJson.retorno?.possuiAlerta);
        const hasRenajud = Boolean(renajudJson.retorno?.possuiRestricao);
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
              blocksCount: Number(renajudJson.retorno?.quantidade || (hasRenajud ? 1 : 0)),
              plainNote: hasRenajud
                ? "BLOQUEIO JUDICIAL ATIVO no Renajud — não transfira sem baixa judicial."
                : "Zero bloqueios judiciais no Renajud.",
            },
            adminRestrictions: {
              hasRestriction: false,
              items: [],
              plainNote: "Sem restrições administrativas retornadas.",
            },
            debts: {
              totalDebtsBrl: 0,
              ipvaPendingBrl: 0,
              finesBrl: 0,
              finesCount: 0,
              licensingOk: true,
              items: [],
              plainNote: "Confirme débitos estaduais do dia direto no portal SEFAZ/Detran do estado.",
            },
            source: "DIRECT_DATA_REAL",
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

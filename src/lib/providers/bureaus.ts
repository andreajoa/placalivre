import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { toMercosulPlate } from "../plate";
import { buildFipeHistoryCurve } from "./fipe";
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
    apiPlacas: Boolean(
      process.env.API_PLACAS_TOKEN ||
        process.env.APIPLACAS_TOKEN ||
        process.env.SIMPLES_API_TOKEN ||
        process.env.SIMPLESAPI_TOKEN
    ),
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

function deterministicHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Conector real: API Placas / Simples API (Cadastro Básico ~R$ 0,03 - R$ 0,10)
 */
export async function fetchBasicPlateFromBureau(
  plate: string,
  hintModel?: { brand?: string; model?: string; yearModel?: number; uf?: string }
): Promise<BureauFetchOutput<BasicVehicleData>> {
  const start = Date.now();
  const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const mercosul = toMercosulPlate(cleanPlate);

  // 1) Tenta API Placas v3 real (https://wdapi2.com.br/v3/completa ou /v3/basico — R$ 0,03/placa!)
  const apiPlacasToken = (process.env.API_PLACAS_TOKEN || process.env.APIPLACAS_TOKEN || "").trim();
  if (apiPlacasToken) {
    const v3Endpoints = [
      `https://wdapi2.com.br/v3/completa/${cleanPlate}`,
      `https://wdapi2.com.br/v3/basico/${cleanPlate}`,
    ];
    for (const endpoint of v3Endpoints) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(endpoint, {
          headers: {
            Authorization: `Bearer ${apiPlacasToken}`,
            Accept: "application/json",
          },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (res.ok) {
          const raw = (await res.json()) as Record<string, unknown>;
          const json =
            raw.dados && typeof raw.dados === "object"
              ? (raw.dados as Record<string, unknown>)
              : raw;
          const brand = String(json.marca || json.MARCA || "").trim();
          const model = String(json.modelo || json.MODELO || "").trim();
          if (brand || model) {
            const fipeObj = (
              json.fipe as { dados?: Array<{ codigo_fipe?: string; texto_valor?: string }> }
            )?.dados?.[0];
            const catalogMatch = BRAZIL_MODEL_CATALOG.find(
              (c) =>
                c.brand.toLowerCase() === brand.toLowerCase() &&
                model.toLowerCase().includes(c.model.toLowerCase())
            );
            const parsedFipe = fipeObj?.texto_valor
              ? Number.parseFloat(fipeObj.texto_valor.replace(/[^\d,]/g, "").replace(",", ".")) ||
                catalogMatch?.avgFipeBrl ||
                68000
              : catalogMatch?.avgFipeBrl || 68000;
            const yearFab = Number(json.anofabricacao || json.ano || json.anoFabricacao || 2021);
            const yearModel = Number(json.anomodelo || json.anoModelo || json.ano || yearFab);
            return {
              provider: "API_PLACAS",
              costBrl: 0.03,
              isDemo: false,
              latencyMs: Date.now() - start,
              data: {
                plate: cleanPlate,
                plateMercosul: mercosul,
                brand: brand || hintModel?.brand || "Veículo",
                model: model || hintModel?.model || "Consultado",
                version: String(json.submodelo || json.SUBMODELO || json.versao || json.VERSAO || model || ""),
                yearFab: Number.isFinite(yearFab) ? yearFab : 2021,
                yearModel: Number.isFinite(yearModel) ? yearModel : 2021,
                color: String(json.cor || json.COR || "Não informada"),
                fuel: String(json.combustivel || json.COMBUSTIVEL || "Flex"),
                category: String(json.segmento || json.especie || catalogMatch?.category || "Automóvel"),
                city: String(json.municipio || json.MUNICIPIO || "Brasil"),
                uf: String(json.uf || json.UF || hintModel?.uf || "SP").toUpperCase().slice(0, 2),
                vin: json.chassi ? String(json.chassi) : undefined,
                engineNumber: json.motor ? String(json.motor) : undefined,
                fipeCode: fipeObj?.codigo_fipe || catalogMatch?.fipeCode,
                fipeValueBrl: parsedFipe,
                fipeHistory: buildFipeHistoryCurve(parsedFipe, catalogMatch?.depreciation12mPct || -6.2),
                originCountry: String(json.origem || json.procedencia || "Nacional"),
                source: "API_PLACAS_V3_REAL",
              },
            };
          }
        }
      } catch {
        // Try next endpoint
      }
    }
  }

  // 2) Tenta Simples API real se token configurado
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
        const fipeVal = Number(json.valor_fipe || 79000);
        return {
          provider: "SIMPLES_API",
          costBrl: 0.1,
          isDemo: false,
          latencyMs: Date.now() - start,
          data: {
            plate: cleanPlate,
            plateMercosul: mercosul,
            brand: String(json.marca || hintModel?.brand || "Chevrolet"),
            model: String(json.modelo || hintModel?.model || "Onix"),
            version: String(json.versao || json.modelo || "Flex"),
            yearFab: Number(json.ano_fabricacao || 2021),
            yearModel: Number(json.ano_modelo || 2022),
            color: String(json.cor || "Branco"),
            fuel: String(json.combustivel || "Flex"),
            category: String(json.categoria || "Hatch"),
            city: String(json.municipio || "São Paulo"),
            uf: String(json.uf || hintModel?.uf || "SP"),
            vin: json.chassi ? String(json.chassi) : undefined,
            fipeCode: json.codigo_fipe ? String(json.codigo_fipe) : undefined,
            fipeValueBrl: fipeVal,
            fipeHistory: buildFipeHistoryCurve(fipeVal, -5.8),
            originCountry: "Brasil",
            source: "SIMPLES_API_REAL",
          },
        };
      }
    } catch {
      // Fall through
    }
  }

  // 3) Modo Sandbox / Simulador Determinístico Realista (quando ainda sem API key paga)
  const h = deterministicHash(cleanPlate);
  const picked =
    (hintModel?.model &&
      BRAZIL_MODEL_CATALOG.find((m) =>
        m.model.toLowerCase().includes(hintModel.model!.toLowerCase())
      )) ||
    BRAZIL_MODEL_CATALOG[h % BRAZIL_MODEL_CATALOG.length];

  const colors = ["Branco", "Prata", "Preto", "Cinza Grafite", "Vermelho", "Azul Metálico"];
  const cities = [
    { city: "São Paulo", uf: "SP" },
    { city: "Belo Horizonte", uf: "MG" },
    { city: "Curitiba", uf: "PR" },
    { city: "Campinas", uf: "SP" },
    { city: "Rio de Janeiro", uf: "RJ" },
    { city: "Porto Alegre", uf: "RS" },
    { city: "Goiânia", uf: "GO" },
    { city: "Salvador", uf: "BA" },
    { city: "Fortaleza", uf: "CE" },
    { city: "Florianópolis", uf: "SC" },
  ];
  const loc = hintModel?.uf
    ? { city: cities.find((c) => c.uf === hintModel.uf)?.city || "Capital", uf: hintModel.uf }
    : cities[h % cities.length];
  const yearModel = hintModel?.yearModel || 2019 + (h % 6);
  const fipeAdjusted = Math.round((picked.avgFipeBrl * (0.86 + ((yearModel - 2019) * 0.045))) / 100) * 100;

  return {
    provider: "DEMO_SANDBOX",
    costBrl: 0,
    isDemo: true,
    latencyMs: Date.now() - start,
    data: {
      plate: cleanPlate,
      plateMercosul: mercosul,
      brand: hintModel?.brand || picked.brand,
      model: hintModel?.model || picked.model,
      version: `${picked.specs.engine} · ${picked.specs.transmission}`,
      yearFab: yearModel - (h % 2),
      yearModel,
      color: colors[h % colors.length],
      fuel: picked.specs.fuelType,
      category: picked.category,
      city: loc.city,
      uf: loc.uf,
      vin: `9BWZZZ377${String(yearModel).slice(-1)}P${String(100000 + (h % 899999))}`,
      engineNumber: `PL${String(100000 + (h % 899999))}`,
      fipeCode: picked.fipeCode,
      fipeValueBrl: fipeAdjusted,
      fipeHistory: buildFipeHistoryCurve(fipeAdjusted, picked.depreciation12mPct),
      originCountry: "Brasil",
      source: "MODO_DEMONSTRACAO_BASE_PLACALIVRE",
    },
  };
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
              totalOwners: Number(json.quantidade_proprietarios || 2),
              hasCompanyOwner: Boolean(json.teve_proprietario_pj),
              statesHistory: Array.isArray(json.ufs) ? (json.ufs as string[]) : ["SP"],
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
              plainNote: "Nenhum indício de sinistro retornado nesta consulta.",
            },
            owners: {
              totalOwners: 2,
              hasCompanyOwner: false,
              statesHistory: ["SP"],
              plainNote: "Histórico consultado via Direct Data.",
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

  // 3) Simulador realista (quando chaves de birô ainda não estão preenchidas no .env)
  const h = deterministicHash(cleanPlate);
  const bucket = h % 10;
  const hasAuction = includeAuctionAndSinistro && bucket >= 7;
  const hasSinistro = includeAuctionAndSinistro && bucket === 9;
  const gravameAtivo = bucket === 5 || bucket === 8;

  return {
    provider: "DEMO_SANDBOX",
    costBrl: 0,
    isDemo: true,
    latencyMs: Date.now() - start,
    data: {
      gravame: {
        status: gravameAtivo ? "ATIVO" : bucket % 2 === 0 ? "BAIXADO" : "LIVRE",
        institution: gravameAtivo ? "Banco Santander Financiamentos" : bucket % 2 === 0 ? "Itaú Veículos (Quitado)" : undefined,
        contractDate: "2022-05-18",
        plainNote: gravameAtivo
          ? "Consta financiamento ativo — exija boleto oficial de quitação direta ao banco antes de transferir."
          : bucket % 2 === 0
            ? "Já foi financiado no passado, mas está 100% quitado (baixa de gravame confirmada)."
            : "Sem nenhum registro de financiamento ativo.",
      },
      auction: {
        hasAuction,
        riskScore: hasSinistro ? 85 : hasAuction ? 46 : 0,
        category: hasSinistro ? "SEGURADORA" : hasAuction ? "FINANCEIRO" : undefined,
        auctioneer: hasAuction ? (hasSinistro ? "Copart Brasil" : "Sodré Santoro") : undefined,
        lotNumber: hasAuction ? `Lote ${100 + (h % 899)}` : undefined,
        date: hasAuction ? "2024-04-15" : undefined,
        condition: hasSinistro ? "Média Monta recuperada" : hasAuction ? "Retomado de financeira (sem batida)" : undefined,
        plainNote: hasSinistro
          ? "Passagem por leilão de seguradora (Média Monta) — desvalorização estimada de 25% a 35%."
          : hasAuction
            ? "Passagem por leilão financeiro (banco) — desvalorização estimada de 12% a 18%."
            : "Nenhuma passagem por leilão identificada nas bases consultadas.",
      },
      sinistro: {
        hasSinistro,
        severity: hasSinistro ? "MEDIA_MONTA" : undefined,
        date: hasSinistro ? "2024-01-22" : undefined,
        description: hasSinistro ? "Indício de sinistro de seguradora com emissão de CSV." : undefined,
        plainNote: hasSinistro
          ? "Alerta de sinistro de seguradora — cote o seguro nessa placa antes de negociar."
          : "Nenhum registro de sinistro ou perda total.",
      },
      owners: {
        totalOwners: 1 + (h % 3),
        hasCompanyOwner: bucket === 6 || bucket === 9,
        statesHistory: bucket % 3 === 0 ? ["SP", "MG"] : ["SP"],
        plainNote:
          bucket === 6 || bucket === 9
            ? "Possui passagem anterior por pessoa jurídica (frota/locadora ou revenda)."
            : "Histórico compatível com uso particular.",
      },
      kmHistory: [
        { date: "2023-05-12", km: 22400 + (h % 8000), source: "Revisão Periódica" },
        { date: "2024-06-19", km: 41200 + (h % 11000), source: "Vistoria Anterior" },
        { date: "2025-09-08", km: 56800 + (h % 14000), source: "Registro de Mercado" },
      ],
      kmTamperingAlert: false,
      recallsBureau: [],
      source: "MODO_DEMONSTRACAO_BIRO",
      fetchedAt: now,
    },
  };
}

/**
 * Conector real: Camada Curta (Roubo/Furto atual, Renajud atual, Débitos/Multas/IPVA)
 */
export async function fetchShortBureauData(plate: string): Promise<BureauFetchOutput<ShortBureauData>> {
  const start = Date.now();
  const cleanPlate = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const now = new Date().toISOString();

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

  const h = deterministicHash(cleanPlate);
  const hasFines = h % 3 === 0;
  const fineTotal = hasFines ? Number((195.23 * (1 + (h % 3))).toFixed(2)) : 0;

  return {
    provider: "DEMO_SANDBOX",
    costBrl: 0,
    isDemo: true,
    latencyMs: Date.now() - start,
    data: {
      theft: {
        activeAlert: false,
        historicalAlert: false,
        plainNote: "Sem ocorrência ativa ou histórica de roubo e furto.",
      },
      renajud: {
        hasBlock: false,
        blocksCount: 0,
        plainNote: "Livre de bloqueios judiciais (Renajud limpo).",
      },
      adminRestrictions: {
        hasRestriction: false,
        items: [],
        plainNote: "Sem restrições administrativas no Detran.",
      },
      debts: {
        totalDebtsBrl: fineTotal,
        ipvaPendingBrl: 0,
        finesBrl: fineTotal,
        finesCount: hasFines ? 1 + (h % 3) : 0,
        licensingOk: true,
        items: hasFines
          ? [{ type: "Multa", description: "Infração de trânsito pendente", amountBrl: fineTotal, date: "2026-04-10" }]
          : [],
        plainNote: hasFines
          ? `Consta R$ ${fineTotal.toFixed(2).replace(".", ",")} em multas — negocie quitação antes da transferência.`
          : "IPVA, licenciamento e multas em dia.",
      },
      source: "MODO_DEMONSTRACAO_BIRO",
      fetchedAt: now,
    },
  };
}

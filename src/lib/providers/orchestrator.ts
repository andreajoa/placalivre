import { findVehicleProfile } from "@/data/brazil-models";
import { generateHumanVerdict } from "../ai/gemini";
import { evaluateThreeTierCache, extractPermanentFlags } from "../cache-engine";
import { normalizePlate, toMercosulPlate } from "../plate";
import { store } from "../store";
import { decodeVinLocal } from "../vin-decoder";
import {
  BASIC_COST, COMPLETE_COST, fetchBasicPlateFromBureau, hasBinIdentifier,
  fetchMediumBureauData,
  fetchShortBureauData,
  ingestRealPlateToOwnApi,
} from "./bureaus";
import { fipeHistory, fipePriceByCode, realVariationPct } from "./fipe-oficial";
import { PaidDataUnavailableError, isDemoSource, missingSourcesForTier } from "./paid-readiness";
import type {
  BasicVehicleData,
  FullVehicleReportPayload,
  MediumBureauData,
  ReportTier,
  ShortBureauData,
} from "./types";

export interface RunVehicleConsultationInput {
  plate: string;
  tier: ReportTier;
  userId?: string | null;
  askingPriceBrl?: number;
  askingKm?: number;
  ufOverride?: string;
  hintBrand?: string;
  hintModel?: string;
  hintYear?: number;
  forceRefreshShort?: boolean;
  pricePaidBrl?: number;
  /** Só placas-vitrine (exemplo ilustrativo). Camada paga nunca sai do simulador para cliente. */
  allowDemo?: boolean;
  delivery?: {
    basic: BasicVehicleData; basicCost:number; providerCost:number;
    medium?:MediumBureauData; short?:ShortBureauData;
  };
}

export async function runVehicleConsultation(input: RunVehicleConsultationInput) {
  // Trava anti-laudo inventado: camada paga só com base oficial real.
  const ready=input.delivery;
  const strictPaid = input.tier !== "FREE_XRAY" && !input.allowDemo;
  if (strictPaid) {
    const missing = missingSourcesForTier(input.tier);
    if (missing.length) throw new PaidDataUnavailableError(missing);
  }
  const demoLayersRefused: string[] = [];
  const plate = normalizePlate(input.plate);
  const plateMercosul = toMercosulPlate(plate);
  const settings = await store.getSettings();
  const cached = await store.getVehicleCache(plate);
  // Placa-vitrine (exemplo fictício rotulado): só lê o que está gravado, nunca consulta nem inventa.
  const showcase = Boolean(input.allowDemo && cached?.basicData);
  const evaluated = evaluateThreeTierCache(cached, settings.cacheTtl, Boolean(input.forceRefreshShort));
  const cacheEval = showcase
    ? { ...evaluated, basicFresh: true, mediumFresh: Boolean(cached?.mediumData), shortFresh: Boolean(cached?.shortData) }
    : evaluated;

  const cachedLayersUsed: string[] = [];
  let apiCostBrl = 0;
  let cacheSavedBrl = 0;
  let isDemoBureau = showcase; // vitrine = exemplo fictício, sempre rotulado

  // 1) CAMADA PERMANENTE (Cadastro Básico da Placa)
  let basic: BasicVehicleData;
  let basicFetchedAt = cached?.basicFetchedAt || new Date().toISOString();

  const full = input.tier !== "FREE_XRAY";
  const avoidedCost = full ? COMPLETE_COST : BASIC_COST;
  const adequate = !full || hasBinIdentifier(cached?.basicData?.vin, cached?.basicData?.engineNumber);
  if(ready){
    if(isDemoSource(ready.basic.source)||ready.basic.plate!==plate||input.allowDemo)throw new PaidDataUnavailableError(["CADASTRO"]);
    basic=ready.basic;
    basicFetchedAt=new Date().toISOString();
    apiCostBrl=ready.basicCost+ready.providerCost;
  } else if (cacheEval.basicFresh && cached?.basicData && (showcase || (adequate && !isDemoSource(cached.basicData.source)))) {
    basic = cached.basicData;
    cachedLayersUsed.push("PERMANENTE_CADASTRO");
    cacheSavedBrl += avoidedCost;
    await store.logBureauCall({
      plate,
      module: "BASIC",
      provider: "CACHE_PERMANENTE",
      cacheHit: true,
      costBrl: 0,
      savedBrl: avoidedCost,
      latencyMs: 2,
      success: true,
    });
  } else {
    // Só fonte real; sem fonte → VehicleSourceUnavailableError (nada é inventado).
    const res = await fetchBasicPlateFromBureau(plate, full);
    basic = res.data;
    basicFetchedAt = new Date().toISOString();
    apiCostBrl += res.costBrl;
    isDemoBureau = isDemoBureau || res.isDemo;
    await store.logBureauCall({
      plate,
      module: "BASIC",
      provider: res.provider,
      cacheHit: false,
      costBrl: res.costBrl,
      savedBrl: 0,
      latencyMs: res.latencyMs,
      success: true,
    });
  }

  // FIPE OFICIAL: preço do mês + histórico real de 12 meses pelo código FIPE do cadastro.
  const profile = findVehicleProfile(basic.brand, basic.model);
  let fipeVariationPct: number | undefined;
  if (!showcase && basic.fipeCode && basic.yearModel) {
    for (const fuelCode of [5, 1, 3, 2]) {
      try {
        const tipo = /caminh|ônibus|onibus/i.test(basic.category) ? "caminhoes" : /moto/i.test(basic.category) ? "motos" : "carros";
        const atual = await fipePriceByCode(tipo, basic.fipeCode, basic.yearModel, fuelCode);
        basic.fipeValueBrl = atual.valueBrl;
        basic.fipeHistory = await fipeHistory(
          (ref) => fipePriceByCode(tipo, basic.fipeCode as string, basic.yearModel, fuelCode, ref),
          12
        );
        fipeVariationPct = realVariationPct(basic.fipeHistory);
        break;
      } catch {
        // tenta o próximo combustível
      }
    }
  } else if (showcase) {
    fipeVariationPct = realVariationPct(basic.fipeHistory);
  }
  const vinDecoded = basic.vin ? decodeVinLocal(basic.vin) : undefined;

  // 2) CAMADAS PAGAS (Média e Curta) — só acionadas em ESSENTIAL, COMPLETE ou REFRESH_DYNAMIC
  let medium: MediumBureauData | undefined = cached?.mediumData || undefined;
  let mediumFetchedAt = cached?.mediumFetchedAt || null;
  let mediumSource = cached?.mediumSource || null;

  let short: ShortBureauData | undefined = cached?.shortData || undefined;
  let shortFetchedAt = cached?.shortFetchedAt || null;
  let shortSource = cached?.shortSource || null;

  const needsPaidShort =
    input.tier === "ESSENTIAL" || input.tier === "COMPLETE" || input.tier === "REFRESH_DYNAMIC";
  const needsPaidMedium =
    input.tier === "GRAVAME_ONLY" ||
    input.tier === "AUCTION_ONLY" ||
    input.tier === "ESSENTIAL" ||
    input.tier === "COMPLETE";
  const needsAuctionAndSinistro = input.tier === "AUCTION_ONLY" || input.tier === "COMPLETE";

  if(ready){
    medium=ready.medium; short=ready.short;
    mediumSource=medium?.source||null; shortSource=short?.source||null;
    if((needsPaidMedium && (!medium?.validated||medium.source!=="CREDPRO_REAL"))||
       (needsPaidShort && (!short?.validated||short.source!=="CREDPRO_REAL"))||
       (needsAuctionAndSinistro && (medium?.auction.hasAuction==null||medium?.sinistro.hasSinistro==null))||
       (input.tier==="COMPLETE" && short?.debts.totalDebtsBrl==null))throw new PaidDataUnavailableError(["CREDPRO"]);
  }
  if (!ready && needsPaidMedium) {
    const canReuseMedium =
      cacheEval.mediumFresh &&
      cached?.mediumData &&
      (showcase || (cached.mediumData.validated && (cacheEval.mediumAgeDays ?? Infinity) <= settings.cacheTtl.mediumTtlDays &&
        (!needsAuctionAndSinistro || (typeof cached.mediumData.auction?.hasAuction==="boolean" &&
          typeof cached.mediumData.sinistro?.hasSinistro==="boolean")))) &&
      (showcase || !(isDemoSource(cached.mediumSource) || isDemoSource(cached.mediumData.source)));

    if (canReuseMedium && cached?.mediumData) {
      medium = cached.mediumData;
      cachedLayersUsed.push(cacheEval.permanentRiskLocked ? "PERMANENTE_LEILAO_SINISTRO" : "MEDIO_BIRO");
      const saved = needsAuctionAndSinistro ? 22.5 : 1.8;
      cacheSavedBrl += saved;
      await store.logBureauCall({
        plate,
        module: needsAuctionAndSinistro ? "AUCTION_SINISTRO_GRAVAME" : "GRAVAME",
        provider: "CACHE_SMART",
        cacheHit: true,
        costBrl: 0,
        savedBrl: saved,
        latencyMs: 2,
        success: true,
      });
    } else {
      const res = await fetchMediumBureauData(plate, needsAuctionAndSinistro).catch((err) => {
        if (err instanceof PaidDataUnavailableError) return null;
        throw err;
      });
      if (!res) {
        // Base oficial falhou: não grava nem entrega dado simulado.
        demoLayersRefused.push(needsAuctionAndSinistro ? "LEILAO_SINISTRO" : "GRAVAME");
      } else {
        medium = res.data;
        mediumFetchedAt = new Date().toISOString();
        mediumSource = res.provider;
        apiCostBrl += res.costBrl;
        isDemoBureau = isDemoBureau || res.isDemo;
      }
      await store.logBureauCall({
        plate,
        module: needsAuctionAndSinistro ? "AUCTION_SINISTRO_GRAVAME" : "GRAVAME",
        provider: res?.provider ?? "INDISPONIVEL",
        cacheHit: false,
        costBrl: res?.costBrl ?? 0,
        savedBrl: 0,
        latencyMs: res?.latencyMs ?? 0,
        success: Boolean(res),
      });
    }
  }

  if (!ready && needsPaidShort && !demoLayersRefused.length) {
    if (
      cacheEval.shortFresh &&
      cached?.shortData &&
      (showcase || (cached.shortData.validated && (input.tier!=="COMPLETE" || typeof cached.shortData.debts?.totalDebtsBrl==="number"))) &&
      (showcase || !(isDemoSource(cached.shortSource) || isDemoSource(cached.shortData.source)))
    ) {
      short = cached.shortData;
      cachedLayersUsed.push("CURTO_RESTRICOES_DEBITOS");
      cacheSavedBrl += 6.85;
      await store.logBureauCall({
        plate,
        module: "THEFT_RENAJUD_DEBTS",
        provider: "CACHE_SMART",
        cacheHit: true,
        costBrl: 0,
        savedBrl: 6.85,
        latencyMs: 2,
        success: true,
      });
    } else {
      const res = await fetchShortBureauData(plate,input.tier==="COMPLETE").catch((err) => {
        if (err instanceof PaidDataUnavailableError) return null;
        throw err;
      });
      if (!res) {
        demoLayersRefused.push("ROUBO_RENAJUD");
      } else {
        short = res.data;
        shortFetchedAt = new Date().toISOString();
        shortSource = res.provider;
        apiCostBrl += res.costBrl;
        isDemoBureau = isDemoBureau || res.isDemo;
      }
      await store.logBureauCall({
        plate,
        module: "THEFT_RENAJUD_DEBTS",
        provider: res?.provider ?? "INDISPONIVEL",
        cacheHit: false,
        costBrl: res?.costBrl ?? 0,
        savedBrl: 0,
        latencyMs: res?.latencyMs ?? 0,
        success: Boolean(res),
      });
    }
  }

  // Atualiza saldo estimado de birô caso tenha havido chamada real paga
  if (!ready && apiCostBrl > 0 && !isDemoBureau) {
    const bureaus = await store.listBureaus();
    const targetCode = mediumSource==="GETBYTE" || shortSource==="GETBYTE" ? "GETBYTE" : mediumSource === "ANYCAR" ? "ANYCAR" : "DIRECT_DATA";
    const acct = bureaus.find((b) => b.code === targetCode);
    if (acct) {
      await store.updateBureau(acct.code, {
        estimatedBalanceBrl: Number(Math.max(0, acct.estimatedBalanceBrl - apiCostBrl).toFixed(2)),
        dailySpendBrl: Number((acct.dailySpendBrl + apiCostBrl).toFixed(2)),
        totalCalls: acct.totalCalls + 1,
        totalSpentBrl: Number((acct.totalSpentBrl + apiCostBrl).toFixed(2)),
      });
    }
  }

  // 3) PERSISTE NO CACHE DE 3 CAMADAS (para nunca pagar 2x pela mesma placa!)
  // Os resultados da getByte pertencem à consulta. Não formar uma base paralela.
  const cacheMedium = ready ? cached?.mediumData || undefined : medium?.source==="GETBYTE_REAL" ? undefined : medium;
  const cacheShort = ready ? cached?.shortData || undefined : short?.source==="GETBYTE_REAL" ? undefined : short;
  if(!ready){
  const permanentFlags = extractPermanentFlags(cached?.permanentFlags, cacheMedium, cacheShort);
  await store.upsertVehicleCache({
    plate,
    plateMercosul,
    vin: basic.vin,
    brand: basic.brand,
    model: basic.model,
    version: basic.version,
    yearFab: basic.yearFab,
    yearModel: basic.yearModel,
    color: basic.color,
    fuel: basic.fuel,
    category: basic.category,
    city: basic.city,
    uf: basic.uf,
    fipeCode: basic.fipeCode,
    fipeValueBrl: basic.fipeValueBrl,
    basicData: basic,
    basicFetchedAt,
    permanentFlags,
    mediumData: cacheMedium || null,
    mediumFetchedAt:cacheMedium?mediumFetchedAt:null,
    mediumSource:cacheMedium?mediumSource:null,
    shortData: cacheShort || null,
    shortFetchedAt:cacheShort?shortFetchedAt:null,
    shortSource:cacheShort?shortSource:null,
    hitCount: (cached?.hitCount || 0) + (cachedLayersUsed.length > 0 ? 1 : 0),
    totalSavedBrl: Number(((cached?.totalSavedBrl || 0) + cacheSavedBrl).toFixed(2)),
  });

  // Alimenta automaticamente o cofre próprio permanente na Cloudflare D1 (só dados 100% reais!)
  if (!isDemoBureau && !showcase && !isDemoSource(basic.source)) {
    await ingestRealPlateToOwnApi({
      plate,
      basic,
      medium: cacheMedium && !isDemoSource(cacheMedium.source) ? cacheMedium : undefined,
      short: cacheShort && !isDemoSource(cacheShort.source) ? cacheShort : undefined,
      basicProvider: basic.source,
      mediumProvider: cacheMedium && mediumSource || undefined,
      shortProvider: cacheShort && shortSource || undefined,
      km: input.askingKm,
      adPriceBrl: input.askingPriceBrl,
      kmSource: input.askingKm ? "ANUNCIO_PLACALIVRE" : undefined,
    });
  }

  }
  // Camadas reais já pagas ficaram no cache (a próxima tentativa não paga de novo);
  // mas o laudo não sai com pedaço faltando nem inventado.
  if (demoLayersRefused.length && !showcase) throw new PaidDataUnavailableError(demoLayersRefused);

  // Se o usuário informou preço/KM de anúncio, alimenta a timeline comunitária permanente!
  if (input.askingKm || input.askingPriceBrl) {
    await store.addTimelineEvent({
      plate,
      eventType: "AD_SEEN",
      eventDate: new Date().toISOString().slice(0, 10),
      km: input.askingKm ?? null,
      priceBrl: input.askingPriceBrl ?? null,
      city: basic.city,
      uf: basic.uf,
      source: "Anúncio analisado no PlacaLivre",
      summary: `Registro comunitário: ${input.askingKm ? `${input.askingKm.toLocaleString("pt-BR")} km` : "KM não informada"} · ${input.askingPriceBrl ? `R$ ${input.askingPriceBrl.toLocaleString("pt-BR")}` : "preço não informado"}.`,
      verified: false,
    });
  }

  const timeline = await store.getTimeline(plate);

  // 4) VEREDITO HUMANO SEMÁFORO (IA Gemini + motor determinístico)
  const visibleMedium = needsPaidMedium ? medium : undefined;
  const visibleShort = needsPaidShort ? short : undefined;

  const showIdentifiers = showcase || input.tier === "BIN_ONLY" || input.tier === "COMPLETE";
  const visibleBasic = showIdentifiers ? basic : { ...basic, vin: undefined, engineNumber: undefined };
  const verdict = await generateHumanVerdict({
    coberturaParcial: input.tier !== "COMPLETE" || isDemoBureau || typeof visibleShort?.theft.activeAlert!=="boolean" ||
      typeof visibleShort?.debts.totalDebtsBrl!=="number" || typeof visibleShort?.debts.licensingOk!=="boolean",
    basic: visibleBasic,
    askingPriceBrl: input.askingPriceBrl,
    askingKm: input.askingKm,
    chronicIssues: [],
    medium: visibleMedium,
    short: visibleShort,
  });

  const payload: FullVehicleReportPayload = {
    plate,
    plateMercosul,
    tier: input.tier,
    generatedAt: new Date().toISOString(),
    askingPriceBrl: input.askingPriceBrl,
    askingKm: input.askingKm,
    basic: visibleBasic,
    vinDecoded: showIdentifiers ? vinDecoded : undefined,
    // Ficha técnica, consumo, crônicos, peças, recalls, avaliações e notas: só entram
    // quando tiverem fonte oficial verificada (Fase B). Nada escrito à mão vai ao laudo.
    chronicIssues: [],
    partsBasket: [],
    openRecalls: [],
    ownerReviews: [],
    modelSlug: profile?.slug,
    locatorGuide:
      "Chassi: confira a gravação no assoalho (geralmente sob o banco dianteiro direito) ou no cofre do motor, e as etiquetas nas colunas e nos vidros. O número tem que ser igual ao do documento (CRLV).",
    depreciation12mPct: fipeVariationPct,
    medium: visibleMedium,
    short: visibleShort,
    timeline: timeline.map((t) => ({
      eventType: t.eventType,
      eventDate: t.eventDate,
      km: t.km,
      priceBrl: t.priceBrl,
      city: t.city,
      uf: t.uf,
      source: t.source,
      summary: t.summary,
      verified: t.verified,
    })),
    cacheMeta: {
      cachedLayersUsed,
      apiCostBrl: Number(apiCostBrl.toFixed(2)),
      cacheSavedBrl: Number(cacheSavedBrl.toFixed(2)),
      isDemoBureau,
      basicAgeDays: cacheEval.basicAgeDays,
      mediumAgeDays: cacheEval.mediumAgeDays,
      shortAgeHours: cacheEval.shortAgeHours,
    },
    verdict,
  };

  const saved = await store.saveReport({
    plate,
    userId: input.userId || null,
    tier: input.tier,
    score: verdict.score,
    signal: verdict.signal,
    payload,
    cachedLayersUsed,
    apiCostBrl: payload.cacheMeta.apiCostBrl,
    cacheSavedBrl: payload.cacheMeta.cacheSavedBrl,
    pricePaidBrl: input.pricePaidBrl || 0,
    isDemoBureau,
  });

  return saved;
}

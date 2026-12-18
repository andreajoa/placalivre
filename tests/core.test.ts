import { describe, expect, it } from "vitest";
import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { BRAZIL_MODEL_CATALOG, findVehicleProfile } from "@/data/brazil-models";
import { matchGlossaryTerms } from "@/data/laudo-glossary";
import { DEFAULT_PLANS, calculateStripeFee } from "@/data/plans-pricing";
import { SEO_GUIDES } from "@/data/seo-guides";
import { evaluateThreeTierCache, extractPermanentFlags, type CachedVehicleRecord } from "@/lib/cache-engine";
import { calculateMonthlyTco } from "@/lib/ipva-tco";
import { detectInputType, isValidPlate, toLegacyPlate, toMercosulPlate } from "@/lib/plate";
import { buildGroundedRagContext, getRagKnowledgeCorpus, retrieveAutomotiveKnowledge } from "@/lib/rag-engine";
import {
  calculateCommissionPayoutSchedule,
  computeAffiliateSplit,
  normalizeAffiliateCode,
} from "@/lib/affiliates";
import { expandModelYears, getAllProgrammaticModelYearParams } from "@/lib/seo-years";
import { decodeVinLocal } from "@/lib/vin-decoder";
import { runVehicleConsultation } from "@/lib/providers/orchestrator";

describe("PlacaLivre Core Engines", () => {
  it("validates and converts Brazilian Mercosul and legacy plates", () => {
    expect(isValidPlate("BRA2E19")).toBe(true);
    expect(isValidPlate("ABC-1234")).toBe(true);
    expect(isValidPlate("1234567")).toBe(false);
    expect(toMercosulPlate("ABC1234")).toBe("ABC1C34");
    expect(toLegacyPlate("ABC1C34")).toBe("ABC1234");
    expect(detectInputType("BRA2E19")).toBe("PLATE");
    expect(detectInputType("9BRB33BE1N2048192")).toBe("VIN");
    expect(detectInputType("https://www.webmotors.com.br/comprar/honda-civic")).toBe("URL");
  });

  it("decodes real Brazilian and Chinese EV VINs (ISO 3779)", () => {
    const corolla = decodeVinLocal("9BRB33BE1N2048192");
    expect(corolla.valid).toBe(true);
    expect(corolla.country).toBe("Brasil");
    expect(corolla.manufacturer).toContain("Toyota");
    expect(corolla.modelYear).toBe(2022);

    const byd = decodeVinLocal("LGXCE6CB0R0012345");
    expect(byd.valid).toBe(true);
    expect(byd.country).toBe("China");
    expect(byd.manufacturer).toContain("BYD");

    const invalid = decodeVinLocal("123INVALID");
    expect(invalid.valid).toBe(false);
  });

  it("covers all 27 Brazilian states IPVA and calculates exemption accurately", () => {
    expect(BRAZIL_IPVA_RULES.length).toBe(27);

    const spNew = calculateMonthlyTco({ fipeValueBrl: 100000, yearModel: 2024, uf: "SP" });
    expect(spNew.isIpvaExempt).toBe(false);
    expect(spNew.ipvaAnnualBrl).toBe(4000);

    const spOld = calculateMonthlyTco({ fipeValueBrl: 35000, yearModel: 2004, uf: "SP" });
    expect(spOld.isIpvaExempt).toBe(true);
    expect(spOld.ipvaAnnualBrl).toBe(0);

    const dfEv = calculateMonthlyTco({
      fipeValueBrl: 136000,
      yearModel: 2025,
      uf: "DF",
      fuelType: "Elétrico",
    });
    expect(dfEv.isIpvaExempt).toBe(true);
    expect(dfEv.ipvaAnnualBrl).toBe(0);
  });

  it("ships robust Day-1 catalog with chronic issues and parts basket", () => {
    expect(BRAZIL_MODEL_CATALOG.length).toBeGreaterThanOrEqual(30);
    const onix = findVehicleProfile("Chevrolet", "Onix");
    expect(onix).toBeDefined();
    expect(onix!.chronicIssues.some((c) => c.title.toLowerCase().includes("correia"))).toBe(true);
    expect(onix!.partsBasket.length).toBeGreaterThanOrEqual(4);
  });

  it("enforces positive worst-case profit margin on EVERY paid plan and beats Olho no Carro", () => {
    const paidPlans = DEFAULT_PLANS.filter((p) => p.priceBrl > 0);
    expect(paidPlans.length).toBeGreaterThanOrEqual(10);

    for (const plan of paidPlans) {
      const cardFee = calculateStripeFee(plan.priceBrl, "card");
      const worstProfit = plan.priceBrl - plan.bureauCostWorstCaseBrl - cardFee;
      expect(worstProfit).toBeGreaterThan(0);
      expect(plan.priceBrl).toBeLessThan(plan.competitorPriceBrl);
    }
  });

  it("locks confirmed auction/sinistro permanently in 3-tier cache and respects short TTL", () => {
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const tenHoursAgo = new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString();

    const record: CachedVehicleRecord = {
      plate: "TST1A23",
      basicData: {
        plate: "TST1A23",
        plateMercosul: "TST1A23",
        brand: "Jeep",
        model: "Renegade",
        version: "1.8",
        yearFab: 2019,
        yearModel: 2019,
        color: "Branco",
        fuel: "Flex",
        category: "SUV",
        city: "Curitiba",
        uf: "PR",
        fipeValueBrl: 82000,
        fipeHistory: [],
        source: "TEST",
      },
      basicFetchedAt: ninetyDaysAgo,
      permanentFlags: extractPermanentFlags(null, {
        gravame: { status: "LIVRE", plainNote: "" },
        auction: { hasAuction: true, riskScore: 80, plainNote: "Leilão" },
        sinistro: { hasSinistro: false, plainNote: "" },
        owners: { totalOwners: 2, hasCompanyOwner: false, statesHistory: ["PR"], plainNote: "" },
        kmHistory: [],
        kmTamperingAlert: false,
        recallsBureau: [],
        source: "TEST",
        fetchedAt: ninetyDaysAgo,
      }),
      mediumData: {
        gravame: { status: "LIVRE", plainNote: "" },
        auction: { hasAuction: true, riskScore: 80, plainNote: "Leilão" },
        sinistro: { hasSinistro: false, plainNote: "" },
        owners: { totalOwners: 2, hasCompanyOwner: false, statesHistory: ["PR"], plainNote: "" },
        kmHistory: [],
        kmTamperingAlert: false,
        recallsBureau: [],
        source: "TEST",
        fetchedAt: ninetyDaysAgo,
      },
      mediumFetchedAt: ninetyDaysAgo,
      shortData: {
        theft: { activeAlert: false, historicalAlert: false, plainNote: "" },
        renajud: { hasBlock: false, blocksCount: 0, plainNote: "" },
        adminRestrictions: { hasRestriction: false, items: [], plainNote: "" },
        debts: { totalDebtsBrl: 0, ipvaPendingBrl: 0, finesBrl: 0, finesCount: 0, licensingOk: true, items: [], plainNote: "" },
        source: "TEST",
        fetchedAt: tenHoursAgo,
      },
      shortFetchedAt: tenHoursAgo,
      hitCount: 0,
      totalSavedBrl: 0,
    };

    const evalNormal = evaluateThreeTierCache(record, { mediumTtlDays: 21, shortTtlHours: 48 }, false);
    expect(evalNormal.basicFresh).toBe(true);
    expect(evalNormal.permanentRiskLocked).toBe(true);
    expect(evalNormal.mediumFresh).toBe(true); // Locked permanently because auction was confirmed!
    expect(evalNormal.shortFresh).toBe(true);
    expect(evalNormal.estimatedSavingsIfReusedBrl).toBeGreaterThan(25);

    const evalForce = evaluateThreeTierCache(record, { mediumTtlDays: 21, shortTtlHours: 48 }, true);
    expect(evalForce.shortFresh).toBe(false);
    expect(evalForce.mediumFresh).toBe(true);
  });

  it("translates Detran jargon and catches famous false positives", () => {
    const matches = matchGlossaryTerms(
      "Gravame baixado na B3, chassi remarcado BIN, passagem por leilao financeiro e bloqueio RENAJUD"
    );
    expect(matches.some((m) => m.term === "RENAJUD")).toBe(true);
    expect(matches.some((m) => m.term === "GRAVAME BAIXADO" && m.likelyFalsePositive)).toBe(true);
    expect(matches.some((m) => m.term === "CHASSI REMARCADO" && m.likelyFalsePositive)).toBe(true);
  });

  it("caches queried plates and reuses them with zero cost on second lookup", async () => {
    const first = await runVehicleConsultation({ plate: "PLV9Z77", tier: "FREE_XRAY" });
    expect(first.payload.basic.plate).toBe("PLV9Z77");

    const second = await runVehicleConsultation({ plate: "PLV9Z77", tier: "FREE_XRAY" });
    expect(second.payload.cacheMeta.cachedLayersUsed).toContain("PERMANENTE_CADASTRO");
    expect(second.payload.cacheMeta.apiCostBrl).toBe(0);
    expect(second.payload.cacheMeta.cacheSavedBrl).toBeGreaterThan(0);
  }, 15000);

  it("indexes RAG knowledge across models, 27-state IPVA, glossary and 12 long-tail SEO/GEO guides", () => {
    expect(SEO_GUIDES.length).toBeGreaterThanOrEqual(12);
    const corpus = getRagKnowledgeCorpus();
    expect(corpus.length).toBeGreaterThanOrEqual(90);

    const onixHits = retrieveAutomotiveKnowledge("onix correia banhada a oleo", { limit: 3 });
    expect(onixHits.length).toBeGreaterThan(0);
    expect(onixHits.some((h) => h.url.includes("onix") || h.url.includes("correia"))).toBe(true);

    const spIpva = retrieveAutomotiveKnowledge("ipva sao paulo isencao", { category: "IPVA", limit: 2 });
    expect(spIpva[0]?.url).toBe("/ipva/sp");

    const ragPrompt = buildGroundedRagContext("renajud bloqueio judicial", 2);
    expect(ragPrompt).toContain("RENAJUD");
  });

  it("schedules affiliate payouts with +2d happiness buffer and calculates split + order bump", () => {
    const saleDate = new Date("2026-12-18T12:00:00.000Z");
    const pixSched = calculateCommissionPayoutSchedule({
      saleDate,
      paymentMethod: "pix",
      config: { pixRealHoldDays: 5, cardRealHoldDays: 15, displayBufferDays: 2 },
    });
    expect(pixSched.realHoldDays).toBe(5);
    expect(pixSched.displayTotalDays).toBe(7);
    const diffDays =
      (new Date(pixSched.displayedPayoutAt).getTime() - new Date(pixSched.realReleaseAt).getTime()) /
      (24 * 60 * 60 * 1000);
    expect(diffDays).toBe(2);

    const defaultSched = calculateCommissionPayoutSchedule({
      saleDate,
      paymentMethod: "pix",
    });
    expect(defaultSched.realHoldDays).toBe(10);
    expect(defaultSched.displayTotalDays).toBe(12);

    const split = computeAffiliateSplit({
      basePriceBrl: 54.9,
      buyerDiscountPct: 10,
      commissionPct: 20,
      orderBumpBrl: 34.9,
    });
    expect(split.discountBrl).toBeCloseTo(8.98, 2);
    expect(split.finalPriceBrl).toBeCloseTo(80.82, 2);
    expect(split.commissionBrl).toBeCloseTo(16.16, 2);
    expect(split.applicationFeePercent).toBe(80);
    expect(normalizeAffiliateCode("  mecânico-10! ")).toBe("MECANICO10");
  });

  it("expands programmatic model-year SEO pages across the Brazilian catalog", () => {
    expect(expandModelYears("2019–2026")).toEqual([2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
    const allYearParams = getAllProgrammaticModelYearParams();
    expect(allYearParams.length).toBeGreaterThanOrEqual(250);
  });
});

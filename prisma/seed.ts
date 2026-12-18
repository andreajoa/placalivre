import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { BRAZIL_MODEL_CATALOG } from "../src/data/brazil-models";
import { DEFAULT_PLANS } from "../src/data/plans-pricing";
import { DEFAULT_CACHE_TTL } from "../src/lib/cache-engine";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (process.env.ADMIN_EMAILS || "admin@placalivre.nexaclouds.online")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const adminPass = process.env.ADMIN_DEFAULT_PASSWORD || "PlacaLivre@2026";
  const hash = await bcrypt.hash(adminPass, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { role: "ADMIN" },
    create: {
      name: "Administrador PlacaLivre",
      email: adminEmail,
      passwordHash: hash,
      role: "ADMIN",
      planTier: "SUB_LOJISTA_PRO",
      subscriptionStatus: "ACTIVE",
      essentialCredits: 99,
      completeCredits: 99,
      extraDiscountPct: 35,
      referralCode: "PLACALIVRE",
    },
  });

  for (const m of BRAZIL_MODEL_CATALOG) {
    await prisma.modelCatalog.upsert({
      where: { slug: m.slug },
      update: {
        brand: m.brand,
        model: m.model,
        category: m.category,
        yearsRange: m.yearsRange,
        fipeCode: m.fipeCode,
        avgFipeBrl: m.avgFipeBrl,
        specsJson: m.specs as unknown as object,
        inmetroJson: m.inmetro as unknown as object,
        chronicIssuesJson: m.chronicIssues as unknown as object,
        partsBasketJson: m.partsBasket as unknown as object,
        recallsJson: m.recalls as unknown as object,
        locatorGuide: m.locatorGuide,
        insuranceScore: m.insuranceScore,
        liquidityScore: m.liquidityScore,
        depreciation12mPct: m.depreciation12mPct,
        summaryVerdict: m.summaryVerdict,
      },
      create: {
        slug: m.slug,
        brand: m.brand,
        model: m.model,
        category: m.category,
        yearsRange: m.yearsRange,
        fipeCode: m.fipeCode,
        avgFipeBrl: m.avgFipeBrl,
        specsJson: m.specs as unknown as object,
        inmetroJson: m.inmetro as unknown as object,
        chronicIssuesJson: m.chronicIssues as unknown as object,
        partsBasketJson: m.partsBasket as unknown as object,
        recallsJson: m.recalls as unknown as object,
        locatorGuide: m.locatorGuide,
        insuranceScore: m.insuranceScore,
        liquidityScore: m.liquidityScore,
        depreciation12mPct: m.depreciation12mPct,
        summaryVerdict: m.summaryVerdict,
        source: "SEED_DAY1",
      },
    });

    const existingReviews = await prisma.ownerReview.count({ where: { modelSlug: m.slug } });
    if (existingReviews === 0) {
      for (const r of m.sampleReviews) {
        await prisma.ownerReview.create({
          data: {
            modelSlug: m.slug,
            brand: m.brand,
            model: m.model,
            year: r.year,
            rating: r.rating,
            kmDriven: r.kmDriven,
            pros: r.pros,
            cons: r.cons,
            chronicReported: r.chronicReported || null,
            maintenanceCostMonthly: r.maintenanceCostMonthly,
            authorName: r.authorName,
            approved: true,
          },
        });
      }
    }
  }

  const bureaus = [
    {
      code: "API_PLACAS",
      name: "API Placas / Simples API (Cadastro Básico)",
      enabled: true,
      priority: 1,
      estimatedBalanceBrl: 150,
      lowBalanceThresholdBrl: 30,
      dailyLimitBrl: 200,
      unitCostsJson: { BASIC: 0.08 },
    },
    {
      code: "DIRECT_DATA",
      name: "Direct Data (Modular: BIN, Roubo, Gravame, Renajud, Leilão)",
      enabled: true,
      priority: 1,
      estimatedBalanceBrl: 500,
      lowBalanceThresholdBrl: 120,
      dailyLimitBrl: 800,
      unitCostsJson: { BIN: 1.1, THEFT: 1.45, GRAVAME: 1.8, RENAJUD: 1.9, OWNERS: 4.1, AUCTION: 12.0, SINISTRO: 10.5, DEBTS: 3.5 },
    },
    {
      code: "ANYCAR",
      name: "AnyCar API (Pacote Completo Consolidado)",
      enabled: true,
      priority: 2,
      estimatedBalanceBrl: 400,
      lowBalanceThresholdBrl: 100,
      dailyLimitBrl: 1000,
      unitCostsJson: { COMPLETE_BUNDLE: 39.99 },
    },
    {
      code: "CHECKTUDO",
      name: "Checktudo Corporativo (Alto Volume B2B)",
      enabled: false,
      priority: 3,
      estimatedBalanceBrl: 0,
      lowBalanceThresholdBrl: 200,
      dailyLimitBrl: 2000,
      unitCostsJson: { COMPLETE_BUNDLE: 16.5 },
    },
  ];

  for (const b of bureaus) {
    await prisma.bureauAccount.upsert({
      where: { code: b.code },
      update: {},
      create: b,
    });
  }

  await prisma.systemConfig.upsert({
    where: { key: "main" },
    update: {},
    create: {
      key: "main",
      valueJson: {
        siteName: process.env.NEXT_PUBLIC_SITE_NAME || "PlacaLivre",
        cacheTtl: DEFAULT_CACHE_TTL,
        circuitBreakerEnabled: true,
        allowDemoBureauFallback: true,
        plans: DEFAULT_PLANS,
      } as unknown as object,
    },
  });

  await prisma.openDataSyncLog.create({
    data: {
      dataset: "SEED_DAY1",
      recordsImported: BRAZIL_MODEL_CATALOG.length,
      status: "OK",
      message: `Seed inicial concluído com ${BRAZIL_MODEL_CATALOG.length} veículos campeões de busca no Brasil.`,
    },
  });

  console.log(`Seed PlacaLivre concluído: ${BRAZIL_MODEL_CATALOG.length} modelos + admin ${adminEmail}`);
}

main()
  .catch((err) => {
    console.error("Erro no seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

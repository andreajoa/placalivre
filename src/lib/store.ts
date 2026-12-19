import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { BUREAU_UNIT_COSTS, DEFAULT_PLANS, type ProductPlanSpec } from "@/data/plans-pricing";
import { DEFAULT_CACHE_TTL, type CachedVehicleRecord, type CacheTtlConfig } from "./cache-engine";
import {
  DEFAULT_AFFILIATE_CONFIG,
  DEFAULT_PARTNER_LINKS,
  normalizeAffiliateCode,
  type AffiliateProgramConfig,
  type PartnerAffiliateLinks,
} from "./affiliates";
import type { FullVehicleReportPayload } from "./providers/types";

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  planTier: string;
  subscriptionStatus: string;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  subscriptionEndsAt?: string | null;
  essentialCredits: number;
  completeCredits: number;
  extraDiscountPct: number;
  whiteLabelBrand?: string | null;
  referralCode: string;
  createdAt: string;
}

export interface StoredMonitoredVehicle {
  id: string;
  userId: string;
  plate: string;
  nickname?: string | null;
  brand?: string | null;
  model?: string | null;
  yearModel?: number | null;
  uf: string;
  lastFipeBrl?: number | null;
  alertPriceDrop: boolean;
  alertRecall: boolean;
  createdAt: string;
}

export interface StoredVisitorSession {
  visitorId: string;
  userId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  planStatus: string;
  totalPaidBrl: number;
  lastProduct?: string | null;
  city: string;
  region: string;
  country: string;
  referrer: string;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  landingPath: string;
  deviceType: string;
  browser: string;
  pageViews: number;
  clicksCount: number;
  lastPath: string;
  lastSeenAt: string;
  firstSeenAt: string;
}

export interface StoredAnalyticsEvent {
  id: string;
  visitorId: string;
  userId?: string | null;
  eventType: string;
  label: string;
  target?: string | null;
  path: string;
  plate?: string | null;
  city: string;
  region: string;
  country: string;
  referrer: string;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  planStatus: string;
  amountBrl?: number | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface StoredTimelineEvent {
  id: string;
  plate: string;
  eventType: string;
  eventDate: string;
  km?: number | null;
  priceBrl?: number | null;
  city?: string | null;
  uf?: string | null;
  source: string;
  summary: string;
  verified: boolean;
  createdAt: string;
}

export interface StoredReport {
  id: string;
  shareToken: string;
  plate: string;
  userId?: string | null;
  tier: string;
  score: number;
  signal: string;
  payload: FullVehicleReportPayload;
  cachedLayersUsed: string[];
  apiCostBrl: number;
  cacheSavedBrl: number;
  pricePaidBrl: number;
  isDemoBureau: boolean;
  createdAt: string;
}

export interface StoredOrder {
  id: string;
  userId?: string | null;
  visitorId?: string | null;
  customerEmail?: string | null;
  productCode: string;
  productName: string;
  billingType: string;
  plate?: string | null;
  amountBrl: number;
  estimatedCostBrl: number;
  stripeFeeBrl: number;
  netProfitBrl: number;
  status: string;
  stripeSessionId?: string | null;
  stripePaymentIntentId?: string | null;
  stripeSubscriptionId?: string | null;
  stripeEventId?: string | null;
  paymentMethod?: string | null;
  city?: string | null;
  utmSource?: string | null;
  affiliateCode?: string | null;
  affiliateCommissionBrl?: number | null;
  couponCode?: string | null;
  orderBump?: boolean;
  reportId?: string | null;
  createdAt: string;
}

export interface StoredBureauAccount {
  code: string;
  name: string;
  enabled: boolean;
  priority: number;
  estimatedBalanceBrl: number;
  lowBalanceThresholdBrl: number;
  dailySpendBrl: number;
  dailyLimitBrl: number;
  unitCosts: Record<string, number>;
  totalCalls: number;
  totalSpentBrl: number;
  lastAlertAt?: string | null;
  lastError?: string | null;
}

export interface StoredBureauCallLog {
  id: string;
  plate: string;
  module: string;
  provider: string;
  cacheHit: boolean;
  costBrl: number;
  savedBrl: number;
  latencyMs: number;
  success: boolean;
  errorMessage?: string | null;
  createdAt: string;
}

/** Avaliações de exemplo que vinham do catálogo (texto escrito à mão): nunca exibir como reais. */
const CATALOG_SAMPLE_KEYS = new Set(
  BRAZIL_MODEL_CATALOG.flatMap((m) => m.sampleReviews.map((r) => `${m.slug}|${r.pros}`))
);
function isCatalogSampleReview(r: { modelSlug: string; authorName: string; pros: string }): boolean {
  return CATALOG_SAMPLE_KEYS.has(`${r.modelSlug}|${r.pros}`);
}

export interface StoredOwnerReview {
  id: string;
  modelSlug: string;
  brand: string;
  model: string;
  year: number;
  rating: number;
  kmDriven: number;
  pros: string;
  cons: string;
  chronicReported?: string | null;
  maintenanceCostMonthly?: number | null;
  authorName: string;
  userId?: string | null;
  approved: boolean;
  createdAt: string;
}

export interface StoredAffiliate {
  id: string;
  code: string;
  name: string;
  email: string;
  whatsapp?: string | null;
  pixHolderName: string;
  bankName: string;
  pixKey: string;
  pixKeyType: "CPF" | "CNPJ" | "EMAIL" | "PHONE" | "RANDOM";
  commissionPct: number;
  buyerDiscountPct: number;
  payoutMode: "PIX_SCHEDULED" | "STRIPE_CONNECT";
  stripeConnectAccountId?: string | null;
  stripeConnectOnboarded: boolean;
  clicksCount: number;
  salesCount: number;
  totalRevenueGeneratedBrl: number;
  totalEarnedBrl: number;
  totalPaidOutBrl: number;
  status: "ACTIVE" | "PAUSED";
  createdAt: string;
}

export interface StoredAffiliateCommission {
  id: string;
  affiliateId: string;
  affiliateCode: string;
  orderId: string;
  productName: string;
  saleAmountBrl: number;
  commissionPct: number;
  commissionBrl: number;
  paymentMethod: "pix" | "card";
  payoutMode: "PIX_SCHEDULED" | "STRIPE_CONNECT";
  stripeTransferId?: string | null;
  realReleaseAt: string;
  displayedPayoutAt: string;
  status: "PENDING_CLEARANCE" | "READY_TO_PAY" | "PAID_EARLY" | "PAID" | "REFUNDED";
  paidAt?: string | null;
  createdAt: string;
}

export interface StoredCartLead {
  id: string;
  visitorId?: string | null;
  plate: string;
  vehicleLabel: string;
  email?: string | null;
  whatsapp?: string | null;
  city: string;
  utmSource?: string | null;
  affiliateCode?: string | null;
  stage: "VIEWED_FREE_XRAY" | "STARTED_CHECKOUT" | "CONVERTED";
  couponOffered: string;
  recovered: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredPartnerClick {
  id: string;
  partnerKey: "insurance" | "debts" | "financing" | "inspection";
  plate?: string | null;
  model?: string | null;
  city: string;
  visitorId?: string | null;
  createdAt: string;
}

export interface StoredVerifiedSeal {
  code: string;
  plate: string;
  plateMercosul: string;
  reportId: string;
  dealerName: string;
  dealerWhatsapp?: string | null;
  dealerCity?: string | null;
  vehicleLabel: string;
  signal: string;
  score: number;
  fipeValueBrl: number;
  scansCount: number;
  createdAt: string;
  expiresAt: string;
}

export interface StoredSystemSettings {
  siteName: string;
  cacheTtl: CacheTtlConfig;
  circuitBreakerEnabled: boolean;
  allowDemoBureauFallback: boolean;
  plans: ProductPlanSpec[];
  affiliateConfig?: AffiliateProgramConfig;
  partnerLinks?: PartnerAffiliateLinks;
}

interface LocalDbShape {
  historicCosts?: Pick<StoredReport,"isDemoBureau"|"tier"|"createdAt"|"apiCostBrl"|"userId">[];
  users: StoredUser[];
  monitored: StoredMonitoredVehicle[];
  sessions: StoredVisitorSession[];
  events: StoredAnalyticsEvent[];
  vehicleCache: Record<string, CachedVehicleRecord>;
  timeline: StoredTimelineEvent[];
  reports: StoredReport[];
  orders: StoredOrder[];
  bureaus: StoredBureauAccount[];
  bureauLogs: StoredBureauCallLog[];
  reviews: StoredOwnerReview[];
  affiliates: StoredAffiliate[];
  affiliateCommissions: StoredAffiliateCommission[];
  cartLeads: StoredCartLead[];
  partnerClicks: StoredPartnerClick[];
  verifiedSeals: StoredVerifiedSeal[];
  syncLogs: Array<{ id: string; dataset: string; recordsImported: number; status: string; message: string; createdAt: string }>;
  settings: StoredSystemSettings;
}

const LOCAL_DB_PATH = path.join(process.cwd(), ".placalivre-local-db.json");

function makeDefaultBureaus(): StoredBureauAccount[] {
  return [
    {
      code: "API_PLACAS",
      name: "API Placas / Simples API (Cadastro Básico)",
      enabled: true,
      priority: 1,
      estimatedBalanceBrl: 150,
      lowBalanceThresholdBrl: 30,
      dailySpendBrl: 0,
      dailyLimitBrl: 200,
      unitCosts: { BASIC: 0.08 },
      totalCalls: 0,
      totalSpentBrl: 0,
    },
    {
      code: "DIRECT_DATA",
      name: "Direct Data (Modular: BIN, Roubo, Gravame, Renajud, Leilão)",
      enabled: true,
      priority: 1,
      estimatedBalanceBrl: 500,
      lowBalanceThresholdBrl: 120,
      dailySpendBrl: 0,
      dailyLimitBrl: 800,
      unitCosts: {
        BIN: 1.1,
        THEFT: 1.45,
        GRAVAME: 1.8,
        RENAJUD: 1.9,
        OWNERS: 4.1,
        AUCTION: 12.0,
        SINISTRO: 10.5,
        DEBTS: 3.5,
      },
      totalCalls: 0,
      totalSpentBrl: 0,
    },
    {
      code: "ANYCAR",
      name: "AnyCar API (Pacote Completo Consolidado)",
      enabled: true,
      priority: 2,
      estimatedBalanceBrl: 400,
      lowBalanceThresholdBrl: 100,
      dailySpendBrl: 0,
      dailyLimitBrl: 1000,
      unitCosts: { COMPLETE_BUNDLE: 39.99 },
      totalCalls: 0,
      totalSpentBrl: 0,
    },
    {
      code: "CHECKTUDO",
      name: "Checktudo Corporativo (Alto Volume B2B)",
      enabled: false,
      priority: 3,
      estimatedBalanceBrl: 0,
      lowBalanceThresholdBrl: 200,
      dailySpendBrl: 0,
      dailyLimitBrl: 2000,
      unitCosts: { COMPLETE_BUNDLE: 16.5 },
      totalCalls: 0,
      totalSpentBrl: 0,
    },
  ];
}

function createInitialLocalDb(): LocalDbShape {
  const now = new Date().toISOString();
  const adminEmail = (process.env.ADMIN_EMAILS || "admin@placalivre.nexaclouds.online")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const defaultPass = process.env.ADMIN_DEFAULT_PASSWORD || crypto.randomBytes(32).toString("hex");
  const adminHash = bcrypt.hashSync(defaultPass, 8);

  // Avaliações de donos: só as reais, enviadas por usuários (nada semeado do catálogo).
  const reviews: StoredOwnerReview[] = [];

  // Pre-seed 3 showcase plates in cache so first-time visitors see the 3-tier cache & traffic lights in action
  const showcaseCache: Record<string, CachedVehicleRecord> = {
    BRA2E19: {
      plate: "BRA2E19",
      plateMercosul: "BRA2E19",
      vin: "9BRB33BE1N2048192",
      brand: "Toyota",
      model: "Corolla",
      version: "XEi 2.0 16V Dynamic Force Flex Aut.",
      yearFab: 2022,
      yearModel: 2022,
      color: "Prata",
      fuel: "Flex",
      category: "Sedan",
      city: "São Paulo",
      uf: "SP",
      fipeCode: "002111-3",
      fipeValueBrl: 132500,
      basicData: {
        plate: "BRA2E19",
        plateMercosul: "BRA2E19",
        brand: "Toyota",
        model: "Corolla",
        version: "XEi 2.0 16V Dynamic Force Flex Aut.",
        yearFab: 2022,
        yearModel: 2022,
        color: "Prata",
        fuel: "Flex",
        category: "Sedan",
        city: "São Paulo",
        uf: "SP",
        vin: "9BRB33BE1N2048192",
        engineNumber: "M20A-FKB-849201",
        fipeCode: "002111-3",
        fipeValueBrl: 132500,
        fipeHistory: [
          { month: "Jul/25", valueBrl: 137800 },
          { month: "Set/25", valueBrl: 136100 },
          { month: "Nov/25", valueBrl: 135200 },
          { month: "Jan/26", valueBrl: 134500 },
          { month: "Mar/26", valueBrl: 133600 },
          { month: "Atual", valueBrl: 132500 },
        ],
        originCountry: "Brasil",
        source: "CACHE_PERMANENTE",
      },
      basicFetchedAt: now,
      permanentFlags: {
        auctionDetected: false,
        sinistroDetected: false,
        ptDetected: false,
        stolenEverDetected: false,
        photosUrls: [],
      },
      mediumData: {
        gravame: {
          status: "BAIXADO",
          institution: "Banco Toyota do Brasil (Quitado)",
          contractDate: "2022-03-14",
          plainNote: "Financiamento antigo já foi 100% quitado (Falso Alarme comum em outros sites — carro totalmente livre!).",
        },
        auction: {
          hasAuction: false,
          riskScore: 0,
          plainNote: "Nenhuma passagem por leilão encontrada em seguradoras, bancos ou frotas.",
        },
        sinistro: {
          hasSinistro: false,
          plainNote: "Sem registros de batida, perda total ou acionamento grave em seguradoras.",
        },
        owners: {
          totalOwners: 1,
          hasCompanyOwner: false,
          statesHistory: ["SP"],
          plainNote: "Único dono pessoa física desde zero km no mesmo estado (SP).",
        },
        kmHistory: [
          { date: "2023-03-10", km: 14200, source: "Revisão 10k Concessionária" },
          { date: "2024-03-18", km: 29800, source: "Revisão 30k Concessionária" },
          { date: "2025-04-02", km: 46100, source: "Vistoria Preventiva" },
          { date: "2026-06-11", km: 58400, source: "Anúncio Monitorado" },
        ],
        kmTamperingAlert: false,
        recallsBureau: [],
        source: "SEED_CACHE_DEMO",
        fetchedAt: now,
      },
      mediumFetchedAt: now,
      mediumSource: "SEED_CACHE_DEMO",
      shortData: {
        theft: { activeAlert: false, historicalAlert: false, plainNote: "Sem alerta ativo ou histórico de roubo/furto." },
        renajud: { hasBlock: false, blocksCount: 0, plainNote: "Zero bloqueios judiciais no Renajud." },
        adminRestrictions: { hasRestriction: false, items: [], plainNote: "Nenhuma restrição administrativa no Detran." },
        debts: {
          totalDebtsBrl: 0,
          ipvaPendingBrl: 0,
          finesBrl: 0,
          finesCount: 0,
          licensingOk: true,
          items: [],
          plainNote: "IPVA, licenciamento e multas 100% em dia.",
        },
        source: "SEED_CACHE_DEMO",
        fetchedAt: now,
      },
      shortFetchedAt: now,
      shortSource: "SEED_CACHE_DEMO",
      hitCount: 3,
      totalSavedBrl: 84.0,
    },
    LEI4F88: {
      plate: "LEI4F88",
      plateMercosul: "LEI4F88",
      vin: "98861113XKK214908",
      brand: "Jeep",
      model: "Renegade",
      version: "Longitude 1.8 16V Flex Aut.",
      yearFab: 2019,
      yearModel: 2019,
      color: "Branco",
      fuel: "Flex",
      category: "SUV",
      city: "Curitiba",
      uf: "PR",
      fipeCode: "017034-8",
      fipeValueBrl: 82900,
      basicData: {
        plate: "LEI4F88",
        plateMercosul: "LEI4F88",
        brand: "Jeep",
        model: "Renegade",
        version: "Longitude 1.8 16V Flex Aut.",
        yearFab: 2019,
        yearModel: 2019,
        color: "Branco",
        fuel: "Flex",
        category: "SUV",
        city: "Curitiba",
        uf: "PR",
        vin: "98861113XKK214908",
        engineNumber: "E-TORQ-512098",
        fipeCode: "017034-8",
        fipeValueBrl: 82900,
        fipeHistory: [
          { month: "Jul/25", valueBrl: 88400 },
          { month: "Set/25", valueBrl: 86900 },
          { month: "Nov/25", valueBrl: 85500 },
          { month: "Jan/26", valueBrl: 84400 },
          { month: "Mar/26", valueBrl: 83600 },
          { month: "Atual", valueBrl: 82900 },
        ],
        originCountry: "Brasil",
        source: "CACHE_PERMANENTE",
      },
      basicFetchedAt: now,
      permanentFlags: {
        auctionDetected: true,
        sinistroDetected: false,
        ptDetected: false,
        stolenEverDetected: false,
        photosUrls: [],
        lockedAt: now,
      },
      mediumData: {
        gravame: {
          status: "ATIVO",
          institution: "Banco BV Financeira S.A.",
          contractDate: "2024-02-10",
          plainNote: "Ainda existe financiamento ativo no Banco BV — só pague mediante boleto de quitação direta ao banco.",
        },
        auction: {
          hasAuction: true,
          riskScore: 48,
          category: "FINANCEIRO",
          auctioneer: "Sodré Santoro Leilões (Lote Financeiro)",
          lotNumber: "Lote 184",
          date: "2023-09-12",
          condition: "Retomado de financiamento (não foi batida)",
          plainNote: "Passou por leilão de banco (busca e apreensão). Não indica batida, mas desvaloriza ~15% na revenda.",
        },
        sinistro: {
          hasSinistro: false,
          plainNote: "Sem registro de sinistro de seguradora.",
        },
        owners: {
          totalOwners: 3,
          hasCompanyOwner: false,
          statesHistory: ["SP", "PR"],
          plainNote: "3 proprietários em 2 estados (SP → PR).",
        },
        kmHistory: [
          { date: "2021-06-15", km: 31200, source: "Revisão" },
          { date: "2023-09-12", km: 68400, source: "Pátio Leilão Financeiro" },
          { date: "2026-04-01", km: 94100, source: "Anúncio Atual" },
        ],
        kmTamperingAlert: false,
        recallsBureau: [
          { code: "REC-2020-FCA", component: "Relé de ignição / alternador", status: "PENDENTE", date: "2020-08-01" },
        ],
        source: "SEED_CACHE_DEMO",
        fetchedAt: now,
      },
      mediumFetchedAt: now,
      mediumSource: "SEED_CACHE_DEMO",
      shortData: {
        theft: { activeAlert: false, historicalAlert: false, plainNote: "Sem alerta de roubo ou furto." },
        renajud: { hasBlock: false, blocksCount: 0, plainNote: "Sem bloqueios judiciais ativos." },
        adminRestrictions: { hasRestriction: false, items: [], plainNote: "Sem restrição administrativa." },
        debts: {
          totalDebtsBrl: 892.4,
          ipvaPendingBrl: 0,
          finesBrl: 892.4,
          finesCount: 3,
          licensingOk: true,
          items: [
            { type: "Multa", description: "Excesso de velocidade até 20% (DER-PR)", amountBrl: 130.16, date: "2026-01-19" },
            { type: "Multa", description: "Avanço de sinal vermelho (Curitiba)", amountBrl: 293.47, date: "2026-03-04" },
            { type: "Multa", description: "Uso de celular ao volante", amountBrl: 468.77, date: "2026-05-11" },
          ],
          plainNote: "Há R$ 892,40 em multas abertas — exija quitação ou desconto integral no preço.",
        },
        source: "SEED_CACHE_DEMO",
        fetchedAt: now,
      },
      shortFetchedAt: now,
      shortSource: "SEED_CACHE_DEMO",
      hitCount: 5,
      totalSavedBrl: 140.0,
    },
    SIN9X01: {
      plate: "SIN9X01",
      plateMercosul: "SIN9X01",
      vin: "9BGKS48J0LG192834",
      brand: "Chevrolet",
      model: "Onix",
      version: "Premier 1.0 Turbo Flex Aut.",
      yearFab: 2020,
      yearModel: 2020,
      color: "Preto",
      fuel: "Flex",
      category: "Hatch",
      city: "Rio de Janeiro",
      uf: "RJ",
      fipeCode: "004519-5",
      fipeValueBrl: 72900,
      basicData: {
        plate: "SIN9X01",
        plateMercosul: "SIN9X01",
        brand: "Chevrolet",
        model: "Onix",
        version: "Premier 1.0 Turbo Flex Aut.",
        yearFab: 2020,
        yearModel: 2020,
        color: "Preto",
        fuel: "Flex",
        category: "Hatch",
        city: "Rio de Janeiro",
        uf: "RJ",
        vin: "9BGKS48J0LG192834",
        engineNumber: "LIH-991042",
        fipeCode: "004519-5",
        fipeValueBrl: 72900,
        fipeHistory: [
          { month: "Jul/25", valueBrl: 77800 },
          { month: "Set/25", valueBrl: 76400 },
          { month: "Nov/25", valueBrl: 75200 },
          { month: "Jan/26", valueBrl: 74100 },
          { month: "Mar/26", valueBrl: 73500 },
          { month: "Atual", valueBrl: 72900 },
        ],
        originCountry: "Brasil",
        source: "CACHE_PERMANENTE",
      },
      basicFetchedAt: now,
      permanentFlags: {
        auctionDetected: true,
        sinistroDetected: true,
        ptDetected: false,
        stolenEverDetected: false,
        photosUrls: [],
        lockedAt: now,
      },
      mediumData: {
        gravame: { status: "LIVRE", plainNote: "Sem financiamento ativo." },
        auction: {
          hasAuction: true,
          riskScore: 86,
          category: "SEGURADORA",
          auctioneer: "Copart Brasil (Comitente Seguradora)",
          lotNumber: "Lote 74210",
          date: "2023-11-20",
          condition: "Média Monta — colisão frontal recuperada",
          plainNote: "Passou por leilão de seguradora com colisão de Média Monta — desvalorização de 28% a 35% e risco de recusa em seguro.",
        },
        sinistro: {
          hasSinistro: true,
          severity: "MEDIA_MONTA",
          date: "2023-08-04",
          description: "Sinistro indenizado por seguradora — dano estrutural frontal (CSV emitido).",
          plainNote: "Consta sinistro de Média Monta no histórico oficial.",
        },
        owners: {
          totalOwners: 4,
          hasCompanyOwner: true,
          statesHistory: ["SP", "RJ"],
          plainNote: "4 donos em 6 anos, incluindo passagem por PJ/revenda.",
        },
        kmHistory: [
          { date: "2022-05-10", km: 64000, source: "Revisão" },
          { date: "2023-11-20", km: 112500, source: "Vistoria Leilão Copart" },
          { date: "2026-08-14", km: 59000, source: "Anúncio Atual (ALERTA KM VOLTADA!)" },
        ],
        kmTamperingAlert: true,
        recallsBureau: [],
        source: "SEED_CACHE_DEMO",
        fetchedAt: now,
      },
      mediumFetchedAt: now,
      mediumSource: "SEED_CACHE_DEMO",
      shortData: {
        theft: { activeAlert: false, historicalAlert: false, plainNote: "Sem alerta de roubo/furto." },
        renajud: {
          hasBlock: true,
          blocksCount: 1,
          blockType: "Restrição de Transferência (RENAJUD)",
          court: "TJ-RJ · 4ª Vara Cível",
          plainNote: "BLOQUEIO JUDICIAL ATIVO — impossível transferir para o seu nome até ordem judicial de baixa.",
        },
        adminRestrictions: {
          hasRestriction: true,
          items: ["Comunicação de venda pendente"],
          plainNote: "Possui comunicação de venda em aberto.",
        },
        debts: {
          totalDebtsBrl: 3240.5,
          ipvaPendingBrl: 2410.0,
          finesBrl: 830.5,
          finesCount: 4,
          licensingOk: false,
          items: [
            { type: "IPVA", description: "IPVA 2026 em atraso (SEFAZ-RJ)", amountBrl: 2410.0, date: "2026-02-20" },
            { type: "Multas", description: "4 infrações RENAINF em aberto", amountBrl: 830.5, date: "2026-06-10" },
          ],
          plainNote: "Licenciamento atrasado e R$ 3.240,50 em débitos acumulados.",
        },
        source: "SEED_CACHE_DEMO",
        fetchedAt: now,
      },
      shortFetchedAt: now,
      shortSource: "SEED_CACHE_DEMO",
      hitCount: 7,
      totalSavedBrl: 196.0,
    },
  };

  return {
    users: [
      {
        id: "usr_admin_placalivre",
        name: "Administrador PlacaLivre",
        email: adminEmail,
        passwordHash: adminHash,
        role: "ADMIN",
        planTier: "SUB_LOJISTA_PRO",
        subscriptionStatus: "ACTIVE",
        essentialCredits: 99,
        completeCredits: 99,
        extraDiscountPct: 35,
        referralCode: "PLACALIVRE",
        createdAt: now,
      },
    ],
    monitored: [],
    sessions: [],
    events: [],
    vehicleCache: showcaseCache,
    timeline: [
      {
        id: "tl_1",
        plate: "BRA2E19",
        eventType: "KM_RECORD",
        eventDate: "2025-04-02",
        km: 46100,
        city: "São Paulo",
        uf: "SP",
        source: "Vistoria Preventiva",
        summary: "Vistoria de rotina aprovada com 46.100 km.",
        verified: true,
        createdAt: now,
      },
      {
        id: "tl_2",
        plate: "LEI4F88",
        eventType: "AUCTION",
        eventDate: "2023-09-12",
        km: 68400,
        priceBrl: 64500,
        city: "Guarulhos",
        uf: "SP",
        source: "Sodré Santoro (Leilão Financeiro)",
        summary: "Veículo retomado de financiamento arrematado em lote financeiro.",
        verified: true,
        createdAt: now,
      },
      {
        id: "tl_3",
        plate: "SIN9X01",
        eventType: "SINISTRO",
        eventDate: "2023-11-20",
        km: 112500,
        priceBrl: 38900,
        city: "Rio de Janeiro",
        uf: "RJ",
        source: "Copart / Base de Seguradoras",
        summary: "Registro de leilão de seguradora (Média Monta) com 112.500 km.",
        verified: true,
        createdAt: now,
      },
    ],
    reports: [],
    orders: [],
    bureaus: makeDefaultBureaus(),
    bureauLogs: [],
    reviews,
    affiliates: [],
    affiliateCommissions: [],
    cartLeads: [],
    partnerClicks: [],
    verifiedSeals: [
      {
        code: "PLV-BRA2E19",
        plate: "BRA2E19",
        plateMercosul: "BRA2E19",
        reportId: "demo-bra2e19",
        dealerName: "Exemplo Loja Verificada PlacaLivre",
        dealerWhatsapp: "",
        dealerCity: "São Paulo · SP",
        vehicleLabel: "Toyota Corolla XEi 2.0 2022",
        signal: "VERDE",
        score: 94,
        fipeValueBrl: 132500,
        scansCount: 1,
        createdAt: now,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ],
    syncLogs: [
      {
        id: "sync_init_1",
        dataset: "CATALOG_DAY1",
        recordsImported: BRAZIL_MODEL_CATALOG.length,
        status: "OK",
        message: `Base robusta inicial carregada com ${BRAZIL_MODEL_CATALOG.length} modelos campeões de busca no Brasil + 27 UFs IPVA + 25 termos técnicos traduzidos.`,
        createdAt: now,
      },
    ],
    settings: {
      siteName: process.env.NEXT_PUBLIC_SITE_NAME || "PlacaLivre",
      cacheTtl: DEFAULT_CACHE_TTL,
      circuitBreakerEnabled: true,
      allowDemoBureauFallback: true,
      plans: DEFAULT_PLANS,
      affiliateConfig: DEFAULT_AFFILIATE_CONFIG,
      partnerLinks: DEFAULT_PARTNER_LINKS,
    },
  };
}

let cachedLocalDb: LocalDbShape | null = null;
let kvSyncTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleCloudKvSync(): void {
  const syncUrl = process.env.STATE_SYNC_URL?.trim();
  const secret = process.env.INTERNAL_STATE_SECRET?.trim();
  if (!syncUrl || !secret || !cachedLocalDb) return;
  if (kvSyncTimer) clearTimeout(kvSyncTimer);
  kvSyncTimer = setTimeout(() => {
    if (!cachedLocalDb) return;
    const payload = JSON.stringify(cachedLocalDb);
    fetch(syncUrl, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        "x-internal-secret": secret,
      },
      body: payload,
    }).catch(() => {});
  }, 400);
}

function readLocalDb(): LocalDbShape {
  if (cachedLocalDb) return cachedLocalDb;
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
      const parsed = JSON.parse(raw) as LocalDbShape;
      // Garante que novos planos/combos adicionados em updates apareçam no estado restaurado
      const existingCodes = new Set((parsed.settings?.plans || []).map((p) => p.code));
      for (const plan of parsed.settings?.plans || []) {
        if (Array.isArray(plan.features)) plan.features = plan.features.map(feature =>
          feature.replace(/ IA\b/g, "").replace(/Semáforo humano/gi, "Semáforo de risco").replace("Tradução humana","Tradução em linguagem simples"));
      }
      const missingPlans = DEFAULT_PLANS.filter((p) => !existingCodes.has(p.code));
      if (parsed.settings && missingPlans.length > 0) {
        parsed.settings.plans = [...parsed.settings.plans, ...missingPlans];
      }
      if (parsed.settings) {
        parsed.settings.affiliateConfig = {
          ...DEFAULT_AFFILIATE_CONFIG,
          ...(parsed.settings.affiliateConfig || {}),
        };
        parsed.settings.partnerLinks = {
          ...DEFAULT_PARTNER_LINKS,
          ...(parsed.settings.partnerLinks || {}),
        };
      }
      if (!Array.isArray(parsed.affiliates)) parsed.affiliates = [];
      for (const a of parsed.affiliates) {
        if (!a.pixHolderName) a.pixHolderName = a.name;
        if (!a.bankName) a.bankName = "Não informado";
      }
      if (!Array.isArray(parsed.affiliateCommissions)) parsed.affiliateCommissions = [];
      if (!Array.isArray(parsed.cartLeads)) parsed.cartLeads = [];
      if (!Array.isArray(parsed.partnerClicks)) parsed.partnerClicks = [];
      if (!Array.isArray(parsed.verifiedSeals) || parsed.verifiedSeals.length === 0) {
        const nowIso = new Date().toISOString();
        parsed.verifiedSeals = [
          {
            code: "PLV-BRA2E19",
            plate: "BRA2E19",
            plateMercosul: "BRA2E19",
            reportId: "demo-bra2e19",
            dealerName: "Exemplo Loja Verificada PlacaLivre",
            dealerWhatsapp: "",
            dealerCity: "São Paulo · SP",
            vehicleLabel: "Toyota Corolla XEi 2.0 2022",
            signal: "VERDE",
            score: 94,
            fipeValueBrl: 132500,
            scansCount: 1,
            createdAt: nowIso,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          },
        ];
      }
      const owner = parsed.users.find(u => u.id === process.env.PL_OWNER_ID && u.email.toLowerCase() === process.env.PL_OWNER_EMAIL);
      if (owner) {
        owner.role = "ADMIN";
        const seed = parsed.users.find(u => u.id === "usr_admin_placalivre" && u.email === "admin@placalivre.nexaclouds.online");
        if (seed && bcrypt.compareSync("PlacaLivre@2026", seed.passwordHash)) {
          seed.passwordHash = bcrypt.hashSync(crypto.randomBytes(32).toString("hex"), 10);
          seed.role = "USER";
        }
      }
      cachedLocalDb = parsed;
      return cachedLocalDb;
    }
  } catch {
    // Recreate cleanly if corrupt
  }
  cachedLocalDb = createInitialLocalDb();
  persistLocalDb();
  return cachedLocalDb;
}

function persistLocalDb(): void {
  if (!cachedLocalDb) return;
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(cachedLocalDb, null, 2), "utf8");
  } catch {
    // Ignore read-only FS errors in serverless edge environments
  }
  scheduleCloudKvSync();
}

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

export const store = {
  isPostgres(): boolean {
    return Boolean(prisma);
  },

  async getSettings(): Promise<StoredSystemSettings> {
    if (prisma) {
      try {
        const row = await prisma.systemConfig.findUnique({ where: { key: "main" } });
        if (row?.valueJson) {
          return row.valueJson as unknown as StoredSystemSettings;
        }
      } catch {
        // Fallback to defaults if tables not pushed yet
      }
    }
    return readLocalDb().settings;
  },

  async saveSettings(next: Partial<StoredSystemSettings>): Promise<StoredSystemSettings> {
    const current = await this.getSettings();
    const merged: StoredSystemSettings = {
      ...current,
      ...next,
      cacheTtl: {
        ...current.cacheTtl,
        ...(next.cacheTtl || {}),
      },
      affiliateConfig: {
        ...DEFAULT_AFFILIATE_CONFIG,
        ...(current.affiliateConfig || {}),
        ...(next.affiliateConfig || {}),
      },
      partnerLinks: {
        ...DEFAULT_PARTNER_LINKS,
        ...(current.partnerLinks || {}),
        ...(next.partnerLinks || {}),
      },
      plans: next.plans && next.plans.length > 0 ? next.plans : current.plans,
    };

    if (prisma) {
      try {
        await prisma.systemConfig.upsert({
          where: { key: "main" },
          update: { valueJson: merged as unknown as object },
          create: { key: "main", valueJson: merged as unknown as object },
        });
        return merged;
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    db.settings = merged;
    persistLocalDb();
    return merged;
  },

  async getUserById(id: string): Promise<StoredUser | null> {
    if (prisma) {
      try {
        const u = await prisma.user.findUnique({ where: { id } });
        if (u) {
          return {
            ...u,
            subscriptionEndsAt: u.subscriptionEndsAt?.toISOString() ?? null,
            createdAt: u.createdAt.toISOString(),
          };
        }
        return null;
      } catch {
        // Fall through
      }
    }
    return readLocalDb().users.find((u) => u.id === id) || null;
  },

  async getUserByEmail(email: string): Promise<StoredUser | null> {
    const clean = email.trim().toLowerCase();
    if (prisma) {
      try {
        const u = await prisma.user.findUnique({ where: { email: clean } });
        if (u) {
          return {
            ...u,
            subscriptionEndsAt: u.subscriptionEndsAt?.toISOString() ?? null,
            createdAt: u.createdAt.toISOString(),
          };
        }
        return null;
      } catch {
        // Fall through
      }
    }
    return readLocalDb().users.find((u) => u.email.toLowerCase() === clean) || null;
  },

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: string;
    referralCode: string;
  }): Promise<StoredUser> {
    const cleanEmail = input.email.trim().toLowerCase();
    if (prisma) {
      try {
        const created = await prisma.user.create({
          data: {
            name: input.name,
            email: cleanEmail,
            passwordHash: input.passwordHash,
            role: input.role,
            referralCode: input.referralCode,
          },
        });
        return {
          ...created,
          subscriptionEndsAt: created.subscriptionEndsAt?.toISOString() ?? null,
          createdAt: created.createdAt.toISOString(),
        };
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const user: StoredUser = {
      id: newId("usr"),
      name: input.name,
      email: cleanEmail,
      passwordHash: input.passwordHash,
      role: input.role,
      planTier: "FREE",
      subscriptionStatus: "INACTIVE",
      essentialCredits: 0,
      completeCredits: 0,
      extraDiscountPct: 0,
      referralCode: input.referralCode,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    persistLocalDb();
    return user;
  },

  async updateUser(id: string, patch: Partial<StoredUser>): Promise<StoredUser | null> {
    if (prisma) {
      try {
        const updated = await prisma.user.update({
          where: { id },
          data: {
            ...(patch.planTier !== undefined ? { planTier: patch.planTier } : {}),
            ...(patch.subscriptionStatus !== undefined ? { subscriptionStatus: patch.subscriptionStatus } : {}),
            ...(patch.stripeCustomerId !== undefined ? { stripeCustomerId: patch.stripeCustomerId } : {}),
            ...(patch.stripeSubscriptionId !== undefined ? { stripeSubscriptionId: patch.stripeSubscriptionId } : {}),
            ...(patch.subscriptionEndsAt !== undefined
              ? { subscriptionEndsAt: patch.subscriptionEndsAt ? new Date(patch.subscriptionEndsAt) : null }
              : {}),
            ...(patch.essentialCredits !== undefined ? { essentialCredits: patch.essentialCredits } : {}),
            ...(patch.completeCredits !== undefined ? { completeCredits: patch.completeCredits } : {}),
            ...(patch.extraDiscountPct !== undefined ? { extraDiscountPct: patch.extraDiscountPct } : {}),
            ...(patch.whiteLabelBrand !== undefined ? { whiteLabelBrand: patch.whiteLabelBrand } : {}),
          },
        });
        return {
          ...updated,
          subscriptionEndsAt: updated.subscriptionEndsAt?.toISOString() ?? null,
          createdAt: updated.createdAt.toISOString(),
        };
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx < 0) return null;
    db.users[idx] = { ...db.users[idx], ...patch };
    persistLocalDb();
    return db.users[idx];
  },

  async listUsers(): Promise<StoredUser[]> {
    if (prisma) {
      try {
        const rows = await prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
        return rows.map((u) => ({
          ...u,
          subscriptionEndsAt: u.subscriptionEndsAt?.toISOString() ?? null,
          createdAt: u.createdAt.toISOString(),
        }));
      } catch {
        // Fall through
      }
    }
    return readLocalDb().users;
  },

  async getVehicleCache(plate: string): Promise<CachedVehicleRecord | null> {
    const clean = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (prisma) {
      try {
        const row = await prisma.vehicleCache.findUnique({ where: { plate: clean } });
        if (!row) return null;
        return {
          plate: row.plate,
          plateMercosul: row.plateMercosul,
          vin: row.vin,
          brand: row.brand,
          model: row.model,
          version: row.version,
          yearFab: row.yearFab,
          yearModel: row.yearModel,
          color: row.color,
          fuel: row.fuel,
          category: row.category,
          city: row.city,
          uf: row.uf,
          fipeCode: row.fipeCode,
          fipeValueBrl: row.fipeValueBrl,
          basicData: row.basicDataJson as unknown as CachedVehicleRecord["basicData"],
          basicFetchedAt: row.basicFetchedAt?.toISOString() ?? null,
          permanentFlags: row.permanentFlagsJson as unknown as CachedVehicleRecord["permanentFlags"],
          mediumData: row.mediumDataJson as unknown as CachedVehicleRecord["mediumData"],
          mediumFetchedAt: row.mediumFetchedAt?.toISOString() ?? null,
          mediumSource: row.mediumSource,
          shortData: row.shortDataJson as unknown as CachedVehicleRecord["shortData"],
          shortFetchedAt: row.shortFetchedAt?.toISOString() ?? null,
          shortSource: row.shortSource,
          hitCount: row.hitCount,
          totalSavedBrl: row.totalSavedBrl,
        };
      } catch {
        // Fall through
      }
    }
    return readLocalDb().vehicleCache[clean] || null;
  },

  async upsertVehicleCache(record: CachedVehicleRecord): Promise<void> {
    const clean = record.plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (prisma) {
      try {
        await prisma.vehicleCache.upsert({
          where: { plate: clean },
          update: {
            plateMercosul: record.plateMercosul ?? undefined,
            vin: record.vin ?? undefined,
            brand: record.brand ?? undefined,
            model: record.model ?? undefined,
            version: record.version ?? undefined,
            yearFab: record.yearFab ?? undefined,
            yearModel: record.yearModel ?? undefined,
            color: record.color ?? undefined,
            fuel: record.fuel ?? undefined,
            category: record.category ?? undefined,
            city: record.city ?? undefined,
            uf: record.uf ?? undefined,
            fipeCode: record.fipeCode ?? undefined,
            fipeValueBrl: record.fipeValueBrl ?? undefined,
            basicDataJson: (record.basicData ?? undefined) as object | undefined,
            basicFetchedAt: record.basicFetchedAt ? new Date(record.basicFetchedAt) : undefined,
            permanentFlagsJson: (record.permanentFlags ?? undefined) as object | undefined,
            mediumDataJson: (record.mediumData ?? undefined) as object | undefined,
            mediumFetchedAt: record.mediumFetchedAt ? new Date(record.mediumFetchedAt) : undefined,
            mediumSource: record.mediumSource ?? undefined,
            shortDataJson: (record.shortData ?? undefined) as object | undefined,
            shortFetchedAt: record.shortFetchedAt ? new Date(record.shortFetchedAt) : undefined,
            shortSource: record.shortSource ?? undefined,
            hitCount: record.hitCount,
            totalSavedBrl: record.totalSavedBrl,
          },
          create: {
            plate: clean,
            plateMercosul: record.plateMercosul ?? undefined,
            vin: record.vin ?? undefined,
            brand: record.brand ?? undefined,
            model: record.model ?? undefined,
            version: record.version ?? undefined,
            yearFab: record.yearFab ?? undefined,
            yearModel: record.yearModel ?? undefined,
            color: record.color ?? undefined,
            fuel: record.fuel ?? undefined,
            category: record.category ?? undefined,
            city: record.city ?? undefined,
            uf: record.uf ?? undefined,
            fipeCode: record.fipeCode ?? undefined,
            fipeValueBrl: record.fipeValueBrl ?? undefined,
            basicDataJson: (record.basicData ?? undefined) as object | undefined,
            basicFetchedAt: record.basicFetchedAt ? new Date(record.basicFetchedAt) : undefined,
            permanentFlagsJson: (record.permanentFlags ?? undefined) as object | undefined,
            mediumDataJson: (record.mediumData ?? undefined) as object | undefined,
            mediumFetchedAt: record.mediumFetchedAt ? new Date(record.mediumFetchedAt) : undefined,
            mediumSource: record.mediumSource ?? undefined,
            shortDataJson: (record.shortData ?? undefined) as object | undefined,
            shortFetchedAt: record.shortFetchedAt ? new Date(record.shortFetchedAt) : undefined,
            shortSource: record.shortSource ?? undefined,
            hitCount: record.hitCount,
            totalSavedBrl: record.totalSavedBrl,
          },
        });
        return;
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    db.vehicleCache[clean] = { ...record, plate: clean };
    persistLocalDb();
  },

  async listCachedVehicles(): Promise<CachedVehicleRecord[]> {
    if (prisma) {
      try {
        const rows = await prisma.vehicleCache.findMany({ orderBy: { updatedAt: "desc" }, take: 200 });
        return rows.map((row) => ({
          plate: row.plate,
          plateMercosul: row.plateMercosul,
          vin: row.vin,
          brand: row.brand,
          model: row.model,
          version: row.version,
          yearFab: row.yearFab,
          yearModel: row.yearModel,
          color: row.color,
          fuel: row.fuel,
          category: row.category,
          city: row.city,
          uf: row.uf,
          fipeCode: row.fipeCode,
          fipeValueBrl: row.fipeValueBrl,
          basicData: row.basicDataJson as unknown as CachedVehicleRecord["basicData"],
          basicFetchedAt: row.basicFetchedAt?.toISOString() ?? null,
          permanentFlags: row.permanentFlagsJson as unknown as CachedVehicleRecord["permanentFlags"],
          mediumData: row.mediumDataJson as unknown as CachedVehicleRecord["mediumData"],
          mediumFetchedAt: row.mediumFetchedAt?.toISOString() ?? null,
          mediumSource: row.mediumSource,
          shortData: row.shortDataJson as unknown as CachedVehicleRecord["shortData"],
          shortFetchedAt: row.shortFetchedAt?.toISOString() ?? null,
          shortSource: row.shortSource,
          hitCount: row.hitCount,
          totalSavedBrl: row.totalSavedBrl,
        }));
      } catch {
        // Fall through
      }
    }
    return Object.values(readLocalDb().vehicleCache);
  },

  async addTimelineEvent(event: Omit<StoredTimelineEvent, "id" | "createdAt">): Promise<StoredTimelineEvent> {
    if (prisma) {
      try {
        const created = await prisma.vehicleTimelineEvent.create({ data: event });
        return { ...created, createdAt: created.createdAt.toISOString() };
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const item: StoredTimelineEvent = {
      ...event,
      id: newId("tl"),
      createdAt: new Date().toISOString(),
    };
    db.timeline.unshift(item);
    persistLocalDb();
    return item;
  },

  async getTimeline(plate: string): Promise<StoredTimelineEvent[]> {
    const clean = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (prisma) {
      try {
        const rows = await prisma.vehicleTimelineEvent.findMany({
          where: { plate: clean },
          orderBy: { eventDate: "desc" },
        });
        return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
      } catch {
        // Fall through
      }
    }
    return readLocalDb().timeline.filter((t) => t.plate === clean);
  },

  async saveReport(input: Omit<StoredReport, "id" | "shareToken" | "createdAt">): Promise<StoredReport> {
    const shareToken = crypto.randomBytes(6).toString("hex");
    if (prisma) {
      try {
        const created = await prisma.vehicleReport.create({
          data: {
            shareToken,
            plate: input.plate,
            userId: input.userId || undefined,
            tier: input.tier,
            score: input.score,
            signal: input.signal,
            payloadJson: input.payload as unknown as object,
            aiVerdictJson: input.payload.verdict as unknown as object,
            cachedLayersUsed: input.cachedLayersUsed,
            apiCostBrl: input.apiCostBrl,
            cacheSavedBrl: input.cacheSavedBrl,
            pricePaidBrl: input.pricePaidBrl,
            isDemoBureau: input.isDemoBureau,
          },
        });
        return {
          ...input,
          id: created.id,
          shareToken: created.shareToken,
          createdAt: created.createdAt.toISOString(),
        };
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const report: StoredReport = {
      ...input,
      id: newId("rep"),
      shareToken,
      createdAt: new Date().toISOString(),
    };
    db.reports.unshift(report);
    if (db.reports.length > 500) {
      db.historicCosts ??= [];
      for (const {isDemoBureau,tier,createdAt,apiCostBrl,userId} of db.reports.splice(500)) {
        if (!isDemoBureau) db.historicCosts.push({isDemoBureau,tier,createdAt,apiCostBrl,userId});
      }
    }
    persistLocalDb();
    return report;
  },

  async getReport(idOrToken: string): Promise<StoredReport | null> {
    if (prisma) {
      try {
        const row = await prisma.vehicleReport.findFirst({
          where: { OR: [{ id: idOrToken }, { shareToken: idOrToken }] },
        });
        if (!row) return null;
        return {
          id: row.id,
          shareToken: row.shareToken,
          plate: row.plate,
          userId: row.userId,
          tier: row.tier,
          score: row.score,
          signal: row.signal,
          payload: row.payloadJson as unknown as FullVehicleReportPayload,
          cachedLayersUsed: row.cachedLayersUsed,
          apiCostBrl: row.apiCostBrl,
          cacheSavedBrl: row.cacheSavedBrl,
          pricePaidBrl: row.pricePaidBrl,
          isDemoBureau: row.isDemoBureau,
          createdAt: row.createdAt.toISOString(),
        };
      } catch {
        // Fall through
      }
    }
    return readLocalDb().reports.find((r) => r.id === idOrToken || r.shareToken === idOrToken) || null;
  },

  async financialData() {
    if (prisma) {
      const [orders,reports] = await Promise.all([
        prisma.order.findMany({select:{createdAt:true,status:true,amountBrl:true,stripeFeeBrl:true}}),
        prisma.vehicleReport.findMany({select:{createdAt:true,tier:true,isDemoBureau:true,apiCostBrl:true,userId:true}})
      ]);
      return {orders:orders.map(o=>({...o,createdAt:o.createdAt.toISOString()})),reports:reports.map(r=>({...r,createdAt:r.createdAt.toISOString()}))};
    }
    const db=readLocalDb();
    return {orders:db.orders,reports:[...(db.historicCosts||[]),...db.reports]};
  },

  async listReports(userId?: string): Promise<StoredReport[]> {
    if (prisma) {
      try {
        const rows = await prisma.vehicleReport.findMany({
          where: userId ? { userId } : undefined,
          orderBy: { createdAt: "desc" },
          take: 100,
        });
        return rows.map((row) => ({
          id: row.id,
          shareToken: row.shareToken,
          plate: row.plate,
          userId: row.userId,
          tier: row.tier,
          score: row.score,
          signal: row.signal,
          payload: row.payloadJson as unknown as FullVehicleReportPayload,
          cachedLayersUsed: row.cachedLayersUsed,
          apiCostBrl: row.apiCostBrl,
          cacheSavedBrl: row.cacheSavedBrl,
          pricePaidBrl: row.pricePaidBrl,
          isDemoBureau: row.isDemoBureau,
          createdAt: row.createdAt.toISOString(),
        }));
      } catch {
        // Fall through
      }
    }
    const all = readLocalDb().reports;
    return userId ? all.filter((r) => r.userId === userId) : all;
  },

  async createOrder(input: Omit<StoredOrder, "id" | "createdAt">): Promise<StoredOrder> {
    if (prisma) {
      try {
        const created = await prisma.order.create({
          data: {
            userId: input.userId || undefined,
            visitorId: input.visitorId || undefined,
            customerEmail: input.customerEmail || undefined,
            productCode: input.productCode,
            productName: input.productName,
            billingType: input.billingType,
            plate: input.plate || undefined,
            amountBrl: input.amountBrl,
            estimatedCostBrl: input.estimatedCostBrl,
            stripeFeeBrl: input.stripeFeeBrl,
            netProfitBrl: input.netProfitBrl,
            status: input.status,
            stripeSessionId: input.stripeSessionId || undefined,
            stripePaymentIntentId: input.stripePaymentIntentId || undefined,
            stripeSubscriptionId: input.stripeSubscriptionId || undefined,
            stripeEventId: input.stripeEventId || undefined,
            paymentMethod: input.paymentMethod || undefined,
            city: input.city || undefined,
            utmSource: input.utmSource || undefined,
            reportId: input.reportId || undefined,
          },
        });
        return { ...created, createdAt: created.createdAt.toISOString() };
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const order: StoredOrder = {
      ...input,
      id: newId("ord"),
      createdAt: new Date().toISOString(),
    };
    db.orders.unshift(order);
    persistLocalDb();
    return order;
  },

  async findOrderByStripeEventOrSession(stripeEventId?: string, stripeSessionId?: string): Promise<StoredOrder | null> {
    if (prisma) {
      try {
        const or: Array<Record<string, string>> = [];
        if (stripeEventId) or.push({ stripeEventId });
        if (stripeSessionId) or.push({ stripeSessionId });
        if (or.length === 0) return null;
        const row = await prisma.order.findFirst({ where: { OR: or } });
        return row ? { ...row, createdAt: row.createdAt.toISOString() } : null;
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    return (
      db.orders.find(
        (o) =>
          (stripeEventId && o.stripeEventId === stripeEventId) ||
          (stripeSessionId && o.stripeSessionId === stripeSessionId)
      ) || null
    );
  },

  async updateOrder(id: string, patch: Partial<StoredOrder>): Promise<StoredOrder | null> {
    if (prisma) {
      try {
        const updated = await prisma.order.update({
          where: { id },
          data: {
            ...(patch.status !== undefined ? { status: patch.status } : {}),
            ...(patch.stripeEventId !== undefined ? { stripeEventId: patch.stripeEventId } : {}),
            ...(patch.stripePaymentIntentId !== undefined ? { stripePaymentIntentId: patch.stripePaymentIntentId } : {}),
            ...(patch.stripeSubscriptionId !== undefined ? { stripeSubscriptionId: patch.stripeSubscriptionId } : {}),
            ...(patch.paymentMethod !== undefined ? { paymentMethod: patch.paymentMethod } : {}),
            ...(patch.stripeFeeBrl !== undefined ? { stripeFeeBrl: patch.stripeFeeBrl } : {}),
            ...(patch.netProfitBrl !== undefined ? { netProfitBrl: patch.netProfitBrl } : {}),
            ...(patch.reportId !== undefined ? { reportId: patch.reportId } : {}),
          },
        });
        return { ...updated, createdAt: updated.createdAt.toISOString() };
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const idx = db.orders.findIndex((o) => o.id === id);
    if (idx < 0) return null;
    db.orders[idx] = { ...db.orders[idx], ...patch };
    persistLocalDb();
    return db.orders[idx];
  },

  async listOrders(): Promise<StoredOrder[]> {
    if (prisma) {
      try {
        const rows = await prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
        return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
      } catch {
        // Fall through
      }
    }
    return readLocalDb().orders;
  },

  async listBureaus(): Promise<StoredBureauAccount[]> {
    if (prisma) {
      try {
        const rows = await prisma.bureauAccount.findMany({ orderBy: { priority: "asc" } });
        if (rows.length > 0) {
          return rows.map((r) => ({
            code: r.code,
            name: r.name,
            enabled: r.enabled,
            priority: r.priority,
            estimatedBalanceBrl: r.estimatedBalanceBrl,
            lowBalanceThresholdBrl: r.lowBalanceThresholdBrl,
            dailySpendBrl: r.dailySpendBrl,
            dailyLimitBrl: r.dailyLimitBrl,
            unitCosts: (r.unitCostsJson as Record<string, number>) || {},
            totalCalls: r.totalCalls,
            totalSpentBrl: r.totalSpentBrl,
            lastAlertAt: r.lastAlertAt?.toISOString() ?? null,
            lastError: r.lastError,
          }));
        }
      } catch {
        // Fall through
      }
    }
    return readLocalDb().bureaus;
  },

  async updateBureau(code: string, patch: Partial<StoredBureauAccount>): Promise<void> {
    if (prisma) {
      try {
        await prisma.bureauAccount.update({
          where: { code },
          data: {
            ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
            ...(patch.estimatedBalanceBrl !== undefined ? { estimatedBalanceBrl: patch.estimatedBalanceBrl } : {}),
            ...(patch.lowBalanceThresholdBrl !== undefined ? { lowBalanceThresholdBrl: patch.lowBalanceThresholdBrl } : {}),
            ...(patch.dailySpendBrl !== undefined ? { dailySpendBrl: patch.dailySpendBrl } : {}),
            ...(patch.dailyLimitBrl !== undefined ? { dailyLimitBrl: patch.dailyLimitBrl } : {}),
            ...(patch.totalCalls !== undefined ? { totalCalls: patch.totalCalls } : {}),
            ...(patch.totalSpentBrl !== undefined ? { totalSpentBrl: patch.totalSpentBrl } : {}),
            ...(patch.lastAlertAt !== undefined
              ? { lastAlertAt: patch.lastAlertAt ? new Date(patch.lastAlertAt) : null }
              : {}),
            ...(patch.lastError !== undefined ? { lastError: patch.lastError } : {}),
          },
        });
        return;
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const idx = db.bureaus.findIndex((b) => b.code === code);
    if (idx >= 0) {
      db.bureaus[idx] = { ...db.bureaus[idx], ...patch };
      persistLocalDb();
    }
  },

  async logBureauCall(input: Omit<StoredBureauCallLog, "id" | "createdAt">): Promise<void> {
    if (prisma) {
      try {
        await prisma.bureauCallLog.create({ data: input });
        return;
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    db.bureauLogs.unshift({
      ...input,
      id: newId("blog"),
      createdAt: new Date().toISOString(),
    });
    if (db.bureauLogs.length > 500) db.bureauLogs = db.bureauLogs.slice(0, 500);
    persistLocalDb();
  },

  async listBureauLogs(): Promise<StoredBureauCallLog[]> {
    if (prisma) {
      try {
        const rows = await prisma.bureauCallLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
        return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
      } catch {
        // Fall through
      }
    }
    return readLocalDb().bureauLogs;
  },

  async trackAnalyticsEvent(input: {
    visitorId: string;
    userId?: string | null;
    userEmail?: string | null;
    userName?: string | null;
    eventType: string;
    label: string;
    target?: string | null;
    path: string;
    plate?: string | null;
    city: string;
    region: string;
    country: string;
    referrer: string;
    utmSource?: string | null;
    utmMedium?: string | null;
    utmCampaign?: string | null;
    deviceType: string;
    browser: string;
    planStatus: string;
    amountBrl?: number | null;
    productName?: string | null;
    metadata?: Record<string, unknown> | null;
  }): Promise<void> {
    const now = new Date();
    const isPageView = input.eventType === "PAGE_VIEW";
    const isClick = input.eventType === "CLICK" || input.eventType === "TOOL_USE" || input.eventType === "SEARCH";

    if (prisma) {
      try {
        await prisma.visitorSession.upsert({
          where: { visitorId: input.visitorId },
          update: {
            ...(input.userId ? { userId: input.userId } : {}),
            ...(input.userEmail ? { userEmail: input.userEmail } : {}),
            ...(input.userName ? { userName: input.userName } : {}),
            ...(input.planStatus && input.planStatus !== "FREE" ? { planStatus: input.planStatus } : {}),
            ...(input.amountBrl ? { totalPaidBrl: { increment: input.amountBrl } } : {}),
            ...(input.productName ? { lastProduct: input.productName } : {}),
            ...(input.city && input.city !== "Desconhecida" ? { city: input.city, region: input.region } : {}),
            pageViews: { increment: isPageView ? 1 : 0 },
            clicksCount: { increment: isClick ? 1 : 0 },
            lastPath: input.path,
            lastSeenAt: now,
          },
          create: {
            visitorId: input.visitorId,
            userId: input.userId || undefined,
            userEmail: input.userEmail || undefined,
            userName: input.userName || undefined,
            planStatus: input.planStatus || "FREE",
            totalPaidBrl: input.amountBrl || 0,
            lastProduct: input.productName || undefined,
            city: input.city,
            region: input.region,
            country: input.country,
            referrer: input.referrer,
            utmSource: input.utmSource || undefined,
            utmMedium: input.utmMedium || undefined,
            utmCampaign: input.utmCampaign || undefined,
            landingPath: input.path,
            deviceType: input.deviceType,
            browser: input.browser,
            pageViews: isPageView ? 1 : 0,
            clicksCount: isClick ? 1 : 0,
            lastPath: input.path,
            lastSeenAt: now,
            firstSeenAt: now,
          },
        });

        await prisma.analyticsEvent.create({
          data: {
            visitorId: input.visitorId,
            userId: input.userId || undefined,
            eventType: input.eventType,
            label: input.label,
            target: input.target || undefined,
            path: input.path,
            plate: input.plate || undefined,
            city: input.city,
            region: input.region,
            country: input.country,
            referrer: input.referrer,
            utmSource: input.utmSource || undefined,
            utmMedium: input.utmMedium || undefined,
            utmCampaign: input.utmCampaign || undefined,
            planStatus: input.planStatus || "FREE",
            amountBrl: input.amountBrl ?? undefined,
            metadata: (input.metadata ?? undefined) as object | undefined,
          },
        });
        return;
      } catch {
        // Fall through
      }
    }

    const db = readLocalDb();
    const nowIso = now.toISOString();
    const existingIdx = db.sessions.findIndex((s) => s.visitorId === input.visitorId);
    if (existingIdx >= 0) {
      const existing = db.sessions[existingIdx];
      db.sessions[existingIdx] = {
        ...existing,
        userId: input.userId || existing.userId,
        userEmail: input.userEmail || existing.userEmail,
        userName: input.userName || existing.userName,
        planStatus: input.planStatus !== "FREE" ? input.planStatus : existing.planStatus,
        totalPaidBrl: Number((existing.totalPaidBrl + (input.amountBrl || 0)).toFixed(2)),
        lastProduct: input.productName || existing.lastProduct,
        city: input.city !== "Desconhecida" ? input.city : existing.city,
        region: input.region !== "--" ? input.region : existing.region,
        pageViews: existing.pageViews + (isPageView ? 1 : 0),
        clicksCount: existing.clicksCount + (isClick ? 1 : 0),
        lastPath: input.path,
        lastSeenAt: nowIso,
      };
    } else {
      db.sessions.unshift({
        visitorId: input.visitorId,
        userId: input.userId,
        userEmail: input.userEmail,
        userName: input.userName,
        planStatus: input.planStatus || "FREE",
        totalPaidBrl: input.amountBrl || 0,
        lastProduct: input.productName,
        city: input.city,
        region: input.region,
        country: input.country,
        referrer: input.referrer,
        utmSource: input.utmSource,
        utmMedium: input.utmMedium,
        utmCampaign: input.utmCampaign,
        landingPath: input.path,
        deviceType: input.deviceType,
        browser: input.browser,
        pageViews: isPageView ? 1 : 0,
        clicksCount: isClick ? 1 : 0,
        lastPath: input.path,
        lastSeenAt: nowIso,
        firstSeenAt: nowIso,
      });
    }

    db.events.unshift({
      id: newId("evt"),
      visitorId: input.visitorId,
      userId: input.userId,
      eventType: input.eventType,
      label: input.label,
      target: input.target,
      path: input.path,
      plate: input.plate,
      city: input.city,
      region: input.region,
      country: input.country,
      referrer: input.referrer,
      utmSource: input.utmSource,
      utmMedium: input.utmMedium,
      utmCampaign: input.utmCampaign,
      planStatus: input.planStatus || "FREE",
      amountBrl: input.amountBrl ?? null,
      metadata: input.metadata ?? null,
      createdAt: nowIso,
    });

    if (db.sessions.length > 500) db.sessions = db.sessions.slice(0, 500);
    if (db.events.length > 1000) db.events = db.events.slice(0, 1000);
    persistLocalDb();
  },

  async listVisitorSessions(): Promise<StoredVisitorSession[]> {
    if (prisma) {
      try {
        const rows = await prisma.visitorSession.findMany({ orderBy: { lastSeenAt: "desc" }, take: 250 });
        return rows.map((r) => ({
          ...r,
          lastSeenAt: r.lastSeenAt.toISOString(),
          firstSeenAt: r.firstSeenAt.toISOString(),
        }));
      } catch {
        // Fall through
      }
    }
    return readLocalDb().sessions;
  },

  async listAnalyticsEvents(): Promise<StoredAnalyticsEvent[]> {
    if (prisma) {
      try {
        const rows = await prisma.analyticsEvent.findMany({ orderBy: { createdAt: "desc" }, take: 300 });
        return rows.map((r) => ({
          ...r,
          metadata: (r.metadata as Record<string, unknown>) ?? null,
          createdAt: r.createdAt.toISOString(),
        }));
      } catch {
        // Fall through
      }
    }
    return readLocalDb().events;
  },

  async listReviews(modelSlug?: string): Promise<StoredOwnerReview[]> {
    return (await store.listReviewsRaw(modelSlug)).filter((r) => !isCatalogSampleReview(r));
  },

  async listReviewsRaw(modelSlug?: string): Promise<StoredOwnerReview[]> {
    if (prisma) {
      try {
        const rows = await prisma.ownerReview.findMany({
          where: { approved: true, ...(modelSlug ? { modelSlug } : {}) },
          orderBy: { createdAt: "desc" },
          take: 100,
        });
        if (rows.length > 0 || modelSlug) {
          return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
        }
      } catch {
        // Fall through
      }
    }
    const all = readLocalDb().reviews;
    return modelSlug ? all.filter((r) => r.modelSlug === modelSlug) : all;
  },

  async createReview(input: Omit<StoredOwnerReview, "id" | "approved" | "createdAt">): Promise<StoredOwnerReview> {
    if (prisma) {
      try {
        const created = await prisma.ownerReview.create({
          data: {
            ...input,
            approved: true,
          },
        });
        return { ...created, createdAt: created.createdAt.toISOString() };
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const item: StoredOwnerReview = {
      ...input,
      id: newId("rev"),
      approved: true,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(item);
    persistLocalDb();
    return item;
  },

  async listMonitoredVehicles(userId: string): Promise<StoredMonitoredVehicle[]> {
    if (prisma) {
      try {
        const rows = await prisma.monitoredVehicle.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
        });
        return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
      } catch {
        // Fall through
      }
    }
    return readLocalDb().monitored.filter((m) => m.userId === userId);
  },

  async addMonitoredVehicle(input: Omit<StoredMonitoredVehicle, "id" | "createdAt">): Promise<StoredMonitoredVehicle> {
    if (prisma) {
      try {
        const created = await prisma.monitoredVehicle.create({ data: input });
        return { ...created, createdAt: created.createdAt.toISOString() };
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    const item: StoredMonitoredVehicle = {
      ...input,
      id: newId("gar"),
      createdAt: new Date().toISOString(),
    };
    db.monitored.unshift(item);
    persistLocalDb();
    return item;
  },

  async logOpenDataSync(dataset: string, recordsImported: number, status: string, message: string): Promise<void> {
    if (prisma) {
      try {
        await prisma.openDataSyncLog.create({
          data: { dataset, recordsImported, status, message },
        });
        return;
      } catch {
        // Fall through
      }
    }
    const db = readLocalDb();
    db.syncLogs.unshift({
      id: newId("sync"),
      dataset,
      recordsImported,
      status,
      message,
      createdAt: new Date().toISOString(),
    });
    persistLocalDb();
  },

  async listOpenDataSyncLogs() {
    if (prisma) {
      try {
        const rows = await prisma.openDataSyncLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
        return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
      } catch {
        // Fall through
      }
    }
    return readLocalDb().syncLogs;
  },

  getUnitCostsReference() {
    return BUREAU_UNIT_COSTS;
  },

  // === MOTOR DE AFILIADOS, SPLIT STRIPE CONNECT & PIX (+2 DIAS BUFFER) ===
  async listAffiliates(): Promise<StoredAffiliate[]> {
    return readLocalDb().affiliates;
  },

  async getAffiliateByCode(code: string): Promise<StoredAffiliate | null> {
    const clean = normalizeAffiliateCode(code);
    if (!clean) return null;
    return readLocalDb().affiliates.find((a) => a.code === clean) || null;
  },

  async getAffiliateByEmail(email: string): Promise<StoredAffiliate | null> {
    const clean = email.trim().toLowerCase();
    return readLocalDb().affiliates.find((a) => a.email.toLowerCase() === clean) || null;
  },

  async getAffiliateById(id: string): Promise<StoredAffiliate | null> {
    return readLocalDb().affiliates.find((a) => a.id === id) || null;
  },

  async createAffiliate(input: {
    code: string;
    name: string;
    email: string;
    whatsapp?: string | null;
    pixHolderName: string;
    bankName: string;
    pixKey: string;
    pixKeyType: StoredAffiliate["pixKeyType"];
    payoutMode?: StoredAffiliate["payoutMode"];
    commissionPct?: number;
    buyerDiscountPct?: number;
  }): Promise<StoredAffiliate> {
    const db = readLocalDb();
    const cfg = db.settings.affiliateConfig || DEFAULT_AFFILIATE_CONFIG;
    const cleanCode = normalizeAffiliateCode(input.code);
    const created: StoredAffiliate = {
      id: newId("aff"),
      code: cleanCode,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      whatsapp: input.whatsapp?.trim() || null,
      pixHolderName: input.pixHolderName.trim() || input.name.trim(),
      bankName: input.bankName.trim() || "Não informado",
      pixKey: input.pixKey.trim(),
      pixKeyType: input.pixKeyType,
      commissionPct: input.commissionPct ?? cfg.defaultCommissionPct,
      buyerDiscountPct: input.buyerDiscountPct ?? cfg.defaultBuyerDiscountPct,
      payoutMode: input.payoutMode || "PIX_SCHEDULED",
      stripeConnectAccountId: null,
      stripeConnectOnboarded: false,
      clicksCount: 0,
      salesCount: 0,
      totalRevenueGeneratedBrl: 0,
      totalEarnedBrl: 0,
      totalPaidOutBrl: 0,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    };
    db.affiliates.unshift(created);
    persistLocalDb();
    return created;
  },

  async updateAffiliate(id: string, patch: Partial<StoredAffiliate>): Promise<StoredAffiliate | null> {
    const db = readLocalDb();
    const idx = db.affiliates.findIndex((a) => a.id === id);
    if (idx < 0) return null;
    db.affiliates[idx] = { ...db.affiliates[idx], ...patch };
    persistLocalDb();
    return db.affiliates[idx];
  },

  async incrementAffiliateClick(code: string): Promise<void> {
    const clean = normalizeAffiliateCode(code);
    if (!clean) return;
    const db = readLocalDb();
    const aff = db.affiliates.find((a) => a.code === clean);
    if (aff) {
      aff.clicksCount += 1;
      persistLocalDb();
    }
  },

  async listAffiliateCommissions(affiliateId?: string): Promise<StoredAffiliateCommission[]> {
    const db = readLocalDb();
    const nowMs = Date.now();
    // Atualiza status de pendentes cujo prazo real já chegou para READY_TO_PAY
    let changed = false;
    for (const c of db.affiliateCommissions) {
      if (c.status === "PENDING_CLEARANCE" && new Date(c.realReleaseAt).getTime() <= nowMs) {
        c.status = "READY_TO_PAY";
        changed = true;
      }
    }
    if (changed) persistLocalDb();
    return affiliateId
      ? db.affiliateCommissions.filter((c) => c.affiliateId === affiliateId)
      : db.affiliateCommissions;
  },

  async createAffiliateCommission(
    input: Omit<StoredAffiliateCommission, "id" | "createdAt">
  ): Promise<StoredAffiliateCommission> {
    const db = readLocalDb();
    const existing = db.affiliateCommissions.find(
      (c) => c.orderId === input.orderId && c.affiliateId === input.affiliateId
    );
    if (existing) return existing;

    const item: StoredAffiliateCommission = {
      ...input,
      id: newId("com"),
      createdAt: new Date().toISOString(),
    };
    db.affiliateCommissions.unshift(item);

    const aff = db.affiliates.find((a) => a.id === input.affiliateId);
    if (aff) {
      aff.salesCount += 1;
      aff.totalRevenueGeneratedBrl = Number(
        (aff.totalRevenueGeneratedBrl + input.saleAmountBrl).toFixed(2)
      );
      aff.totalEarnedBrl = Number((aff.totalEarnedBrl + input.commissionBrl).toFixed(2));
      if (input.status === "PAID" || input.status === "PAID_EARLY") {
        aff.totalPaidOutBrl = Number((aff.totalPaidOutBrl + input.commissionBrl).toFixed(2));
      }
    }
    persistLocalDb();
    return item;
  },

  async markCommissionPaid(id: string, stripeTransferId?: string | null): Promise<StoredAffiliateCommission | null> {
    const db = readLocalDb();
    const item = db.affiliateCommissions.find((c) => c.id === id);
    if (!item) return null;
    if (item.status === "PAID" || item.status === "PAID_EARLY") return item;

    const now = new Date();
    const paidEarly = now.getTime() < new Date(item.displayedPayoutAt).getTime();
    item.status = paidEarly ? "PAID_EARLY" : "PAID";
    item.paidAt = now.toISOString();
    if (stripeTransferId) item.stripeTransferId = stripeTransferId;

    const aff = db.affiliates.find((a) => a.id === item.affiliateId);
    if (aff) {
      aff.totalPaidOutBrl = Number((aff.totalPaidOutBrl + item.commissionBrl).toFixed(2));
    }
    persistLocalDb();
    return item;
  },

  async markAllCommissionsPaidForAffiliate(affiliateId: string): Promise<{ count: number; totalBrl: number }> {
    const db = readLocalDb();
    const now = new Date();
    const nowIso = now.toISOString();
    let count = 0;
    let totalBrl = 0;

    for (const item of db.affiliateCommissions) {
      if (
        item.affiliateId === affiliateId &&
        (item.status === "PENDING_CLEARANCE" || item.status === "READY_TO_PAY")
      ) {
        const paidEarly = now.getTime() < new Date(item.displayedPayoutAt).getTime();
        item.status = paidEarly ? "PAID_EARLY" : "PAID";
        item.paidAt = nowIso;
        count += 1;
        totalBrl = Number((totalBrl + item.commissionBrl).toFixed(2));
      }
    }

    if (count > 0) {
      const aff = db.affiliates.find((a) => a.id === affiliateId);
      if (aff) {
        aff.totalPaidOutBrl = Number((aff.totalPaidOutBrl + totalBrl).toFixed(2));
      }
      persistLocalDb();
    }
    return { count, totalBrl };
  },

  // === CAPTURA DE LEADS & RECUPERAÇÃO DE CARRINHO ABANDONADO ===
  async captureCartLead(input: {
    visitorId?: string | null;
    plate: string;
    vehicleLabel: string;
    email?: string | null;
    whatsapp?: string | null;
    city: string;
    utmSource?: string | null;
    affiliateCode?: string | null;
    stage?: StoredCartLead["stage"];
    couponOffered?: string;
  }): Promise<StoredCartLead> {
    const db = readLocalDb();
    const now = new Date().toISOString();
    const cleanEmail = input.email?.trim().toLowerCase() || null;
    const cleanWhats = input.whatsapp?.replace(/\D/g, "") || null;
    const existing = db.cartLeads.find(
      (l) =>
        l.plate === input.plate &&
        ((cleanWhats && l.whatsapp === cleanWhats) ||
          (cleanEmail && l.email === cleanEmail) ||
          (input.visitorId && l.visitorId === input.visitorId))
    );
    if (existing) {
      existing.email = cleanEmail || existing.email;
      existing.whatsapp = cleanWhats || existing.whatsapp;
      existing.stage = input.stage || existing.stage;
      existing.updatedAt = now;
      persistLocalDb();
      return existing;
    }
    const created: StoredCartLead = {
      id: newId("lead"),
      visitorId: input.visitorId || null,
      plate: input.plate,
      vehicleLabel: input.vehicleLabel,
      email: cleanEmail,
      whatsapp: cleanWhats,
      city: input.city || "Desconhecida",
      utmSource: input.utmSource || null,
      affiliateCode: input.affiliateCode || null,
      stage: input.stage || "VIEWED_FREE_XRAY",
      couponOffered: input.couponOffered || "VOLTA10",
      recovered: false,
      createdAt: now,
      updatedAt: now,
    };
    db.cartLeads.unshift(created);
    if (db.cartLeads.length > 500) db.cartLeads = db.cartLeads.slice(0, 500);
    persistLocalDb();
    return created;
  },

  async listCartLeads(): Promise<StoredCartLead[]> {
    return readLocalDb().cartLeads;
  },

  async markLeadConverted(visitorId?: string | null, email?: string | null): Promise<void> {
    const db = readLocalDb();
    const cleanEmail = email?.trim().toLowerCase();
    let changed = false;
    for (const l of db.cartLeads) {
      if (
        (visitorId && l.visitorId === visitorId) ||
        (cleanEmail && l.email?.toLowerCase() === cleanEmail)
      ) {
        l.stage = "CONVERTED";
        l.recovered = true;
        l.updatedAt = new Date().toISOString();
        changed = true;
      }
    }
    if (changed) persistLocalDb();
  },

  // === MONETIZAÇÃO DOS 95% GRATUITOS (CLIQUES EM PARCEIROS AFILIADOS) ===
  async trackPartnerClick(input: Omit<StoredPartnerClick, "id" | "createdAt">): Promise<void> {
    const db = readLocalDb();
    db.partnerClicks.unshift({
      ...input,
      id: newId("pclk"),
      createdAt: new Date().toISOString(),
    });
    if (db.partnerClicks.length > 1000) db.partnerClicks = db.partnerClicks.slice(0, 1000);
    persistLocalDb();
  },

  async listPartnerClicks(): Promise<StoredPartnerClick[]> {
    return readLocalDb().partnerClicks;
  },

  // === SELO "PLACA VERIFICADA" COM QR CODE PARA LOJISTAS B2B ===
  async createVerifiedSeal(
    input: Omit<StoredVerifiedSeal, "code" | "scansCount" | "createdAt" | "expiresAt">
  ): Promise<StoredVerifiedSeal> {
    const db = readLocalDb();
    const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
    const code = `PLV-${input.plateMercosul}-${suffix}`;
    const now = new Date();
    const seal: StoredVerifiedSeal = {
      ...input,
      code,
      scansCount: 0,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    };
    db.verifiedSeals.unshift(seal);
    if (db.verifiedSeals.length > 500) db.verifiedSeals = db.verifiedSeals.slice(0, 500);
    persistLocalDb();
    return seal;
  },

  async getVerifiedSeal(code: string): Promise<StoredVerifiedSeal | null> {
    const clean = code.trim().toUpperCase();
    return readLocalDb().verifiedSeals.find((s) => s.code.toUpperCase() === clean) || null;
  },

  async incrementSealScan(code: string): Promise<void> {
    const db = readLocalDb();
    const seal = db.verifiedSeals.find((s) => s.code.toUpperCase() === code.trim().toUpperCase());
    if (seal) {
      seal.scansCount += 1;
      persistLocalDb();
    }
  },

  async listVerifiedSeals(): Promise<StoredVerifiedSeal[]> {
    return readLocalDb().verifiedSeals;
  },
};

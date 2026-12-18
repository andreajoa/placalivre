export type BillingType = "FREE" | "ONE_TIME" | "SUBSCRIPTION";
export type PlanInterval = "month" | "year" | null;

export interface ProductPlanSpec {
  code: string;
  name: string;
  badge?: string;
  tagline: string;
  billingType: BillingType;
  interval: PlanInterval;
  priceBrl: number;
  competitorPriceBrl: number;
  competitorLabel: string;
  includedCompleteQueries: number;
  includedEssentialQueries: number;
  extraCompletePriceBrl: number;
  monitoredPlatesLimit: number;
  whiteLabelReports: boolean;
  // Unit economics transparentes para /dashboard
  bureauCostWorstCaseBrl: number;
  bureauCostExpectedBrl: number;
  bureauCostVolumeB2BBrl: number;
  stripeFeePixBrl: number;
  stripeFeeCardBrl: number;
  netProfitWorstCaseCardBrl: number;
  netProfitExpectedBrl: number;
  netProfitVolumeB2BBrl: number;
  netProfitRetentionMonthBrl: number;
  features: string[];
  highlighted?: boolean;
}

export interface BureauUnitCostRow {
  module: string;
  label: string;
  cacheLayer: "PERMANENTE" | "MEDIO" | "CURTO";
  defaultTtlDays: number;
  retailApiCostBrl: number;
  volumeB2BCostBrl: number;
  providers: string;
  note: string;
}

export const BUREAU_UNIT_COSTS: BureauUnitCostRow[] = [
  {
    module: "BASIC",
    label: "Cadastro Básico da Placa (Marca, Modelo, Ano, Cor, UF)",
    cacheLayer: "PERMANENTE",
    defaultTtlDays: 3650,
    retailApiCostBrl: 0.08,
    volumeB2BCostBrl: 0.03,
    providers: "API Placas / Simples API / GetByte",
    note: "Guardado para sempre no cache: 2ª consulta custa R$ 0,00.",
  },
  {
    module: "BIN",
    label: "Base Nacional Oficial (BIN / Chassi / Motor / Situação)",
    cacheLayer: "PERMANENTE",
    defaultTtlDays: 3650,
    retailApiCostBrl: 1.1,
    volumeB2BCostBrl: 0.83,
    providers: "Direct Data / Serpro Portaria 461/2025",
    note: "Dados construtivos fixos ficam no cache permanente.",
  },
  {
    module: "THEFT",
    label: "Roubo e Furto (Ativo e Histórico)",
    cacheLayer: "CURTO",
    defaultTtlDays: 2,
    retailApiCostBrl: 1.45,
    volumeB2BCostBrl: 0.9,
    providers: "Direct Data / Checktudo",
    note: "Revalidável sob demanda pelo botão 'Atualizar hoje'.",
  },
  {
    module: "GRAVAME",
    label: "Gravame / Alienação Fiduciária (Financiamento)",
    cacheLayer: "MEDIO",
    defaultTtlDays: 15,
    retailApiCostBrl: 1.8,
    volumeB2BCostBrl: 1.1,
    providers: "Direct Data / B3-SNG via Birôs",
    note: "Indica banco financiador e status de quitação.",
  },
  {
    module: "RENAJUD",
    label: "Renajud (Bloqueios e Penhoras Judiciais)",
    cacheLayer: "CURTO",
    defaultTtlDays: 2,
    retailApiCostBrl: 1.9,
    volumeB2BCostBrl: 1.1,
    providers: "Direct Data / Credify / Union",
    note: "Bloqueio de transferência ou circulação judicial.",
  },
  {
    module: "DEBTS",
    label: "Débitos, Multas e IPVA Estadual",
    cacheLayer: "CURTO",
    defaultTtlDays: 2,
    retailApiCostBrl: 3.5,
    volumeB2BCostBrl: 2.0,
    providers: "Credify / Union / GetByte",
    note: "Varia conforme UF; revalidado apenas quando fora da janela curta.",
  },
  {
    module: "OWNERS",
    label: "Histórico de Proprietários e Mudanças de UF",
    cacheLayer: "MEDIO",
    defaultTtlDays: 30,
    retailApiCostBrl: 4.1,
    volumeB2BCostBrl: 2.0,
    providers: "Direct Data / Checktudo",
    note: "Mostra quantidade de donos (PF/PJ) sem expor dados pessoais (LGPD).",
  },
  {
    module: "AUCTION",
    label: "Histórico de Leilão (Lote, Comitente, Score e Fotos)",
    cacheLayer: "PERMANENTE",
    defaultTtlDays: 30,
    retailApiCostBrl: 12.0,
    volumeB2BCostBrl: 6.0,
    providers: "Direct Data / AnyCar / Checktudo",
    note: "Se detectado leilão, vira cache PERMANENTE (custo R$ 0 para sempre).",
  },
  {
    module: "SINISTRO",
    label: "Indício de Sinistro / Batida / Perda Total",
    cacheLayer: "PERMANENTE",
    defaultTtlDays: 30,
    retailApiCostBrl: 10.5,
    volumeB2BCostBrl: 6.0,
    providers: "GetByte / AnyCar / Union / Checktudo",
    note: "Se detectado sinistro/PT, vira cache PERMANENTE (custo R$ 0 para sempre).",
  },
];

export const DEFAULT_PLANS: ProductPlanSpec[] = [
  {
    code: "FREE",
    name: "Raio-X Livre",
    badge: "100% Grátis",
    tagline: "Tudo que você precisa antes de sair de casa — sem cartão e sem pegadinha.",
    billingType: "FREE",
    interval: null,
    priceBrl: 0,
    competitorPriceBrl: 0,
    competitorLabel: "Concorrentes cobram até pela ficha básica",
    includedCompleteQueries: 0,
    includedEssentialQueries: 0,
    extraCompletePriceBrl: 54.9,
    monitoredPlatesLimit: 1,
    whiteLabelReports: false,
    bureauCostWorstCaseBrl: 0,
    bureauCostExpectedBrl: 0,
    bureauCostVolumeB2BBrl: 0,
    stripeFeePixBrl: 0,
    stripeFeeCardBrl: 0,
    netProfitWorstCaseCardBrl: 0,
    netProfitExpectedBrl: 0,
    netProfitVolumeB2BBrl: 0,
    netProfitRetentionMonthBrl: 0,
    features: [
      "Consulta de placa, chassi (VIN) e OCR por foto",
      "Tabela FIPE real + curva de desvalorização 12 meses",
      "Problemas crônicos + cesta real de peças do modelo",
      "Consumo oficial INMETRO + Recalls abertos SENATRAN",
      "Calculadora TCO mensal + IPVA nos 27 estados",
      "Análise de link de anúncio (OLX, Webmotors, ML)",
      "Copiloto presencial com câmera IA + Carta de Negociação",
      "Tradutor grátis de laudos PDF + detector de falsos positivos",
    ],
  },
  {
    code: "SUB_CACADOR_MENSAL",
    name: "Clube Caçador",
    badge: "Mais Vendido · Assinatura",
    tagline: "R$ 15 mais barato que 1 única consulta na Olho no Carro — com benefícios todo mês.",
    billingType: "SUBSCRIPTION",
    interval: "month",
    priceBrl: 49.9,
    competitorPriceBrl: 64.9,
    competitorLabel: "Olho no Carro avulso: R$ 64,90 · AnyCar: R$ 59,90",
    includedCompleteQueries: 1,
    includedEssentialQueries: 1,
    extraCompletePriceBrl: 39.9,
    monitoredPlatesLimit: 2,
    whiteLabelReports: false,
    bureauCostWorstCaseBrl: 34.25,
    bureauCostExpectedBrl: 22.4,
    bureauCostVolumeB2BBrl: 15.8,
    stripeFeePixBrl: 0.59,
    stripeFeeCardBrl: 2.38,
    netProfitWorstCaseCardBrl: 13.27,
    netProfitExpectedBrl: 25.12,
    netProfitVolumeB2BBrl: 31.72,
    netProfitRetentionMonthBrl: 47.52,
    highlighted: true,
    features: [
      "1 Dossiê Completo Blindado/mês (Leilão, Sinistro, Multas, KM)",
      "1 Checagem Jurídica & Risco/mês (Roubo, Gravame, Renajud)",
      "Consultas extras por apenas R$ 39,90 (R$ 25 abaixo da Olho no Carro)",
      "Monitoramento mensal de até 2 carros na Garagem (FIPE + Recall)",
      "Créditos acumulam enquanto sua assinatura estiver ativa",
      "Semáforo humano IA + PDF completo + Carta de Negociação",
      "Cancele em 1 clique quando quiser no portal Stripe",
    ],
  },
  {
    code: "SUB_GARAGEM_ANUAL",
    name: "Garagem VIP Anual",
    badge: "Melhor Custo-Benefício · R$ 29,08/mês",
    tagline: "Para quem compra, troca ou ajuda família e amigos o ano inteiro.",
    billingType: "SUBSCRIPTION",
    interval: "year",
    priceBrl: 349.0,
    competitorPriceBrl: 599.9,
    competitorLabel: "Equivalente avulso na Olho no Carro: ~R$ 600",
    includedCompleteQueries: 5,
    includedEssentialQueries: 6,
    extraCompletePriceBrl: 36.9,
    monitoredPlatesLimit: 4,
    whiteLabelReports: false,
    bureauCostWorstCaseBrl: 177.5,
    bureauCostExpectedBrl: 112.0,
    bureauCostVolumeB2BBrl: 79.0,
    stripeFeePixBrl: 4.15,
    stripeFeeCardBrl: 14.32,
    netProfitWorstCaseCardBrl: 157.18,
    netProfitExpectedBrl: 222.68,
    netProfitVolumeB2BBrl: 255.68,
    netProfitRetentionMonthBrl: 334.68,
    features: [
      "5 Dossiês Completos Blindados no ano",
      "6 Checagens Jurídicas & Risco no ano",
      "Consultas extras a preço de clube: R$ 36,90",
      "Monitoramento contínuo de até 4 placas (FIPE, IPVA, Recall)",
      "Copiloto de vistoria IA + histórico salvo ilimitado",
      "Caixa anual com economia de 42% sobre o plano mensal",
    ],
  },
  {
    code: "SUB_LOJISTA_PRO",
    name: "Lojista & Revendedor Pro",
    badge: "B2B Recorrente · White-Label",
    tagline: "Para lojas multimarcas, corretores, mecânicos e consultores pré-compra.",
    billingType: "SUBSCRIPTION",
    interval: "month",
    priceBrl: 289.0,
    competitorPriceBrl: 580.0,
    competitorLabel: "Equivalente na Olho no Carro: R$ 580+ (sem White-Label)",
    includedCompleteQueries: 5,
    includedEssentialQueries: 10,
    extraCompletePriceBrl: 34.9,
    monitoredPlatesLimit: 25,
    whiteLabelReports: true,
    bureauCostWorstCaseBrl: 202.5,
    bureauCostExpectedBrl: 132.0,
    bureauCostVolumeB2BBrl: 92.0,
    stripeFeePixBrl: 3.44,
    stripeFeeCardBrl: 11.92,
    netProfitWorstCaseCardBrl: 74.58,
    netProfitExpectedBrl: 145.08,
    netProfitVolumeB2BBrl: 185.08,
    netProfitRetentionMonthBrl: 277.08,
    features: [
      "5 Dossiês Completos Blindados/mês + 10 Checagens Jurídicas/mês",
      "Relatório PDF com a logo da sua loja (White-Label)",
      "Selo 'Placa Verificada' com link para colar na OLX/Webmotors",
      "Consultas extras por apenas R$ 34,90",
      "Monitoramento de estoque de até 25 placas simultâneas",
      "Acesso prioritário ao cache instantâneo (0 segundo de espera)",
    ],
  },
  {
    code: "ESSENTIAL_1",
    name: "Checagem Jurídica Avulsa",
    badge: "Avulso · Sem Assinatura",
    tagline: "Filtro rápido contra roubo, financiamento oculto e bloqueio judicial.",
    billingType: "ONE_TIME",
    interval: null,
    priceBrl: 24.9,
    competitorPriceBrl: 45.9,
    competitorLabel: "Olho no Carro Essencial: R$ 45,90 · Carcheck: R$ 52,90",
    includedCompleteQueries: 0,
    includedEssentialQueries: 1,
    extraCompletePriceBrl: 54.9,
    monitoredPlatesLimit: 1,
    whiteLabelReports: false,
    bureauCostWorstCaseBrl: 6.25,
    bureauCostExpectedBrl: 4.5,
    bureauCostVolumeB2BBrl: 3.93,
    stripeFeePixBrl: 0.3,
    stripeFeeCardBrl: 1.38,
    netProfitWorstCaseCardBrl: 17.27,
    netProfitExpectedBrl: 20.1,
    netProfitVolumeB2BBrl: 20.67,
    netProfitRetentionMonthBrl: 24.6,
    features: [
      "BIN Nacional Oficial + Confirmação Chassi/Motor",
      "Roubo e Furto (ativo e histórico)",
      "Gravame (descubra se ainda está financiado)",
      "Renajud (bloqueios judiciais que impedem transferência)",
      "Tradução humana + Semáforo de Risco IA",
    ],
  },
  {
    code: "COMPLETE_1",
    name: "Dossiê Completo Avulso",
    badge: "Avulso · R$ 10 abaixo da Olho no Carro",
    tagline: "Consulta completa única com Pix instantâneo (sem renovação).",
    billingType: "ONE_TIME",
    interval: null,
    priceBrl: 54.9,
    competitorPriceBrl: 64.9,
    competitorLabel: "Olho no Carro: R$ 64,90 · AnyCar: R$ 59,90 · Carcheck: R$ 58,90",
    includedCompleteQueries: 1,
    includedEssentialQueries: 0,
    extraCompletePriceBrl: 54.9,
    monitoredPlatesLimit: 1,
    whiteLabelReports: false,
    bureauCostWorstCaseBrl: 28.0,
    bureauCostExpectedBrl: 21.0,
    bureauCostVolumeB2BBrl: 15.0,
    stripeFeePixBrl: 0.65,
    stripeFeeCardBrl: 2.58,
    netProfitWorstCaseCardBrl: 24.32,
    netProfitExpectedBrl: 33.25,
    netProfitVolumeB2BBrl: 39.25,
    netProfitRetentionMonthBrl: 54.25,
    features: [
      "Tudo da Checagem Jurídica + Leilão completo + Score de Leilão",
      "Indício de Sinistro / Batida / Perda Total",
      "Débitos, Multas e IPVA Estadual",
      "Histórico de Proprietários, KM e Anúncios anteriores",
      "PDF completo + Carta de Negociação pronta",
    ],
  },
];

export function getPlanByCode(code: string, customPlans?: ProductPlanSpec[]): ProductPlanSpec | undefined {
  const source = customPlans && customPlans.length > 0 ? customPlans : DEFAULT_PLANS;
  return source.find((p) => p.code === code);
}

export function calculateStripeFee(amountBrl: number, method: "pix" | "card"): number {
  if (amountBrl <= 0) return 0;
  if (method === "pix") {
    return Number((amountBrl * 0.0119).toFixed(2));
  }
  return Number((amountBrl * 0.0399 + 0.39).toFixed(2));
}

export interface AffiliateProgramConfig {
  defaultCommissionPct: number;
  defaultBuyerDiscountPct: number;
  pixRealHoldDays: number;
  cardRealHoldDays: number;
  displayBufferDays: number;
  stripeConnectEnabled: boolean;
}

export interface PartnerAffiliateLinks {
  insuranceCommission?: boolean;
  financingCommission?: boolean;
  insuranceUrl: string;
  insuranceLabel: string;
  debtsInstallmentUrl: string;
  debtsInstallmentLabel: string;
  financingUrl: string;
  financingLabel: string;
  inspectionUrl: string;
  inspectionLabel: string;
}

export const BRAZIL_BANKS = [
  "Nubank",
  "Itaú Unibanco",
  "Bradesco",
  "Banco do Brasil",
  "Caixa Econômica Federal",
  "Santander",
  "Banco Inter",
  "C6 Bank",
  "Mercado Pago",
  "PicPay",
  "PagBank (PagSeguro)",
  "BTG Pactual",
  "Sicoob",
  "Sicredi",
  "Neon",
  "Outro Banco",
] as const;

export const DEFAULT_AFFILIATE_CONFIG: AffiliateProgramConfig = {
  defaultCommissionPct: 20,
  defaultBuyerDiscountPct: 10,
  pixRealHoldDays: 10,
  cardRealHoldDays: 10,
  displayBufferDays: 2,
  stripeConnectEnabled: false,
};

export const DEFAULT_PARTNER_LINKS: PartnerAffiliateLinks = {
  insuranceUrl: "https://www.minutoseguros.com.br/seguro-auto/?utm_source=placalivre&placa={plate}",
  insuranceLabel: "Cotar Seguro Auto em 30s",
  debtsInstallmentUrl: "https://app.usezapay.com.br/area-logada/consultar-debitos?licensePlate={plate}&utm_source=placalivre",
  debtsInstallmentLabel: "Parcelar Multas e IPVA em 12x",
  financingUrl: "https://www.bv.com.br/financiamento/financiamento-de-veiculos?utm_source=placalivre",
  financingLabel: "Simular Financiamento com Menor Juro",
  inspectionUrl: "https://www.supervisao.com/?utm_source=placalivre&placa={plate}",
  inspectionLabel: "Agendar Vistoria Cautelar Presencial",
};

export const BUILT_IN_PROMO_COUPONS: Record<string, { discountPct: number; label: string }> = {
  VOLTA10: { discountPct: 10, label: "Cupom Resgate 10% OFF" },
  PRIMEIRA10: { discountPct: 10, label: "1ª Consulta 10% OFF" },
  PLACALIVRE10: { discountPct: 10, label: "Desconto Oficial 10% OFF" },
};

export function normalizeAffiliateCode(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 24);
}

export function addDaysIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  return next.toISOString();
}

/**
 * Calcula a data REAL de liberação (após a Stripe compensar na sua conta + hold anti-estorno)
 * e a data EXIBIDA ao afiliado (+2 dias de folga psicológica, para cair 2 dias ANTES do prazo
 * que ele vê no painel e gerar surpresa positiva + fidelização).
 */
export function calculateCommissionPayoutSchedule(input: {
  saleDate?: Date;
  paymentMethod: "pix" | "card";
  config?: Partial<AffiliateProgramConfig>;
}): {
  realHoldDays: number;
  displayBufferDays: number;
  displayTotalDays: number;
  realReleaseAt: string;
  displayedPayoutAt: string;
} {
  const base = input.saleDate || new Date();
  const cfg = { ...DEFAULT_AFFILIATE_CONFIG, ...(input.config || {}) };
  const realHoldDays = Math.max(
    1,
    input.paymentMethod === "pix" ? cfg.pixRealHoldDays : cfg.cardRealHoldDays
  );
  const displayBufferDays = Math.max(0, cfg.displayBufferDays);
  const displayTotalDays = realHoldDays + displayBufferDays;

  return {
    realHoldDays,
    displayBufferDays,
    displayTotalDays,
    realReleaseAt: addDaysIso(base, realHoldDays),
    displayedPayoutAt: addDaysIso(base, displayTotalDays),
  };
}

export function computeAffiliateSplit(input: {
  basePriceBrl: number;
  buyerDiscountPct?: number;
  commissionPct?: number;
  orderBumpBrl?: number;
}): {
  discountBrl: number;
  finalPriceBrl: number;
  commissionBrl: number;
  platformShareBrl: number;
  applicationFeePercent: number;
} {
  const discountPct = Math.min(35, Math.max(0, input.buyerDiscountPct || 0));
  const commissionPct = Math.min(50, Math.max(0, input.commissionPct || 0));
  const bump = Math.max(0, input.orderBumpBrl || 0);

  const subtotal = Number((input.basePriceBrl + bump).toFixed(2));
  const discountBrl = Number(((subtotal * discountPct) / 100).toFixed(2));
  const finalPriceBrl = Number(Math.max(5, subtotal - discountBrl).toFixed(2));
  const commissionBrl = Number(((finalPriceBrl * commissionPct) / 100).toFixed(2));
  const platformShareBrl = Number((finalPriceBrl - commissionBrl).toFixed(2));
  const applicationFeePercent = Number(Math.max(1, Math.min(99, 100 - commissionPct)).toFixed(2));

  return {
    discountBrl,
    finalPriceBrl,
    commissionBrl,
    platformShareBrl,
    applicationFeePercent,
  };
}

export function interpolatePartnerUrl(
  template: string,
  vars: { plate?: string; model?: string; fipe?: number; uf?: string }
): string {
  return template
    .replace(/\{plate\}/gi, encodeURIComponent(vars.plate || ""))
    .replace(/\{model\}/gi, encodeURIComponent(vars.model || ""))
    .replace(/\{fipe\}/gi, encodeURIComponent(vars.fipe ? String(vars.fipe) : ""))
    .replace(/\{uf\}/gi, encodeURIComponent(vars.uf || "SP"));
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { SaldoFontesCard } from "@/components/SaldoFontesCard";
import {
  ArrowsClockwise,
  CheckCircle,
  Copy,
  CurrencyCircleDollar,
  CursorClick,
  Database,
  GlobeHemisphereWest,
  Handshake,
  MapPin,
  Megaphone,
  QrCode,
  SlidersHorizontal,
  SpinnerGap,
  UsersThree,
  WarningOctagon,
  WhatsappLogo,
} from "@phosphor-icons/react";
import type { BureauUnitCostRow, ProductPlanSpec } from "@/data/plans-pricing";
import {
  DEFAULT_AFFILIATE_CONFIG,
  DEFAULT_PARTNER_LINKS,
  type AffiliateProgramConfig,
  type PartnerAffiliateLinks,
} from "@/lib/affiliates";
import type {
  StoredAffiliate,
  StoredAffiliateCommission,
  StoredAnalyticsEvent,
  StoredBureauAccount,
  StoredCartLead,
  StoredOrder,
  StoredSystemSettings,
  StoredVerifiedSeal,
  StoredVisitorSession,
} from "@/lib/store";

interface DashboardOverview {
  storageEngine: string;
  integrations: {
    bureaus: {
      apiPlacas: boolean;
      directData: boolean;
      anyCar: boolean;
      checktudo: boolean;
      gemini: boolean;
      stripe: boolean;
    };
    ai: {
      cloudflareLlama: boolean;
      groqLlama: boolean;
      gemini: boolean;
      customOpenAi: boolean;
      activeTextProvider: string;
      activeVisionProvider: string;
    };
  };
  kpis: {
    totalVisitors: number;
    freeVisitors: number;
    payingVisitors: number;
    totalRegisteredUsers: number;
    registeredOnlyFreeCount?: number;
    activeSubscribers: number;
    mrrBrl: number;
    grossRevenueBrl: number;
    stripeFeesBrl: number;
    bureauActualCostBrl: number;
    totalCacheSavedBrl: number;
    netProfitBrl: number;
    totalReports: number;
    cachedPlatesCount: number;
    cacheHitRatePct: number;
    affiliatesCount?: number;
    affiliateCommissionsPendingBrl?: number;
    cartLeadsCount?: number;
    partnerClicksCount?: number;
    verifiedSealsCount?: number;
  };
  visitors: StoredVisitorSession[];
  recentEvents: StoredAnalyticsEvent[];
  topCities: Array<{ city: string; region: string; visitors: number; paying: number; revenueBrl: number }>;
  topSources: Array<{ source: string; visitors: number; clicks: number; revenueBrl: number }>;
  topClicks: Array<{ label: string; target: string; count: number; path: string }>;
  orders: StoredOrder[];
  bureaus: StoredBureauAccount[];
  unitCosts: BureauUnitCostRow[];
  plans: ProductPlanSpec[];
  settings: StoredSystemSettings;
  cachedVehicles: Array<{
    plate: string;
    vehicle: string;
    uf?: string | null;
    hitCount: number;
    totalSavedBrl: number;
    hasPermanentRisk: boolean;
    mediumFetchedAt?: string | null;
    shortFetchedAt?: string | null;
  }>;
  syncLogs: Array<{ id: string; dataset: string; recordsImported: number; status: string; message: string; createdAt: string }>;
  affiliates: StoredAffiliate[];
  affiliateCommissions: StoredAffiliateCommission[];
  cartLeads: StoredCartLead[];
  partnerClickSummary: {
    insurance: number;
    debts: number;
    financing: number;
    inspection: number;
    total: number;
  };
  verifiedSeals: StoredVerifiedSeal[];
  registeredUsers?: Array<{
    id: string;
    name: string;
    email: string;
    planTier: string;
    subscriptionStatus: string;
    hasPaid: boolean;
    totalSpentBrl: number;
    ordersCount: number;
    lastProduct: string | null;
    credits: number;
    city: string;
    source: string;
    createdAt: string;
  }>;
}

type DashTab = "visao" | "visitantes" | "lucro" | "afiliados" | "leads_parceiros" | "cache_biros";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<DashTab>("visao");
  const [visitorFilter, setVisitorFilter] = useState<"ALL" | "FREE" | "PAID">("ALL");
  const [userFilter, setUserFilter] = useState<"ALL" | "ONLY_REGISTERED" | "PAID">("ALL");

  // Login inline para Admin
  const [email, setEmail] = useState("admin@placalivre.nexaclouds.online");
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState<string | null>(null);

  // Editor live de preços, TTL, Afiliados e Links de Parceiros (95% Grátis)
  const [editablePlans, setEditablePlans] = useState<ProductPlanSpec[]>([]);
  const [mediumTtlDays, setMediumTtlDays] = useState(21);
  const [shortTtlHours, setShortTtlHours] = useState(48);
  const [affConfig, setAffConfig] = useState<AffiliateProgramConfig>(DEFAULT_AFFILIATE_CONFIG);
  const [partnerLinks, setPartnerLinks] = useState<PartnerAffiliateLinks>(DEFAULT_PARTNER_LINKS);
  const [savingMsg, setSavingMsg] = useState<string | null>(null);
  const [copiedPixId, setCopiedPixId] = useState<string | null>(null);
  const [stripeDiag, setStripeDiag] = useState<string | null>(null);
  const [checkingStripe, setCheckingStripe] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard/overview");
      if (res.status === 403 || res.status === 401) {
        setUnauthorized(true);
        setData(null);
      } else if (res.ok) {
        const json = (await res.json()) as DashboardOverview;
        setUnauthorized(false);
        setData(json);
        setEditablePlans(json.plans);
        setMediumTtlDays(json.settings.cacheTtl.mediumTtlDays);
        setShortTtlHours(json.settings.cacheTtl.shortTtlHours);
        if (json.settings.affiliateConfig) setAffConfig(json.settings.affiliateConfig);
        if (json.settings.partnerLinks) setPartnerLinks(json.settings.partnerLinks);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginErr(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setLoginErr(json.error || "Credenciais inválidas.");
    } else {
      await loadDashboard();
    }
  }

  async function savePricingAndCache() {
    setSavingMsg("Salvando...");
    const res = await fetch("/api/dashboard/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_SETTINGS",
        plans: editablePlans,
        cacheTtl: { mediumTtlDays, shortTtlHours },
        affiliateConfig: affConfig,
        partnerLinks,
      }),
    });
    if (res.ok) {
      setSavingMsg("Configurações (preços, afiliados, parceiros e cache) salvas ao vivo!");
      await loadDashboard();
    } else {
      setSavingMsg("Erro ao salvar configurações.");
    }
    setTimeout(() => setSavingMsg(null), 3500);
  }

  async function markAffiliateCommissionPaid(commissionId: string, triggerStripeTransfer = false) {
    setSavingMsg("Registrando pagamento da comissão...");
    const res = await fetch("/api/affiliates/payout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commissionId, triggerStripeTransfer }),
    });
    if (res.ok) {
      setSavingMsg("Comissão marcada como paga (se antes do prazo exibido, aparece como 'Depositado antes do prazo!' para o afiliado)!");
      await loadDashboard();
    } else {
      setSavingMsg("Erro ao processar pagamento de comissão.");
    }
    setTimeout(() => setSavingMsg(null), 4000);
  }

  async function payAllForAffiliate(affiliateId: string) {
    setSavingMsg("Marcando todas as comissões deste afiliado como pagas via Pix...");
    const res = await fetch("/api/affiliates/payout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ affiliateId, payAllForAffiliate: true }),
    });
    if (res.ok) {
      setSavingMsg("Pix registrado como pago! O painel do afiliado já atualizou para 'Depositado antes do prazo!'.");
      await loadDashboard();
    } else {
      setSavingMsg("Erro ao registrar pagamento em lote.");
    }
    setTimeout(() => setSavingMsg(null), 4000);
  }

  async function runStripePixCheck() {
    setCheckingStripe(true);
    setStripeDiag(null);
    try {
      const res = await fetch("/api/dashboard/stripe-check");
      const json = (await res.json()) as {
        ok?: boolean;
        accountId?: string;
        country?: string;
        pixAvailable?: boolean;
        pixUpdateNote?: string;
        connectEnabled?: boolean;
        connectNote?: string;
        error?: string;
      };
      if (!json.ok) {
        setStripeDiag(json.error || "Não foi possível diagnosticar a Stripe.");
      } else {
        setStripeDiag(
          `Conta ${json.accountId} (${json.country}) · Pix: ${json.pixAvailable ? "ATIVO ✅" : "PENDENTE ⚠️"} (${json.pixUpdateNote}) · Connect: ${json.connectEnabled ? "ATIVO" : "DESLIGADO"} (${json.connectNote})`
        );
      }
    } catch {
      setStripeDiag("Erro de conexão ao verificar Stripe NOVA.");
    } finally {
      setCheckingStripe(false);
    }
  }

  async function updateBureauBalance(b: StoredBureauAccount, nextBalance: number) {
    await fetch("/api/dashboard/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_BUREAU",
        code: b.code,
        enabled: b.enabled,
        estimatedBalanceBrl: nextBalance,
        lowBalanceThresholdBrl: b.lowBalanceThresholdBrl,
        dailyLimitBrl: b.dailyLimitBrl,
      }),
    });
    await loadDashboard();
  }

  async function triggerCron(endpoint: string, label: string) {
    setSavingMsg(`Executando ${label}...`);
    await fetch(endpoint);
    await loadDashboard();
    setSavingMsg(`${label} concluído!`);
    setTimeout(() => setSavingMsg(null), 3000);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl p-12 text-center text-sm text-[#6B7280]">
        <SpinnerGap size={24} className="mx-auto mb-2 animate-spin text-[#059669]" />
        Carregando Dashboard Executivo PlacaLivre...
      </div>
    );
  }

  if (unauthorized || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
          <h1 className="font-display text-2xl font-extrabold text-[#0D1117]">
            Acesso ao /dashboard (Admin)
          </h1>
          <p className="mt-1 text-xs text-[#4B5563]">
            Entre com sua conta administradora para ver visitantes, cidades, cliques, receitas Stripe, custos de birôs e lucros por assinatura.
          </p>
          <form onSubmit={handleAdminLogin} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#374151]">E-mail Admin</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#374151]">Senha</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha (padrão local: PlacaLivre@2026)"
                className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
              />
            </div>
            {loginErr && <p className="text-xs font-bold text-[#DC2626]">{loginErr}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0D1117] py-3 text-sm font-bold text-white hover:bg-[#1F2937]"
            >
              Entrar no Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredVisitors = data.visitors.filter((v) => {
    if (visitorFilter === "FREE") return v.planStatus === "FREE" && v.totalPaidBrl === 0;
    if (visitorFilter === "PAID") return v.planStatus !== "FREE" || v.totalPaidBrl > 0;
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header Executivo */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E6EA] bg-[#0D1117] p-6 text-white">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded bg-[#059669]/25 px-2 py-0.5 font-mono font-bold text-[#34D399]">
              {data.storageEngine}
            </span>
            <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[#D1D5DB]">
              IA Texto: {data.integrations.ai.activeTextProvider}
            </span>
            <span
              className={`rounded px-2 py-0.5 font-mono font-bold ${
                data.integrations.bureaus.stripe
                  ? "bg-[#059669]/25 text-[#34D399]"
                  : "bg-[#D97706]/30 text-[#FBBF24]"
              }`}
            >
              Stripe: {data.integrations.bureaus.stripe ? "CONECTADA AO VIVO" : "MODO DEMO (cole STRIPE_SECRET_KEY)"}
            </span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-extrabold sm:text-3xl">
            Dashboard Executivo · Telemetria, Lucro & Cache
          </h1>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Quem entrou, onde clicou, de onde veio, cidade (Cloudflare), Free vs Pagante, lucro real por assinatura e economia do cache de 3 camadas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={checkingStripe}
            onClick={() => void runStripePixCheck()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#047857] disabled:opacity-60"
          >
            {checkingStripe ? <SpinnerGap size={15} className="animate-spin" /> : <CheckCircle size={15} weight="bold" />}
            Verificar / Ativar Pix Stripe
          </button>
          <button
            type="button"
            onClick={() => loadDashboard()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
          >
            <ArrowsClockwise size={15} weight="bold" /> Atualizar agora
          </button>
        </div>
      </div>

      {stripeDiag && (
        <div className="rounded-lg border border-[#059669] bg-[#ECFDF5] px-4 py-3 text-xs font-bold text-[#065F46]">
          {stripeDiag}
        </div>
      )}

      {savingMsg && (
        <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-sm font-semibold text-[#065F46]">
          {savingMsg}
        </div>
      )}

      {/* Abas do Dashboard */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E6EA] pb-3">
        {[
          { id: "visao", label: "Visão Geral & Financeiro", icon: CurrencyCircleDollar },
          { id: "visitantes", label: "Quem Entrou, Cliques & Cidades", icon: UsersThree },
          { id: "lucro", label: "Custo × Preço × Lucro", icon: SlidersHorizontal },
          { id: "afiliados", label: `Afiliados & Split Pix (${data.affiliates?.length || 0})`, icon: Handshake },
          { id: "leads_parceiros", label: `Leads & Monetização 95% (${data.cartLeads?.length || 0})`, icon: Megaphone },
          { id: "cache_biros", label: "Cache 3 Camadas, Birôs & Crons", icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as DashTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition sm:text-sm ${
                active
                  ? "bg-[#059669] text-white"
                  : "border border-[#E2E6EA] bg-white text-[#374151] hover:border-[#0D1117]"
              }`}
            >
              <Icon size={17} weight="bold" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ABA 1: VISÃO GERAL */}
      {tab === "visao" && (
        <div className="space-y-6">
          <SaldoFontesCard />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <div className="text-xs font-semibold text-[#6B7280]">Visitantes Rastreados</div>
              <div className="mt-1 font-mono text-3xl font-extrabold text-[#0D1117]">
                {data.kpis.totalVisitors}
              </div>
              <div className="mt-1 text-xs text-[#4B5563]">
                {data.kpis.freeVisitors} Free ·{" "}
                <strong className="text-[#D97706]">
                  {data.kpis.registeredOnlyFreeCount ?? 0} Só Cadastrados
                </strong>{" "}
                · <strong className="text-[#059669]">{data.kpis.payingVisitors} Pagantes</strong>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <div className="text-xs font-semibold text-[#6B7280]">Assinantes Ativos · MRR</div>
              <div className="mt-1 font-mono text-3xl font-extrabold text-[#059669]">
                R$ {data.kpis.mrrBrl.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </div>
              <div className="mt-1 text-xs text-[#4B5563]">
                {data.kpis.activeSubscribers} assinante(s) recorrente(s)
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <div className="text-xs font-semibold text-[#6B7280]">Lucro Líquido Real</div>
              <div className="mt-1 font-mono text-3xl font-extrabold text-[#0D1117]">
                R$ {data.kpis.netProfitBrl.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </div>
              <div className="mt-1 text-xs text-[#4B5563]">
                Bruto R$ {data.kpis.grossRevenueBrl.toFixed(2)} − Birôs R$ {data.kpis.bureauActualCostBrl.toFixed(2)} − Stripe R$ {data.kpis.stripeFeesBrl.toFixed(2)}
              </div>
            </div>

            <div className="rounded-xl border border-[#059669] bg-[#ECFDF5] p-5">
              <div className="text-xs font-bold text-[#065F46]">Economia Gerada pelo Cache</div>
              <div className="mt-1 font-mono text-3xl font-extrabold text-[#047857]">
                R$ {data.kpis.totalCacheSavedBrl.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </div>
              <div className="mt-1 text-xs text-[#065F46]">
                {data.kpis.cachedPlatesCount} placas salvas · {data.kpis.cacheHitRatePct}% Cache Hit
              </div>
            </div>
          </div>

          {/* Resumo Rápido de Pedidos Pagos */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Últimos Pagamentos & Assinaturas Stripe ({data.orders.length})
            </h2>
            {data.orders.length === 0 ? (
              <p className="mt-3 text-sm text-[#6B7280]">
                Nenhum pagamento registrado ainda. Teste o fluxo em /planos para ver aparecer aqui em tempo real!
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                    <tr>
                      <th className="py-2 pr-3">Data</th>
                      <th className="py-2 pr-3">Cliente</th>
                      <th className="py-2 pr-3">Produto / Assinatura</th>
                      <th className="py-2 pr-3">Cidade / Origem</th>
                      <th className="py-2 pr-3">Valor</th>
                      <th className="py-2 pr-3">Taxa Stripe</th>
                      <th className="py-2 pr-3">Lucro Est.</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {data.orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 pr-3 font-mono">{new Date(o.createdAt).toLocaleString("pt-BR")}</td>
                        <td className="py-2.5 pr-3">{o.customerEmail || o.visitorId || "Visitante"}</td>
                        <td className="py-2.5 pr-3 font-semibold text-[#0D1117]">
                          {o.productName} {o.plate ? `(${o.plate})` : ""}
                        </td>
                        <td className="py-2.5 pr-3">{o.city || "--"} · {o.utmSource || "Direto"}</td>
                        <td className="py-2.5 pr-3 font-mono font-bold">R$ {o.amountBrl.toFixed(2)}</td>
                        <td className="py-2.5 pr-3 font-mono text-[#6B7280]">R$ {o.stripeFeeBrl.toFixed(2)}</td>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#059669]">R$ {o.netProfitBrl.toFixed(2)}</td>
                        <td className="py-2.5">
                          <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${o.status === "FULFILLED" ? "bg-[#ECFDF5] text-[#047857]" : "bg-[#FFFBEB] text-[#92400E]"}`}>
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA 2: QUEM ENTROU, ONDE CLICOU, DE ONDE VEIO, QUAL CIDADE, FREE VS PAGO */}
      {tab === "visitantes" && (
        <div className="space-y-6">
          {/* 3 Rankings: Cidades, Origens, Cliques */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-display text-base font-bold text-[#0D1117]">
                <MapPin size={18} weight="bold" className="text-[#059669]" />
                Cidades de Origem (Cloudflare Geo)
              </div>
              <div className="space-y-2 text-xs">
                {data.topCities.length === 0 && <p className="text-[#6B7280]">Navegue pelo site para popular ao vivo.</p>}
                {data.topCities.map((c, i) => (
                  <div key={i} className="flex items-center justify-between border-b border-[#F3F4F6] pb-1.5">
                    <span className="font-semibold text-[#0D1117]">
                      {c.city} ({c.region})
                    </span>
                    <span className="font-mono text-[#4B5563]">
                      {c.visitors} vis. · <strong className="text-[#059669]">{c.paying} pago</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-display text-base font-bold text-[#0D1117]">
                <GlobeHemisphereWest size={18} weight="bold" className="text-[#059669]" />
                De Onde Vieram (UTM / Referrer)
              </div>
              <div className="space-y-2 text-xs">
                {data.topSources.length === 0 && <p className="text-[#6B7280]">Nenhuma origem registrada ainda.</p>}
                {data.topSources.map((s, i) => (
                  <div key={i} className="flex items-center justify-between border-b border-[#F3F4F6] pb-1.5">
                    <span className="font-semibold text-[#0D1117]">{s.source}</span>
                    <span className="font-mono text-[#4B5563]">
                      {s.visitors} vis. · R$ {s.revenueBrl.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <div className="mb-3 flex items-center gap-2 font-display text-base font-bold text-[#0D1117]">
                <CursorClick size={18} weight="bold" className="text-[#059669]" />
                Onde Mais Clicaram (Heatmap de Cliques)
              </div>
              <div className="space-y-2 text-xs">
                {data.topClicks.length === 0 && <p className="text-[#6B7280]">Clique em botões para testar o rastreio.</p>}
                {data.topClicks.slice(0, 10).map((c, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 border-b border-[#F3F4F6] pb-1.5">
                    <span className="truncate font-medium text-[#0D1117]" title={c.label}>
                      {c.label}
                    </span>
                    <span className="shrink-0 font-mono font-bold text-[#059669]">{c.count}×</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Tabela Exclusiva: QUEM SÓ SE CADASTROU (NÃO PAGOU) vs QUEM PAGOU / ASSINOU */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0D1117]">
                  Contas Cadastradas — Quem Só Se Cadastrou vs Quem Pagou ({data.registeredUsers?.length || 0})
                </h2>
                <p className="text-xs text-[#4B5563]">
                  Veja quem criou conta grátis e ainda não assinou (oportunidade quente de conversão!) vs quem já pagou ou assinou.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "ALL", label: `Todos (${data.registeredUsers?.length || 0})` },
                  {
                    id: "ONLY_REGISTERED",
                    label: `Só Se Cadastrou · Não Pagou (${(data.registeredUsers || []).filter((u) => !u.hasPaid).length})`,
                  },
                  {
                    id: "PAID",
                    label: `Pagantes / Assinantes (${(data.registeredUsers || []).filter((u) => u.hasPaid).length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() =>
                      setUserFilter(f.id as "ALL" | "ONLY_REGISTERED" | "PAID")
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      userFilter === f.id
                        ? "bg-[#059669] text-white"
                        : "border border-[#E2E6EA] bg-white text-[#374151]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {(data.registeredUsers?.length || 0) === 0 ? (
              <p className="mt-4 text-xs text-[#6B7280]">
                Nenhuma conta de usuário cadastrada ainda. Assim que alguém criar conta em /minha-conta ou assinar, aparece aqui separado entre &ldquo;Só Cadastrou&rdquo; e &ldquo;Pagou&rdquo;.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                    <tr>
                      <th className="py-2 pr-3">Nome / E-mail</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Cidade / Origem</th>
                      <th className="py-2 pr-3">Plano / Último Produto</th>
                      <th className="py-2 pr-3">Total Pago</th>
                      <th className="py-2">Cadastro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {(data.registeredUsers || [])
                      .filter((u) => {
                        if (userFilter === "ONLY_REGISTERED") return !u.hasPaid;
                        if (userFilter === "PAID") return u.hasPaid;
                        return true;
                      })
                      .map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-3">
                            <div className="font-bold text-[#0D1117]">{u.name}</div>
                            <div className="font-mono text-[11px] text-[#6B7280]">{u.email}</div>
                          </td>
                          <td className="py-2.5 pr-3">
                            {u.hasPaid ? (
                              <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#047857]">
                                PAGANTE ({u.ordersCount}×)
                              </span>
                            ) : (
                              <span className="rounded bg-[#FFFBEB] px-2 py-0.5 font-mono text-[10px] font-bold text-[#B45309]">
                                SÓ CADASTROU (FREE)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">
                            {u.city} · <span className="text-[#6B7280]">{u.source}</span>
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="font-semibold text-[#0D1117]">{u.planTier}</span>
                            {u.lastProduct && (
                              <div className="text-[11px] text-[#6B7280]">{u.lastProduct}</div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-mono font-bold text-[#059669]">
                            R$ {u.totalSpentBrl.toFixed(2)}
                          </td>
                          <td className="py-2.5 font-mono text-[#6B7280]">
                            {new Date(u.createdAt).toLocaleString("pt-BR")}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Tabela Completa: Quem Entrou (Free vs Pagante + O que Pagou) */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-[#0D1117]">
                Quem Entrou no Site ({filteredVisitors.length})
              </h2>
              <div className="flex gap-1.5">
                {[
                  { id: "ALL", label: "Todos" },
                  { id: "FREE", label: "Só Free" },
                  { id: "PAID", label: "Só Pagantes / Assinantes" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setVisitorFilter(f.id as "ALL" | "FREE" | "PAID")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      visitorFilter === f.id
                        ? "bg-[#0D1117] text-white"
                        : "border border-[#E2E6EA] bg-white text-[#374151]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                  <tr>
                    <th className="py-2 pr-3">Quem</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">O que Pagou</th>
                    <th className="py-2 pr-3">Cidade / UF</th>
                    <th className="py-2 pr-3">De Onde Veio</th>
                    <th className="py-2 pr-3">Dispositivo</th>
                    <th className="py-2 pr-3">Páginas / Cliques</th>
                    <th className="py-2">Última Página</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {filteredVisitors.map((v) => {
                    const isPaid = v.planStatus !== "FREE" || v.totalPaidBrl > 0;
                    return (
                      <tr key={v.visitorId}>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-[#0D1117]">
                            {v.userName || v.userEmail || `Visitante ${v.visitorId.slice(-6)}`}
                          </div>
                          {v.userEmail && <div className="text-[11px] text-[#6B7280]">{v.userEmail}</div>}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              isPaid ? "bg-[#ECFDF5] text-[#047857]" : "bg-[#F3F4F6] text-[#4B5563]"
                            }`}
                          >
                            {isPaid ? v.planStatus : "FREE"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#059669]">
                          {v.totalPaidBrl > 0
                            ? `R$ ${v.totalPaidBrl.toFixed(2)} (${v.lastProduct || "Pago"})`
                            : "R$ 0,00"}
                        </td>
                        <td className="py-2.5 pr-3">{v.city} ({v.region})</td>
                        <td className="py-2.5 pr-3">{v.utmSource || v.referrer}</td>
                        <td className="py-2.5 pr-3">{v.deviceType} · {v.browser}</td>
                        <td className="py-2.5 pr-3 font-mono">{v.pageViews} pv · {v.clicksCount} cliques</td>
                        <td className="py-2.5 font-mono text-[#4B5563]">{v.lastPath}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Feed ao Vivo de Cliques & Ações */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Feed em Tempo Real de Cliques e Ações ({data.recentEvents.length})
            </h2>
            <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto text-xs">
              {data.recentEvents.slice(0, 60).map((e) => (
                <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F6F7F8] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#0D1117] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {e.eventType}
                    </span>
                    <span className="font-semibold text-[#0D1117]">{e.label}</span>
                    {e.plate && <span className="font-mono font-bold text-[#059669]">[{e.plate}]</span>}
                  </div>
                  <div className="font-mono text-[11px] text-[#6B7280]">
                    {e.city} · {e.path} · {new Date(e.createdAt).toLocaleTimeString("pt-BR")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ABA 3: TABELA COMPLETA DE CUSTO × PREÇO × LUCRO POR ASSINATURA E PRODUTO */}
      {tab === "lucro" && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0D1117]">
                  Tabela Financeira: Custo Real × Preço Cobrado × Seu Lucro por Produto e Assinatura
                </h2>
                <p className="mt-1 text-xs text-[#4B5563]">
                  Todos os planos abaixo dão lucro garantido mesmo no pior cenário (100% de uso no Dia 1 sem cache). Edite os preços ao vivo:
                </p>
              </div>
              <button
                type="button"
                onClick={savePricingAndCache}
                className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
              >
                Salvar Preços & Margens
              </button>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b-2 border-[#0D1117] text-[#374151]">
                  <tr>
                    <th className="py-2.5 pr-3">Produto / Assinatura</th>
                    <th className="py-2.5 pr-3">Preço Cobrado (Editável)</th>
                    <th className="py-2.5 pr-3">Concorrência</th>
                    <th className="py-2.5 pr-3">Custo Birô (Pior Caso / Esperado / B2B)</th>
                    <th className="py-2.5 pr-3">Taxa Stripe (Pix / Cartão)</th>
                    <th className="py-2.5 pr-3">Lucro Pior Caso</th>
                    <th className="py-2.5 pr-3">Lucro Esperado c/ Cache</th>
                    <th className="py-2">Lucro Mês Retenção</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EA]">
                  {editablePlans.map((p, idx) => {
                    const cardFee = p.priceBrl > 0 ? Number((p.priceBrl * 0.0399 + 0.39).toFixed(2)) : 0;
                    const pixFee = p.priceBrl > 0 ? Number((p.priceBrl * 0.0119).toFixed(2)) : 0;
                    const worstProfit = Number((p.priceBrl - p.bureauCostWorstCaseBrl - cardFee).toFixed(2));
                    const expectedProfit = Number((p.priceBrl - p.bureauCostExpectedBrl - (p.billingType === "ONE_TIME" ? pixFee : cardFee)).toFixed(2));
                    const retentionProfit = Number((p.priceBrl - cardFee).toFixed(2));

                    return (
                      <tr key={p.code} className={p.highlighted ? "bg-[#ECFDF5]/50" : ""}>
                        <td className="py-3 pr-3">
                          <div className="font-bold text-[#0D1117]">{p.name}</div>
                          <div className="text-[11px] text-[#6B7280]">
                            {p.billingType === "SUBSCRIPTION"
                              ? `Assinatura (${p.interval === "year" ? "Anual" : "Mensal"}) · ${p.includedCompleteQueries} comp + ${p.includedEssentialQueries} jur`
                              : p.billingType === "ONE_TIME"
                                ? "Compra Avulsa"
                                : "Camada Grátis (Motor 1M)"}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <input
                            type="number"
                            step="0.10"
                            value={p.priceBrl}
                            onChange={(e) => {
                              const next = Number(e.target.value) || 0;
                              setEditablePlans((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, priceBrl: next } : item))
                              );
                            }}
                            className="font-mono w-24 rounded border border-[#D1D5DB] bg-white px-2 py-1 text-xs font-bold text-[#0D1117]"
                          />
                        </td>
                        <td className="py-3 pr-3 text-[#6B7280]">{p.competitorLabel}</td>
                        <td className="py-3 pr-3 font-mono">
                          R$ {p.bureauCostWorstCaseBrl.toFixed(2)} /{" "}
                          <strong className="text-[#0D1117]">R$ {p.bureauCostExpectedBrl.toFixed(2)}</strong> /{" "}
                          <span className="text-[#059669]">R$ {p.bureauCostVolumeB2BBrl.toFixed(2)}</span>
                        </td>
                        <td className="py-3 pr-3 font-mono text-[#6B7280]">
                          R$ {pixFee.toFixed(2)} / R$ {cardFee.toFixed(2)}
                        </td>
                        <td className={`py-3 pr-3 font-mono font-bold ${worstProfit >= 0 ? "text-[#047857]" : "text-[#DC2626]"}`}>
                          R$ {worstProfit.toFixed(2)}
                        </td>
                        <td className="py-3 pr-3 font-mono text-sm font-extrabold text-[#059669]">
                          R$ {expectedProfit.toFixed(2)}
                        </td>
                        <td className="py-3 font-mono font-bold text-[#0D1117]">
                          {p.billingType === "SUBSCRIPTION" ? `R$ ${retentionProfit.toFixed(2)} (95%)` : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tabela de Custo Unitário por Módulo de Birô */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Custo Unitário de Cada Módulo de Consulta no Brasil (Sem Cache vs Cache)
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                  <tr>
                    <th className="py-2 pr-3">Módulo</th>
                    <th className="py-2 pr-3">Camada Cache</th>
                    <th className="py-2 pr-3">Custo Avulso (Início)</th>
                    <th className="py-2 pr-3">Custo Volume B2B</th>
                    <th className="py-2 pr-3">Fornecedores</th>
                    <th className="py-2">Observação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {data.unitCosts.map((row) => (
                    <tr key={row.module}>
                      <td className="py-2.5 pr-3 font-semibold text-[#0D1117]">{row.label}</td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#047857]">
                          {row.cacheLayer}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold">R$ {row.retailApiCostBrl.toFixed(2)}</td>
                      <td className="py-2.5 pr-3 font-mono text-[#059669]">R$ {row.volumeB2BCostBrl.toFixed(2)}</td>
                      <td className="py-2.5 pr-3 text-[#4B5563]">{row.providers}</td>
                      <td className="py-2.5 text-[#6B7280]">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ABA 4: AFILIADOS & CONTAS A PAGAR VIA PIX (10 DIAS REAIS / 12 DIAS EXIBIDOS) */}
      {tab === "afiliados" && (() => {
        const allComms = data.affiliateCommissions || [];
        const readyNowBrl = allComms
          .filter((c) => c.status === "READY_TO_PAY")
          .reduce((acc, c) => acc + c.commissionBrl, 0);
        const scheduledBrl = allComms
          .filter((c) => c.status === "PENDING_CLEARANCE")
          .reduce((acc, c) => acc + c.commissionBrl, 0);
        const paidTotalBrl = allComms
          .filter((c) => c.status === "PAID" || c.status === "PAID_EARLY")
          .reduce((acc, c) => acc + c.commissionBrl, 0);

        // Agrupa quanto de Pix o Admin precisa fazer para cada afiliado
        const payoutSummaries = (data.affiliates || [])
          .map((aff) => {
            const pendingComms = allComms.filter(
              (c) =>
                c.affiliateId === aff.id &&
                (c.status === "READY_TO_PAY" || c.status === "PENDING_CLEARANCE")
            );
            const readyComms = pendingComms.filter((c) => c.status === "READY_TO_PAY");
            const readyBrl = Number(
              readyComms.reduce((acc, c) => acc + c.commissionBrl, 0).toFixed(2)
            );
            const totalPendingBrl = Number(
              pendingComms.reduce((acc, c) => acc + c.commissionBrl, 0).toFixed(2)
            );
            const nextReal = pendingComms
              .map((c) => c.realReleaseAt)
              .sort()[0] || null;
            const nextDisplayed = pendingComms
              .map((c) => c.displayedPayoutAt)
              .sort()[0] || null;
            return {
              aff,
              pendingCount: pendingComms.length,
              readyBrl,
              totalPendingBrl,
              nextReal,
              nextDisplayed,
            };
          })
          .filter((row) => row.totalPendingBrl > 0)
          .sort((a, b) => b.readyBrl - a.readyBrl || b.totalPendingBrl - a.totalPendingBrl);

        return (
        <div className="space-y-6">
          {/* 4 Cards Financeiros do Contas a Pagar Pix */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border-2 border-[#DC2626] bg-[#FEF2F2] p-4">
              <div className="text-xs font-bold text-[#991B1B]">Pix Liberado p/ Pagar HOJE</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#DC2626]">
                R$ {readyNowBrl.toFixed(2).replace(".", ",")}
              </div>
              <div className="mt-0.5 text-[11px] text-[#991B1B]">Já completou {affConfig.pixRealHoldDays} dias</div>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
              <div className="text-xs font-bold text-[#92400E]">Agendado (Próximos Dias)</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#B45309]">
                R$ {scheduledBrl.toFixed(2).replace(".", ",")}
              </div>
              <div className="mt-0.5 text-[11px] text-[#92400E]">Aguardando prazo real de {affConfig.pixRealHoldDays} dias</div>
            </div>
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
              <div className="text-xs font-bold text-[#065F46]">Total Já Pago em Pix</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#059669]">
                R$ {paidTotalBrl.toFixed(2).replace(".", ",")}
              </div>
              <div className="mt-0.5 text-[11px] text-[#065F46]">Repasses concluídos</div>
            </div>
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-4">
              <div className="text-xs font-semibold text-[#6B7280]">Afiliados Cadastrados</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#0D1117]">
                {data.affiliates?.length || 0}
              </div>
              <div className="mt-0.5 text-[11px] text-[#6B7280]">Com nome, banco e Pix salvos</div>
            </div>
          </div>

          {/* PAINEL PRINCIPAL: CONTAS A PAGAR — QUANTO DE PIX FAZER PRA CADA AFILIADO */}
          <div className="rounded-xl border-2 border-[#0D1117] bg-white p-6">
            <h2 className="font-display text-lg font-extrabold text-[#0D1117]">
              Contas a Pagar — Quem Pagar no Pix (Nome, Banco, Chave, Valor e Data)
            </h2>
            <p className="mt-1 text-xs text-[#4B5563]">
              Tudo pronto para você abrir o app do seu banco e fazer o Pix sem errar: nome do titular, banco, chave Pix, valor exato, data real ({affConfig.pixRealHoldDays}d) e data que o afiliado está vendo ({affConfig.pixRealHoldDays + affConfig.displayBufferDays}d).
            </p>
            {payoutSummaries.length === 0 ? (
              <div className="mt-4 rounded-lg bg-[#F6F7F8] p-4 text-xs text-[#6B7280]">
                Nenhum Pix pendente para afiliados no momento. Assim que houver venda por link <code className="font-mono">?ref=CODIGO</code>, o valor a pagar + banco + chave Pix do afiliado aparecem aqui automaticamente!
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                    <tr>
                      <th className="py-2 pr-3">Titular / Afiliado</th>
                      <th className="py-2 pr-3">Banco &amp; Chave Pix</th>
                      <th className="py-2 pr-3">Valor Exato do Pix</th>
                      <th className="py-2 pr-3">Data Real ({affConfig.pixRealHoldDays}d)</th>
                      <th className="py-2 pr-3">Afiliado Vê ({affConfig.pixRealHoldDays + affConfig.displayBufferDays}d)</th>
                      <th className="py-2">Ações Rápidas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {payoutSummaries.map(({ aff, pendingCount, readyBrl, totalPendingBrl, nextReal, nextDisplayed }) => {
                      const waNotify = `Oi ${aff.name}! Acabei de transferir seu Pix de R$ ${totalPendingBrl.toFixed(2).replace(".", ",")} para sua conta ${aff.bankName} referente às suas ${pendingCount} venda(s) no PlacaLivre — caiu antes do prazo! Obrigado pela parceria!`;
                      return (
                        <tr key={aff.id} className={readyBrl > 0 ? "bg-[#FEF2F2]/60" : ""}>
                          <td className="py-3 pr-3">
                            <div className="font-bold text-[#0D1117]">{aff.pixHolderName || aff.name}</div>
                            <div className="font-mono text-[11px] text-[#059669]">
                              Código: {aff.code} · {pendingCount} venda(s)
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-bold text-[#0D1117]">{aff.bankName || "Banco não informado"}</div>
                            <div className="font-mono text-[11px] text-[#374151]">
                              {aff.pixKeyType}: <strong>{aff.pixKey}</strong>
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-mono text-base font-extrabold text-[#059669]">
                              R$ {totalPendingBrl.toFixed(2).replace(".", ",")}
                            </div>
                            {readyBrl > 0 && (
                              <span className="rounded bg-[#DC2626] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                                PAGAR HOJE: R$ {readyBrl.toFixed(2).replace(".", ",")}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-3 font-mono font-bold text-[#0D1117]">
                            {nextReal ? new Date(nextReal).toLocaleDateString("pt-BR") : "--"}
                          </td>
                          <td className="py-3 pr-3 font-mono text-[#B45309]">
                            {nextDisplayed ? new Date(nextDisplayed).toLocaleDateString("pt-BR") : "--"}
                          </td>
                          <td className="py-3">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard.writeText(aff.pixKey);
                                  setCopiedPixId(`sum_${aff.id}`);
                                  setTimeout(() => setCopiedPixId(null), 1800);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-[#0D1117] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0D1117]"
                              >
                                <Copy size={12} />
                                {copiedPixId === `sum_${aff.id}` ? "Chave Copiada!" : "Copiar Pix"}
                              </button>
                              <button
                                type="button"
                                onClick={() => void payAllForAffiliate(aff.id)}
                                className="rounded bg-[#059669] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#047857]"
                              >
                                Marcar Pix Pago
                              </button>
                              {aff.whatsapp && (
                                <a
                                  href={`https://wa.me/55${aff.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(waNotify)}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded bg-[#0D1117] px-2 py-1 text-[11px] font-bold text-white"
                                >
                                  <WhatsappLogo size={12} weight="fill" className="text-[#34D399]" />
                                  Avisar WA
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0D1117]">
                  Regras de Comissão, Hold de Segurança &amp; Buffer de Felicidade (+2 dias)
                </h2>
                <p className="text-xs text-[#4B5563]">
                  Você define quando realmente libera (após o dinheiro cair na Stripe) e quantos dias extras exibir no painel do afiliado — para o dinheiro cair <strong>antes do prazo</strong> e surpreender quem divulga!
                </p>
              </div>
              <button
                type="button"
                onClick={savePricingAndCache}
                className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
              >
                Salvar Regras de Afiliados
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#374151]">Comissão Padrão (%)</label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={affConfig.defaultCommissionPct}
                  onChange={(e) =>
                    setAffConfig((p) => ({ ...p, defaultCommissionPct: Number(e.target.value) || 20 }))
                  }
                  className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#374151]">Desconto Cupom (%)</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={affConfig.defaultBuyerDiscountPct}
                  onChange={(e) =>
                    setAffConfig((p) => ({ ...p, defaultBuyerDiscountPct: Number(e.target.value) || 10 }))
                  }
                  className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#374151]">Hold Real Pix (dias)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={affConfig.pixRealHoldDays}
                  onChange={(e) =>
                    setAffConfig((p) => ({ ...p, pixRealHoldDays: Number(e.target.value) || 5 }))
                  }
                  className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#374151]">Hold Real Cartão (dias)</label>
                <input
                  type="number"
                  min={2}
                  max={45}
                  value={affConfig.cardRealHoldDays}
                  onChange={(e) =>
                    setAffConfig((p) => ({ ...p, cardRealHoldDays: Number(e.target.value) || 15 }))
                  }
                  className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold"
                />
              </div>
              <div className="rounded-lg border border-[#059669] bg-[#ECFDF5] p-2">
                <label className="mb-1 block text-[11px] font-bold text-[#065F46]">
                  Buffer Exibido (+dias)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={affConfig.displayBufferDays}
                  onChange={(e) =>
                    setAffConfig((p) => ({ ...p, displayBufferDays: Number(e.target.value) || 2 }))
                  }
                  className="font-mono w-full rounded-lg border border-[#059669] bg-white px-3 py-1.5 text-sm font-extrabold text-[#047857]"
                />
              </div>
            </div>
          </div>

          {/* Fila de Comissões a Pagar (Mostra Data REAL vs Data EXIBIDA +2 dias) */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Fila de Comissões &amp; Repasses ({data.affiliateCommissions?.length || 0})
            </h2>
            <p className="mt-1 text-xs text-[#4B5563]">
              Quando você paga na <strong>Data Real</strong> (2 dias antes da <strong>Data Exibida ao Afiliado</strong>), o painel dele mostra automaticamente <em>&ldquo;Depositado antes do prazo!&rdquo;</em>.
            </p>
            {(data.affiliateCommissions?.length || 0) === 0 ? (
              <p className="mt-4 text-xs text-[#6B7280]">
                Nenhuma venda de afiliado registrada ainda. Divulgue <strong className="font-mono">/afiliados</strong> para mecânicos, despachantes e canais automotivos!
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                    <tr>
                      <th className="py-2 pr-3">Afiliado</th>
                      <th className="py-2 pr-3">Produto</th>
                      <th className="py-2 pr-3">Comissão</th>
                      <th className="py-2 pr-3">Data Real (Você)</th>
                      <th className="py-2 pr-3">Exibida (+{affConfig.displayBufferDays}d)</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {data.affiliateCommissions.map((c) => {
                      const aff = data.affiliates.find((a) => a.id === c.affiliateId);
                      return (
                        <tr key={c.id}>
                          <td className="py-2.5 pr-3">
                            <div className="font-mono font-bold text-[#0D1117]">{c.affiliateCode}</div>
                            {aff && (
                              <div className="text-[10px] text-[#6B7280]">
                                <strong>{aff.pixHolderName || aff.name}</strong> · {aff.bankName || "Banco N/I"}
                                <div className="font-mono">Pix ({aff.pixKeyType}): {aff.pixKey}</div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">{c.productName}</td>
                          <td className="py-2.5 pr-3 font-mono font-bold text-[#059669]">
                            R$ {c.commissionBrl.toFixed(2)}
                          </td>
                          <td className="py-2.5 pr-3 font-mono font-bold text-[#0D1117]">
                            {new Date(c.realReleaseAt).toLocaleDateString("pt-BR")}
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-[#B45309]">
                            {new Date(c.displayedPayoutAt).toLocaleDateString("pt-BR")}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="rounded bg-[#F3F4F6] px-2 py-0.5 font-mono text-[10px] font-bold">
                              {c.status}
                            </span>
                          </td>
                          <td className="py-2.5">
                            <div className="flex flex-wrap gap-1.5">
                              {aff && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard.writeText(aff.pixKey);
                                    setCopiedPixId(c.id);
                                    setTimeout(() => setCopiedPixId(null), 1800);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-[#D1D5DB] px-2 py-1 text-[11px] font-bold hover:border-[#0D1117]"
                                >
                                  <Copy size={12} />
                                  {copiedPixId === c.id ? "Copiado!" : "Pix"}
                                </button>
                              )}
                              {c.status !== "PAID" && c.status !== "PAID_EARLY" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void markAffiliateCommissionPaid(
                                      c.id,
                                      Boolean(aff?.stripeConnectOnboarded)
                                    )
                                  }
                                  className="rounded bg-[#059669] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#047857]"
                                >
                                  Marcar Pago
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Lista de Afiliados Cadastrados */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Afiliados Cadastrados ({data.affiliates?.length || 0})
            </h2>
            {(data.affiliates?.length || 0) === 0 ? (
              <p className="mt-3 text-xs text-[#6B7280]">Nenhum afiliado cadastrado ainda.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                    <tr>
                      <th className="py-2 pr-3">Código</th>
                      <th className="py-2 pr-3">Parceiro</th>
                      <th className="py-2 pr-3">Chave Pix / Connect</th>
                      <th className="py-2 pr-3">Cliques / Vendas</th>
                      <th className="py-2 pr-3">Gerado</th>
                      <th className="py-2">Comissão Total / Paga</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {data.affiliates.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#059669]">{a.code}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-[#0D1117]">{a.name}</div>
                          <div className="text-[11px] text-[#6B7280]">{a.email}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px]">
                          <div className="font-sans font-bold text-[#0D1117]">
                            {a.pixHolderName || a.name} · {a.bankName || "Banco N/I"}
                          </div>
                          <div>{a.pixKeyType}: {a.pixKey}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          {a.clicksCount} cliques · <strong>{a.salesCount} vendas</strong>
                        </td>
                        <td className="py-2.5 pr-3 font-mono">R$ {a.totalRevenueGeneratedBrl.toFixed(2)}</td>
                        <td className="py-2.5 font-mono">
                          <strong className="text-[#059669]">R$ {a.totalEarnedBrl.toFixed(2)}</strong> / Pago R$ {a.totalPaidOutBrl.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* ABA 5: LEADS DE RECUPERAÇÃO, MONETIZAÇÃO 95% GRÁTIS E SELOS QR */}
      {tab === "leads_parceiros" && (
        <div className="space-y-6">
          {/* Links de Afiliados nos 95% Usuários Gratuitos */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0D1117]">
                  Monetização dos 95% Usuários Gratuitos (Links de Parceiros Afiliados)
                </h2>
                <p className="text-xs text-[#4B5563]">
                  Cole seus links de afiliado (use <code className="font-mono">{`{plate}`}</code> para preencher a placa automaticamente). Cliques totais:{" "}
                  <strong>{data.partnerClickSummary?.total || 0}</strong> (Seguro: {data.partnerClickSummary?.insurance || 0} · Multas/Zapay: {data.partnerClickSummary?.debts || 0} · Financiamento: {data.partnerClickSummary?.financing || 0} · Vistoria: {data.partnerClickSummary?.inspection || 0}).
                </p>
              </div>
              <button
                type="button"
                onClick={savePricingAndCache}
                className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
              >
                Salvar Links de Parceiros
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">
                  URL Afiliado · Seguro Auto (Cliques: {data.partnerClickSummary?.insurance || 0})
                </label>
                <input
                  value={partnerLinks.insuranceUrl}
                  onChange={(e) => setPartnerLinks((p) => ({ ...p, insuranceUrl: e.target.value }))}
                  className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">
                  URL Afiliado · Parcelar Multas/IPVA Zapay (Cliques: {data.partnerClickSummary?.debts || 0})
                </label>
                <input
                  value={partnerLinks.debtsInstallmentUrl}
                  onChange={(e) =>
                    setPartnerLinks((p) => ({ ...p, debtsInstallmentUrl: e.target.value }))
                  }
                  className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">
                  URL Afiliado · Financiamento Auto (Cliques: {data.partnerClickSummary?.financing || 0})
                </label>
                <input
                  value={partnerLinks.financingUrl}
                  onChange={(e) => setPartnerLinks((p) => ({ ...p, financingUrl: e.target.value }))}
                  className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">
                  URL Afiliado · Vistoria Cautelar Presencial (Cliques: {data.partnerClickSummary?.inspection || 0})
                </label>
                <input
                  value={partnerLinks.inspectionUrl}
                  onChange={(e) => setPartnerLinks((p) => ({ ...p, inspectionUrl: e.target.value }))}
                  className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Fila de Recuperação de Carrinho / Leads WhatsApp */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Leads de Recuperação 1-Clique (WhatsApp / E-mail · {data.cartLeads?.length || 0})
            </h2>
            {(data.cartLeads?.length || 0) === 0 ? (
              <p className="mt-3 text-xs text-[#6B7280]">
                Quando um visitante deixar WhatsApp ou e-mail no relatório grátis para destravar o cupom VOLTA10, ele aparece aqui pronto para recuperação em 1 clique.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                    <tr>
                      <th className="py-2 pr-3">Placa / Carro</th>
                      <th className="py-2 pr-3">Contato</th>
                      <th className="py-2 pr-3">Cidade</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Recuperar Agora</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {data.cartLeads.map((l) => {
                      const recoveryMsg = `Oi! Vi que você consultou a placa ${l.plate} (${l.vehicleLabel}) no PlacaLivre. Antes de fechar negócio ou dar sinal, liberamos 10% OFF com o cupom ${l.couponOffered} para você checar Leilão, Sinistro, RENAJUD e KM aqui: https://placalivre.nexaclouds.online/planos?placa=${l.plate}&cupom=${l.couponOffered}`;
                      return (
                        <tr key={l.id}>
                          <td className="py-2.5 pr-3">
                            <span className="font-mono font-bold text-[#0D1117]">{l.plate}</span>
                            <div className="text-[11px] text-[#6B7280]">{l.vehicleLabel}</div>
                          </td>
                          <td className="py-2.5 pr-3 font-mono text-[11px]">
                            {l.whatsapp && <div>WA: {l.whatsapp}</div>}
                            {l.email && <div>{l.email}</div>}
                          </td>
                          <td className="py-2.5 pr-3">{l.city}</td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                                l.stage === "CONVERTED"
                                  ? "bg-[#ECFDF5] text-[#047857]"
                                  : "bg-[#FFFBEB] text-[#B45309]"
                              }`}
                            >
                              {l.stage}
                            </span>
                          </td>
                          <td className="py-2.5">
                            {l.whatsapp ? (
                              <a
                                href={`https://wa.me/55${l.whatsapp}?text=${encodeURIComponent(recoveryMsg)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded bg-[#059669] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#047857]"
                              >
                                <WhatsappLogo size={13} weight="fill" />
                                Recuperar no WhatsApp
                              </a>
                            ) : (
                              <span className="text-[#6B7280]">Só e-mail</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Selos QR Code B2B Gerados */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <div className="flex items-center gap-2">
              <QrCode size={18} weight="bold" className="text-[#059669]" />
              <h2 className="font-display text-lg font-bold text-[#0D1117]">
                Selos &ldquo;Placa Verificada&rdquo; QR Code B2B ({data.verifiedSeals?.length || 0})
              </h2>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                  <tr>
                    <th className="py-2 pr-3">Código</th>
                    <th className="py-2 pr-3">Placa / Veículo</th>
                    <th className="py-2 pr-3">Lojista</th>
                    <th className="py-2 pr-3">Scans QR</th>
                    <th className="py-2">Link Público</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {(data.verifiedSeals || []).map((s) => (
                    <tr key={s.code}>
                      <td className="py-2 pr-3 font-mono font-bold text-[#059669]">{s.code}</td>
                      <td className="py-2 pr-3">
                        <strong className="font-mono">{s.plateMercosul}</strong> · {s.vehicleLabel}
                      </td>
                      <td className="py-2 pr-3">{s.dealerName}</td>
                      <td className="py-2 pr-3 font-mono font-bold">{s.scansCount}</td>
                      <td className="py-2">
                        <a
                          href={`/verificado/${s.code}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-[#059669] hover:underline"
                        >
                          Abrir Selo →
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ABA 6: CACHE 3 CAMADAS, BIRÔS, IA & CRONS */}
      {tab === "cache_biros" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* TTL do Cache */}
            <div className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#0D1117]">
                Motor de Cache Inteligente (3 Camadas)
              </h2>
              <p className="text-xs text-[#4B5563]">
                Cadastro fixo, leilão confirmado e sinistro confirmado ficam no <strong>Cache Permanente (∞)</strong>. Ajuste a janela das camadas dinâmica e média:
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#374151]">
                    Camada Média (dias)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={mediumTtlDays}
                    onChange={(e) => setMediumTtlDays(Number(e.target.value) || 21)}
                    className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#374151]">
                    Camada Curta (horas)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={shortTtlHours}
                    onChange={(e) => setShortTtlHours(Number(e.target.value) || 48)}
                    className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={savePricingAndCache}
                className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
              >
                Salvar TTLs do Cache
              </button>
            </div>

            {/* Status IA na Nuvem + Crons */}
            <div className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
              <h2 className="font-display text-lg font-bold text-[#0D1117]">
                IA na Nuvem & Sincronização de Dados Abertos
              </h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between rounded bg-[#F6F7F8] px-3 py-2">
                  <span>Cloudflare Workers AI (Llama 3.3 70B)</span>
                  <strong className={data.integrations.ai.cloudflareLlama ? "text-[#059669]" : "text-[#6B7280]"}>
                    {data.integrations.ai.cloudflareLlama ? "ATIVA" : "Configurar CLOUDFLARE_API_TOKEN"}
                  </strong>
                </div>
                <div className="flex justify-between rounded bg-[#F6F7F8] px-3 py-2">
                  <span>Groq (Llama 3.3 70B / Vision)</span>
                  <strong className={data.integrations.ai.groqLlama ? "text-[#059669]" : "text-[#6B7280]"}>
                    {data.integrations.ai.groqLlama ? "ATIVA" : "Configurar GROQ_API_KEY"}
                  </strong>
                </div>
                <div className="flex justify-between rounded bg-[#F6F7F8] px-3 py-2">
                  <span>Google Gemini (2.5 Flash)</span>
                  <strong className={data.integrations.ai.gemini ? "text-[#059669]" : "text-[#6B7280]"}>
                    {data.integrations.ai.gemini ? "ATIVA" : "Configurar GEMINI_API_KEY"}
                  </strong>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => triggerCron("/api/cron/sync-fipe", "Sync FIPE BrasilAPI")}
                  className="rounded-lg border border-[#0D1117] px-3 py-2 text-xs font-bold hover:bg-[#0D1117] hover:text-white"
                >
                  Rodar Sync FIPE
                </button>
                <button
                  type="button"
                  onClick={() => triggerCron("/api/cron/sync-open-data", "Sync INMETRO + Recalls")}
                  className="rounded-lg border border-[#0D1117] px-3 py-2 text-xs font-bold hover:bg-[#0D1117] hover:text-white"
                >
                  Rodar INMETRO & Recalls
                </button>
                <button
                  type="button"
                  onClick={() => triggerCron("/api/cron/check-balances", "Checar Saldos Birôs")}
                  className="rounded-lg border border-[#0D1117] px-3 py-2 text-xs font-bold hover:bg-[#0D1117] hover:text-white"
                >
                  Checar Saldos Birôs
                </button>
              </div>
            </div>
          </div>

          {/* Gestão de Saldo Pré-Pago dos Birôs */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Saldos Pré-Pagos & Circuit Breaker dos Birôs
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {data.bureaus.map((b) => {
                const low = b.enabled && b.estimatedBalanceBrl <= b.lowBalanceThresholdBrl;
                return (
                  <div
                    key={b.code}
                    className={`rounded-lg border p-4 ${
                      low ? "border-[#DC2626] bg-[#FEF2F2]" : "border-[#E2E6EA] bg-[#F6F7F8]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#0D1117]">{b.name}</span>
                      {low ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626]">
                          <WarningOctagon size={14} weight="fill" /> SALDO BAIXO
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669]">
                          <CheckCircle size={14} weight="fill" /> {b.enabled ? "Ativo" : "Pausado"}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>
                        Saldo estimado:{" "}
                        <strong className="font-mono text-sm">R$ {b.estimatedBalanceBrl.toFixed(2)}</strong>
                      </span>
                      <span className="text-[#6B7280]">
                        Gasto total: R$ {b.totalSpentBrl.toFixed(2)} ({b.totalCalls} chamadas)
                      </span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateBureauBalance(b, Number((b.estimatedBalanceBrl + 200).toFixed(2)))}
                        className="rounded bg-[#059669] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#047857]"
                      >
                        + Registrar recarga R$ 200
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBureauBalance(b, Number((b.estimatedBalanceBrl + 500).toFixed(2)))}
                        className="rounded border border-[#0D1117] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0D1117]"
                      >
                        + R$ 500
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Placas em Cache */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Placas Guardadas no Cache ({data.cachedVehicles.length})
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                  <tr>
                    <th className="py-2 pr-3">Placa</th>
                    <th className="py-2 pr-3">Veículo</th>
                    <th className="py-2 pr-3">Reaproveitamentos</th>
                    <th className="py-2 pr-3">R$ Economizado</th>
                    <th className="py-2">Trava Permanente (Leilão/Sinistro)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {data.cachedVehicles.map((c) => (
                    <tr key={c.plate}>
                      <td className="py-2 pr-3 font-mono font-bold text-[#0D1117]">{c.plate}</td>
                      <td className="py-2 pr-3">{c.vehicle || "--"} ({c.uf || "--"})</td>
                      <td className="py-2 pr-3 font-mono">{c.hitCount}×</td>
                      <td className="py-2 pr-3 font-mono font-bold text-[#059669]">R$ {c.totalSavedBrl.toFixed(2)}</td>
                      <td className="py-2">
                        {c.hasPermanentRisk ? (
                          <span className="rounded bg-[#FEF2F2] px-2 py-0.5 font-bold text-[#DC2626]">
                            TRAVADO ∞ (Leilão/Sinistro)
                          </span>
                        ) : (
                          <span className="text-[#6B7280]">TTL padrão</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

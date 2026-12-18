"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowsClockwise,
  CheckCircle,
  CurrencyCircleDollar,
  CursorClick,
  Database,
  GlobeHemisphereWest,
  MapPin,
  SlidersHorizontal,
  SpinnerGap,
  UsersThree,
  WarningOctagon,
} from "@phosphor-icons/react";
import type { BureauUnitCostRow, ProductPlanSpec } from "@/data/plans-pricing";
import type {
  StoredAnalyticsEvent,
  StoredBureauAccount,
  StoredOrder,
  StoredSystemSettings,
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
}

type DashTab = "visao" | "visitantes" | "lucro" | "cache_biros";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<DashTab>("visao");
  const [visitorFilter, setVisitorFilter] = useState<"ALL" | "FREE" | "PAID">("ALL");

  // Login inline para Admin
  const [email, setEmail] = useState("admin@placalivre.nexaclouds.online");
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState<string | null>(null);

  // Editor live de preços e TTL
  const [editablePlans, setEditablePlans] = useState<ProductPlanSpec[]>([]);
  const [mediumTtlDays, setMediumTtlDays] = useState(21);
  const [shortTtlHours, setShortTtlHours] = useState(48);
  const [savingMsg, setSavingMsg] = useState<string | null>(null);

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
      }),
    });
    if (res.ok) {
      setSavingMsg("Preços, margens e TTLs do cache atualizados ao vivo!");
      await loadDashboard();
    } else {
      setSavingMsg("Erro ao salvar configurações.");
    }
    setTimeout(() => setSavingMsg(null), 3500);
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
        <button
          type="button"
          onClick={() => loadDashboard()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
        >
          <ArrowsClockwise size={15} weight="bold" /> Atualizar agora
        </button>
      </div>

      {savingMsg && (
        <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-sm font-semibold text-[#065F46]">
          {savingMsg}
        </div>
      )}

      {/* Abas do Dashboard */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E6EA] pb-3">
        {[
          { id: "visao", label: "Visão Geral & Financeiro", icon: CurrencyCircleDollar },
          { id: "visitantes", label: "Quem Entrou, Cliques, Origem & Cidades", icon: UsersThree },
          { id: "lucro", label: "Tabela Custo × Preço × Lucro (Assinaturas)", icon: SlidersHorizontal },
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
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <div className="text-xs font-semibold text-[#6B7280]">Visitantes Rastreados</div>
              <div className="mt-1 font-mono text-3xl font-extrabold text-[#0D1117]">
                {data.kpis.totalVisitors}
              </div>
              <div className="mt-1 text-xs text-[#4B5563]">
                {data.kpis.freeVisitors} Free · <strong className="text-[#059669]">{data.kpis.payingVisitors} Pagantes</strong>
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
                  Todos os planos abaixo são mais baratos que a Olho no Carro (R$ 64,90 avulso) e dão lucro garantido mesmo no pior cenário (100% de uso no Dia 1 sem cache). Edite os preços ao vivo:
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

      {/* ABA 4: CACHE 3 CAMADAS, BIRÔS, IA & CRONS */}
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

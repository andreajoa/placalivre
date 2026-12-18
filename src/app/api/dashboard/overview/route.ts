import { NextResponse } from "next/server";
import { getAiProvidersStatus } from "@/lib/ai/gemini";
import { getSessionUser } from "@/lib/auth";
import { getConfiguredBureausStatus } from "@/lib/providers/bureaus";
import { store } from "@/lib/store";
import { BUREAU_UNIT_COSTS } from "@/data/plans-pricing";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    const registeredUsers = users
    .filter((u) => u.role !== "ADMIN")
    .map((u) => {
      const userOrders = paidOrders.filter(
        (o) =>
          o.userId === u.id ||
          (o.customerEmail && o.customerEmail.toLowerCase() === u.email.toLowerCase())
      );
      const totalSpentBrl = Number(
        userOrders.reduce((acc, o) => acc + o.amountBrl, 0).toFixed(2)
      );
      const hasPaid =
        totalSpentBrl > 0 || (u.planTier !== "FREE" && u.subscriptionStatus === "ACTIVE");
      const matchedSession = sessions.find(
        (s) =>
          s.userId === u.id ||
          (s.userEmail && s.userEmail.toLowerCase() === u.email.toLowerCase())
      );
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        planTier: u.planTier,
        subscriptionStatus: u.subscriptionStatus,
        hasPaid,
        totalSpentBrl,
        ordersCount: userOrders.length,
        lastProduct: userOrders[0]?.productName || null,
        credits: u.completeCredits + u.essentialCredits,
        city: matchedSession?.city || "--",
        source: matchedSession?.utmSource || matchedSession?.referrer || "Direto",
        createdAt: u.createdAt,
      };
    });

  const registeredOnlyFreeCount = registeredUsers.filter((u) => !u.hasPaid).length;

  return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  const [
    sessions,
    events,
    orders,
    reports,
    cachedVehicles,
    bureaus,
    bureauLogs,
    users,
    settings,
    syncLogs,
    affiliates,
    affiliateCommissions,
    cartLeads,
    partnerClicks,
    verifiedSeals,
  ] = await Promise.all([
    store.listVisitorSessions(),
    store.listAnalyticsEvents(),
    store.listOrders(),
    store.listReports(),
    store.listCachedVehicles(),
    store.listBureaus(),
    store.listBureauLogs(),
    store.listUsers(),
    store.getSettings(),
    store.listOpenDataSyncLogs(),
    store.listAffiliates(),
    store.listAffiliateCommissions(),
    store.listCartLeads(),
    store.listPartnerClicks(),
    store.listVerifiedSeals(),
  ]);

  const paidOrders = orders.filter((o) => o.status === "FULFILLED" || o.status === "PAID");
  const grossRevenueBrl = Number(paidOrders.reduce((acc, o) => acc + o.amountBrl, 0).toFixed(2));
  const stripeFeesBrl = Number(paidOrders.reduce((acc, o) => acc + o.stripeFeeBrl, 0).toFixed(2));
  const bureauActualCostBrl = Number(
    bureauLogs.filter((l) => !l.cacheHit).reduce((acc, l) => acc + l.costBrl, 0).toFixed(2)
  );
  const totalCacheSavedBrl = Number(
    cachedVehicles.reduce((acc, c) => acc + (c.totalSavedBrl || 0), 0).toFixed(2)
  );
  const netProfitBrl = Number((grossRevenueBrl - stripeFeesBrl - bureauActualCostBrl).toFixed(2));

  const activeSubscribers = users.filter((u) => u.subscriptionStatus === "ACTIVE" && u.planTier !== "FREE");
  const mrrBrl = Number(
    activeSubscribers
      .reduce((acc, u) => {
        const plan = settings.plans.find((p) => p.code === u.planTier);
        if (!plan) return acc;
        return acc + (plan.interval === "year" ? plan.priceBrl / 12 : plan.priceBrl);
      }, 0)
      .toFixed(2)
  );

  // Ranking de cidades
  const cityCounts = new Map<string, { city: string; region: string; visitors: number; paying: number; revenueBrl: number }>();
  for (const s of sessions) {
    const key = `${s.city}|${s.region}`;
    const prev = cityCounts.get(key) || {
      city: s.city,
      region: s.region,
      visitors: 0,
      paying: 0,
      revenueBrl: 0,
    };
    prev.visitors += 1;
    if (s.totalPaidBrl > 0 || s.planStatus !== "FREE") prev.paying += 1;
    prev.revenueBrl = Number((prev.revenueBrl + s.totalPaidBrl).toFixed(2));
    cityCounts.set(key, prev);
  }

  // Ranking de origens (De onde veio)
  const sourceCounts = new Map<string, { source: string; visitors: number; clicks: number; revenueBrl: number }>();
  for (const s of sessions) {
    const src = s.utmSource || s.referrer || "Direto";
    const prev = sourceCounts.get(src) || { source: src, visitors: 0, clicks: 0, revenueBrl: 0 };
    prev.visitors += 1;
    prev.clicks += s.clicksCount;
    prev.revenueBrl = Number((prev.revenueBrl + s.totalPaidBrl).toFixed(2));
    sourceCounts.set(src, prev);
  }

  // Ranking de cliques (Onde clicou)
  const clickCounts = new Map<string, { label: string; target: string; count: number; path: string }>();
  for (const e of events) {
    if (e.eventType === "CLICK" || e.eventType === "TOOL_USE" || e.eventType === "SEARCH" || e.eventType === "CHECKOUT_START") {
      const key = `${e.label}|${e.path}`;
      const prev = clickCounts.get(key) || {
        label: e.label,
        target: e.target || e.eventType,
        count: 0,
        path: e.path,
      };
      prev.count += 1;
      clickCounts.set(key, prev);
    }
  }

  const totalBureauEvents = bureauLogs.length;
  const cacheHitEvents = bureauLogs.filter((l) => l.cacheHit).length;
  const cacheHitRatePct =
    totalBureauEvents > 0 ? Math.round((cacheHitEvents / totalBureauEvents) * 100) : 100;

  const partnerClickSummary = {
    insurance: partnerClicks.filter((p) => p.partnerKey === "insurance").length,
    debts: partnerClicks.filter((p) => p.partnerKey === "debts").length,
    financing: partnerClicks.filter((p) => p.partnerKey === "financing").length,
    inspection: partnerClicks.filter((p) => p.partnerKey === "inspection").length,
    total: partnerClicks.length,
  };

  const registeredUsers = users
    .filter((u) => u.role !== "ADMIN")
    .map((u) => {
      const userOrders = paidOrders.filter(
        (o) =>
          o.userId === u.id ||
          (o.customerEmail && o.customerEmail.toLowerCase() === u.email.toLowerCase())
      );
      const totalSpentBrl = Number(
        userOrders.reduce((acc, o) => acc + o.amountBrl, 0).toFixed(2)
      );
      const hasPaid =
        totalSpentBrl > 0 || (u.planTier !== "FREE" && u.subscriptionStatus === "ACTIVE");
      const matchedSession = sessions.find(
        (s) =>
          s.userId === u.id ||
          (s.userEmail && s.userEmail.toLowerCase() === u.email.toLowerCase())
      );
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        planTier: u.planTier,
        subscriptionStatus: u.subscriptionStatus,
        hasPaid,
        totalSpentBrl,
        ordersCount: userOrders.length,
        lastProduct: userOrders[0]?.productName || null,
        credits: u.completeCredits + u.essentialCredits,
        city: matchedSession?.city || "--",
        source: matchedSession?.utmSource || matchedSession?.referrer || "Direto",
        createdAt: u.createdAt,
      };
    });

  const registeredOnlyFreeCount = registeredUsers.filter((u) => !u.hasPaid).length;

  return NextResponse.json({
    storageEngine: store.isPostgres() ? "POSTGRESQL_PRISMA" : "CLOUDFLARE_KV_PERSISTENT",
    integrations: {
      bureaus: getConfiguredBureausStatus(),
      ai: getAiProvidersStatus(),
    },
    kpis: {
      totalVisitors: sessions.length,
      freeVisitors: sessions.filter((s) => s.planStatus === "FREE" && s.totalPaidBrl === 0).length,
      payingVisitors: sessions.filter((s) => s.planStatus !== "FREE" || s.totalPaidBrl > 0).length,
      totalRegisteredUsers: registeredUsers.length,
      registeredOnlyFreeCount,
      activeSubscribers: activeSubscribers.length,
      mrrBrl,
      grossRevenueBrl,
      stripeFeesBrl,
      bureauActualCostBrl,
      totalCacheSavedBrl,
      netProfitBrl,
      totalReports: reports.length,
      cachedPlatesCount: cachedVehicles.length,
      cacheHitRatePct,
      affiliatesCount: affiliates.length,
      affiliateCommissionsPendingBrl: Number(
        affiliateCommissions
          .filter((c) => c.status === "PENDING_CLEARANCE" || c.status === "READY_TO_PAY")
          .reduce((acc, c) => acc + c.commissionBrl, 0)
          .toFixed(2)
      ),
      cartLeadsCount: cartLeads.length,
      partnerClicksCount: partnerClicks.length,
      verifiedSealsCount: verifiedSeals.length,
    },
    visitors: sessions.slice(0, 120),
    recentEvents: events.slice(0, 120),
    topCities: Array.from(cityCounts.values()).sort((a, b) => b.visitors - a.visitors).slice(0, 20),
    topSources: Array.from(sourceCounts.values()).sort((a, b) => b.visitors - a.visitors).slice(0, 20),
    topClicks: Array.from(clickCounts.values()).sort((a, b) => b.count - a.count).slice(0, 25),
    orders: orders.slice(0, 100),
    bureaus,
    unitCosts: BUREAU_UNIT_COSTS,
    plans: settings.plans,
    settings,
    cachedVehicles: cachedVehicles.slice(0, 50).map((c) => ({
      plate: c.plate,
      vehicle: `${c.brand || ""} ${c.model || ""} ${c.yearModel || ""}`.trim(),
      uf: c.uf,
      hitCount: c.hitCount,
      totalSavedBrl: c.totalSavedBrl,
      hasPermanentRisk: Boolean(c.permanentFlags?.auctionDetected || c.permanentFlags?.sinistroDetected),
      mediumFetchedAt: c.mediumFetchedAt,
      shortFetchedAt: c.shortFetchedAt,
    })),
    syncLogs,
    affiliates,
    affiliateCommissions,
    cartLeads: cartLeads.slice(0, 120),
    partnerClickSummary,
    verifiedSeals: verifiedSeals.slice(0, 60),
    registeredUsers: registeredUsers.slice(0, 150),
  });
}

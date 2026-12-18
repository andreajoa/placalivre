"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  ArrowRight,
  CarProfile,
  CheckCircle,
  Key,
  LinkSimple,
  MagnifyingGlass,
  ShieldWarning,
  SpinnerGap,
  Wrench,
} from "@phosphor-icons/react";
import { MercosulPlateInput } from "@/components/MercosulPlateInput";
import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { BRAZIL_MODEL_CATALOG, findVehicleProfileBySlug, type BrazilianVehicleProfile } from "@/data/brazil-models";
import { decodeVinLocal } from "@/lib/vin-decoder";
import { calculateMonthlyTco } from "@/lib/ipva-tco";
import { trackEvent } from "@/lib/client-analytics";

type TabId = "placa" | "anuncio" | "chassi" | "modelo";

interface AdAnalysisResponse {
  fetchedFromUrl?: boolean;
  portalBlockedNotice?: string;
  extracted: {
    plate: string | null;
    brand: string;
    model: string;
    slug: string | null;
    yearModel: number;
    askingPriceBrl: number | null;
    askingKm: number | null;
    fipeEstimateBrl: number;
    priceDiffPct: number | null;
  };
  alerts: Array<{ severity: "VERDE" | "AMARELO" | "VERMELHO"; title: string; detail: string }>;
  chronicIssues: BrazilianVehicleProfile["chronicIssues"];
  partsBasket: BrazilianVehicleProfile["partsBasket"];
  tco: ReturnType<typeof calculateMonthlyTco>;
}

function ConsultarInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialTab = (searchParams.get("aba") as TabId) || "placa";
  const initialPlate = searchParams.get("placa") || "";
  const initialModelSlug = searchParams.get("modelo") || "chevrolet-onix";
  const checkoutOrderId = searchParams.get("orderId") || "";
  const checkoutStatus = searchParams.get("checkout") || "";

  const [tab, setTab] = useState<TabId>(initialTab);
  const [plate, setPlate] = useState(initialPlate);
  const [uf, setUf] = useState("SP");
  const [askingPrice, setAskingPrice] = useState("");
  const [askingKm, setAskingKm] = useState("");
  const [tier, setTier] = useState<
    "FREE_XRAY" | "BIN_ONLY" | "GRAVAME_ONLY" | "AUCTION_ONLY" | "ESSENTIAL" | "COMPLETE"
  >("FREE_XRAY");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPaymentCode, setNeedsPaymentCode] = useState<string | null>(null);

  // Aba Anúncio
  const [adUrl, setAdUrl] = useState("");
  const [adText, setAdText] = useState("");
  const [adLoading, setAdLoading] = useState(false);
  const [adResult, setAdResult] = useState<AdAnalysisResponse | null>(null);

  // Aba Chassi
  const [vinInput, setVinInput] = useState("9BRB33BE1N2048192");

  // Aba Modelo
  const [modelSearch, setModelSearch] = useState("");
  const [selectedSlug, setSelectedSlug] = useState(initialModelSlug);
  const selectedProfile = findVehicleProfileBySlug(selectedSlug) || BRAZIL_MODEL_CATALOG[0];

  async function runConsultation(
    targetPlate: string,
    targetTier:
      | "FREE_XRAY"
      | "BIN_ONLY"
      | "GRAVAME_ONLY"
      | "AUCTION_ONLY"
      | "ESSENTIAL"
      | "COMPLETE" = tier,
    orderIdOverride?: string
  ) {
    setLoading(true);
    setError(null);
    setNeedsPaymentCode(null);
    trackEvent({
      eventType: "SEARCH",
      label: `Consulta ${targetTier} Placa ${targetPlate}`,
      plate: targetPlate,
      path: "/consultar",
    });

    try {
      const res = await fetch("/api/vehicle/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plate: targetPlate,
          tier: targetTier,
          ufOverride: uf,
          askingPriceBrl: askingPrice ? Number(askingPrice.replace(/\D/g, "")) : undefined,
          askingKm: askingKm ? Number(askingKm.replace(/\D/g, "")) : undefined,
          orderId: orderIdOverride || checkoutOrderId || undefined,
        }),
      });
      const data = (await res.json()) as {
        id?: string;
        error?: string;
        requiresPayment?: boolean;
        recommendedProduct?: string;
      };

      if (res.status === 402 && data.requiresPayment) {
        setError(data.error || "Esta camada exige assinatura ou consulta avulsa.");
        setNeedsPaymentCode(data.recommendedProduct || "SUB_CACADOR_MENSAL");
        setLoading(false);
        return;
      }

      if (!res.ok || !data.id) {
        setError(data.error || "Erro ao consultar a placa.");
        setLoading(false);
        return;
      }

      router.push(`/relatorio/${data.id}`);
    } catch {
      setError("Erro de rede ao consultar veículo.");
      setLoading(false);
    }
  }

  // Dispara automaticamente o Dossiê Completo ao retornar da Stripe!
  useEffect(() => {
    if (checkoutStatus === "success" && checkoutOrderId && initialPlate) {
      void runConsultation(initialPlate, "COMPLETE", checkoutOrderId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutStatus, checkoutOrderId, initialPlate]);

  async function handleAnalyzeAd(e: React.FormEvent) {
    e.preventDefault();
    setAdLoading(true);
    setError(null);
    trackEvent({ eventType: "TOOL_USE", label: "Analisar Link de Anúncio", path: "/consultar" });
    try {
      const res = await fetch("/api/vehicle/analyze-ad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: adUrl || undefined, pastedText: adText || undefined, uf }),
      });
      const data = (await res.json()) as AdAnalysisResponse & { error?: string };
      if (!res.ok) {
        setError(data.error || "Não foi possível analisar o anúncio.");
      } else {
        setAdResult(data);
      }
    } catch {
      setError("Erro ao analisar anúncio.");
    } finally {
      setAdLoading(false);
    }
  }

  const decodedVin = decodeVinLocal(vinInput);
  const modelTco = calculateMonthlyTco({
    fipeValueBrl: selectedProfile.avgFipeBrl,
    yearModel: 2022,
    uf,
    category: selectedProfile.category,
    fuelType: selectedProfile.specs.fuelType,
    cityKmL: selectedProfile.inmetro.cityGasKmL,
    highwayKmL: selectedProfile.inmetro.highwayGasKmL,
    electricRangeKm: selectedProfile.inmetro.electricRangeKm,
    depreciation12mPct: selectedProfile.depreciation12mPct,
    insuranceScore: selectedProfile.insuranceScore,
  });

  const filteredCatalog = BRAZIL_MODEL_CATALOG.filter((m) => {
    if (!modelSearch.trim()) return true;
    const q = modelSearch.toLowerCase();
    return `${m.brand} ${m.model} ${m.category}`.toLowerCase().includes(q);
  });

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Central de Consulta Inteligente
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          Consulte pela placa (ou foto dela), cole o link de um anúncio, valide o chassi ou explore nossa base completa de modelos brasileiros.
        </p>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E6EA] pb-3">
        {[
          { id: "placa", label: "Placa & Câmera OCR", icon: CarProfile },
          { id: "anuncio", label: "Link / Texto de Anúncio", icon: LinkSimple },
          { id: "chassi", label: "Decodificador de Chassi (VIN)", icon: Key },
          { id: "modelo", label: "Raio-X por Modelo (Base Dia 1)", icon: Wrench },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id as TabId);
                setError(null);
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-[#0D1117] text-white"
                  : "border border-[#E2E6EA] bg-white text-[#374151] hover:border-[#0D1117]"
              }`}
            >
              <Icon size={17} weight="bold" />
              {item.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center">
          <p className="text-sm font-medium text-[#991B1B]">{error}</p>
          {needsPaymentCode && (
            <Link
              href={`/planos?destaque=${needsPaymentCode}&placa=${encodeURIComponent(plate)}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
            >
              Desbloquear agora <ArrowRight size={14} weight="bold" />
            </Link>
          )}
        </div>
      )}

      {/* ABA 1: PLACA */}
      {tab === "placa" && (
        <div className="space-y-6 rounded-xl border border-[#E2E6EA] bg-white p-6">
          <MercosulPlateInput
            value={plate}
            onChange={setPlate}
            onSubmit={(p) => runConsultation(p)}
            loading={loading}
            submitLabel={
              tier === "FREE_XRAY"
                ? "Puxar Raio-X Grátis"
                : tier === "BIN_ONLY"
                  ? "Consultar BIN Oficial (R$ 9,90)"
                  : tier === "GRAVAME_ONLY"
                    ? "Consultar Gravame (R$ 12,90)"
                    : tier === "AUCTION_ONLY"
                      ? "Consultar Leilão + Dados (R$ 29,90)"
                      : tier === "ESSENTIAL"
                        ? "Gerar Checagem Jurídica (R$ 24,90)"
                        : "Gerar Dossiê Completo"
            }
          />

          <div className="grid grid-cols-1 gap-4 border-t border-[#F3F4F6] pt-5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Nível da Consulta
              </label>
              <select
                value={tier}
                onChange={(e) =>
                  setTier(
                    e.target.value as
                      | "FREE_XRAY"
                      | "BIN_ONLY"
                      | "GRAVAME_ONLY"
                      | "AUCTION_ONLY"
                      | "ESSENTIAL"
                      | "COMPLETE"
                  )
                }
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 text-sm font-medium text-[#0D1117]"
              >
                <option value="FREE_XRAY">Raio-X Inteligente — R$ 0,00 (Grátis)</option>
                <option value="BIN_ONLY">Dados Cadastrais Oficiais BIN (R$ 9,90)</option>
                <option value="GRAVAME_ONLY">Só Gravame / Financiamento (R$ 12,90)</option>
                <option value="ESSENTIAL">Checagem Jurídica Completa (R$ 24,90)</option>
                <option value="AUCTION_ONLY">Leilão + Dados do Veículo (R$ 29,90)</option>
                <option value="COMPLETE">Dossiê Completo Blindado (Clube R$ 49,90 / Avulso R$ 54,90)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Preço pedido no anúncio (opcional)
              </label>
              <input
                type="text"
                value={askingPrice}
                onChange={(e) => setAskingPrice(e.target.value)}
                placeholder="Ex.: 79900"
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 text-sm text-[#0D1117]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  KM anunciada
                </label>
                <input
                  type="text"
                  value={askingKm}
                  onChange={(e) => setAskingKm(e.target.value)}
                  placeholder="Ex.: 58000"
                  className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 text-sm text-[#0D1117]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#374151]">
                  Seu Estado (IPVA)
                </label>
                <select
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                  className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 text-sm text-[#0D1117]"
                >
                  {BRAZIL_IPVA_RULES.map((st) => (
                    <option key={st.uf} value={st.uf}>
                      {st.uf} ({st.carRatePct}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] p-4 text-xs text-[#4B5563]">
            <strong className="text-[#0D1117]">Cache Inteligente Ativo:</strong> toda placa consultada fica guardada com segurança no banco de dados (cadastro fixo, leilão/sinistro confirmados e histórico cumulativo de KM) para evitar custos repetidos e entregar respostas instantâneas.
          </div>
        </div>
      )}

      {/* ABA 2: ANÚNCIO */}
      {tab === "anuncio" && (
        <div className="space-y-6">
          <form onSubmit={handleAnalyzeAd} className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
            <div>
              <label className="mb-1 block text-sm font-semibold text-[#0D1117]">
                Link do anúncio (OLX, Webmotors, Mercado Livre, iCarros)
              </label>
              <input
                type="url"
                value={adUrl}
                onChange={(e) => setAdUrl(e.target.value)}
                placeholder="https://www.webmotors.com.br/comprar/..."
                className="w-full rounded-lg border border-[#D1D5DB] px-3.5 py-2.5 text-sm text-[#0D1117]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-[#0D1117]">
                Ou cole o texto / descrição do anúncio (funciona 100% mesmo se o portal bloquear bots)
              </label>
              <textarea
                rows={4}
                value={adText}
                onChange={(e) => setAdText(e.target.value)}
                placeholder="Ex.: Honda Civic EXL 2020, 62.000 km, R$ 104.900, placa BRA2E19, revisões em dia..."
                className="w-full rounded-lg border border-[#D1D5DB] px-3.5 py-2.5 text-sm text-[#0D1117]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-[#4B5563]">Estado (IPVA):</label>
                <select
                  value={uf}
                  onChange={(e) => setUf(e.target.value)}
                  className="rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-xs font-semibold"
                >
                  {BRAZIL_IPVA_RULES.map((s) => (
                    <option key={s.uf} value={s.uf}>{s.uf}</option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={adLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-50"
              >
                {adLoading ? <SpinnerGap size={18} className="animate-spin" /> : <MagnifyingGlass size={18} weight="bold" />}
                Analisar Anúncio Grátis
              </button>
            </div>
          </form>

          {adResult && (
            <div className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6">
              {adResult.portalBlockedNotice && (
                <p className="rounded-lg bg-[#FFFBEB] p-3 text-xs font-medium text-[#92400E]">
                  {adResult.portalBlockedNotice}
                </p>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="rounded-lg border border-[#E2E6EA] p-3.5">
                  <div className="text-xs text-[#6B7280]">Veículo identificado</div>
                  <div className="mt-1 font-display text-base font-bold">
                    {adResult.extracted.brand} {adResult.extracted.model} ({adResult.extracted.yearModel})
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EA] p-3.5">
                  <div className="text-xs text-[#6B7280]">Preço pedido vs FIPE</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#0D1117]">
                    {adResult.extracted.askingPriceBrl
                      ? `R$ ${adResult.extracted.askingPriceBrl.toLocaleString("pt-BR")}`
                      : "Não informado"}
                  </div>
                  <div className="text-xs text-[#059669]">
                    FIPE ref.: R$ {adResult.extracted.fipeEstimateBrl.toLocaleString("pt-BR")}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EA] p-3.5">
                  <div className="text-xs text-[#6B7280]">Custo Mensal Real (TCO)</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#0D1117]">
                    R$ {adResult.tco.totalMonthlyCashBrl.toLocaleString("pt-BR")}/mês
                  </div>
                  <div className="text-xs text-[#6B7280]">
                    IPVA {adResult.tco.uf}: R$ {adResult.tco.ipvaAnnualBrl.toLocaleString("pt-BR")}/ano
                  </div>
                </div>
                <div className="flex items-center justify-center rounded-lg border border-[#E2E6EA] p-3.5">
                  {adResult.extracted.plate ? (
                    <button
                      type="button"
                      onClick={() => runConsultation(adResult.extracted.plate!, "FREE_XRAY")}
                      className="w-full rounded-lg bg-[#059669] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#047857]"
                    >
                      Puxar Placa {adResult.extracted.plate}
                    </button>
                  ) : (
                    <span className="text-center text-xs text-[#6B7280]">
                      Peça a placa ao vendedor e puxe o histórico completo
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                {adResult.alerts.map((al, i) => (
                  <div
                    key={i}
                    className={`rounded-lg border p-3.5 text-sm ${
                      al.severity === "VERMELHO"
                        ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                        : al.severity === "AMARELO"
                          ? "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                          : "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                    }`}
                  >
                    <div className="font-bold">{al.title}</div>
                    <p className="mt-1 text-xs opacity-90">{al.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ABA 3: DECODIFICADOR VIN */}
      {tab === "chassi" && (
        <div className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6">
          <div>
            <label className="mb-1 block text-sm font-semibold text-[#0D1117]">
              Digite os 17 caracteres do Chassi (VIN) — disponível no CRLV, vidro ou etiqueta da porta
            </label>
            <input
              type="text"
              maxLength={17}
              value={vinInput}
              onChange={(e) => setVinInput(e.target.value.toUpperCase())}
              className="font-mono w-full rounded-lg border-2 border-[#0D1117] px-4 py-3 text-xl font-bold uppercase tracking-widest text-[#0D1117]"
            />
          </div>

          <div
            className={`rounded-xl border p-5 ${
              decodedVin.valid ? "border-[#A7F3D0] bg-[#ECFDF5]" : "border-[#FECACA] bg-[#FEF2F2]"
            }`}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <div className="text-xs font-semibold text-[#4B5563]">Status ISO 3779</div>
                <div className="mt-1 font-display text-lg font-bold text-[#0D1117]">
                  {decodedVin.valid ? "Chassi Válido" : "Chassi Inválido"}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#4B5563]">Fabricante (WMI {decodedVin.wmi})</div>
                <div className="mt-1 text-sm font-bold text-[#0D1117]">{decodedVin.manufacturer}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#4B5563]">País de Origem</div>
                <div className="mt-1 text-sm font-bold text-[#0D1117]">{decodedVin.country}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#4B5563]">Ano-Modelo Decodificado</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#059669]">
                  {decodedVin.modelYear || "N/D"}
                </div>
              </div>
            </div>
            <ul className="mt-4 space-y-1.5 text-xs text-[#374151]">
              {decodedVin.notes.map((n, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle size={15} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ABA 4: MODELO ROBUSTO DIA 1 */}
      {tab === "modelo" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-4 lg:col-span-4">
            <input
              type="text"
              value={modelSearch}
              onChange={(e) => setModelSearch(e.target.value)}
              placeholder="Filtrar marca ou modelo..."
              className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
            />
            <div className="max-h-[540px] space-y-1.5 overflow-y-auto pr-1">
              {filteredCatalog.map((m) => (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => setSelectedSlug(m.slug)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                    selectedSlug === m.slug
                      ? "bg-[#0D1117] font-semibold text-white"
                      : "hover:bg-[#F3F4F6] text-[#0D1117]"
                  }`}
                >
                  <span>
                    {m.brand} {m.model}
                  </span>
                  <span className={`font-mono text-xs ${selectedSlug === m.slug ? "text-[#34D399]" : "text-[#6B7280]"}`}>
                    R$ {(m.avgFipeBrl / 1000).toFixed(0)}k
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F3F4F6] pb-4">
              <div>
                <span className="rounded bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-bold text-[#047857]">
                  {selectedProfile.category} · {selectedProfile.yearsRange}
                </span>
                <h2 className="mt-1.5 font-display text-2xl font-extrabold text-[#0D1117]">
                  {selectedProfile.brand} {selectedProfile.model}
                </h2>
                <p className="mt-1 text-sm text-[#4B5563]">{selectedProfile.summaryVerdict}</p>
              </div>
              <div className="rounded-xl bg-[#F6F7F8] px-4 py-3 text-right">
                <div className="text-xs text-[#6B7280]">FIPE Média · Cód. {selectedProfile.fipeCode}</div>
                <div className="font-mono text-2xl font-extrabold text-[#059669]">
                  R$ {selectedProfile.avgFipeBrl.toLocaleString("pt-BR")}
                </div>
                <div className="text-xs text-[#6B7280]">
                  Desvalorização 12m: {selectedProfile.depreciation12mPct}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E2E6EA] p-3">
                <div className="text-[11px] text-[#6B7280]">Consumo INMETRO</div>
                <div className="mt-0.5 font-mono text-sm font-bold">
                  {selectedProfile.inmetro.electricRangeKm
                    ? `${selectedProfile.inmetro.electricRangeKm} km autonomia`
                    : `${selectedProfile.inmetro.cityGasKmL} / ${selectedProfile.inmetro.highwayGasKmL} km/l`}
                </div>
              </div>
              <div className="rounded-lg border border-[#E2E6EA] p-3">
                <div className="text-[11px] text-[#6B7280]">Custo Mensal ({uf})</div>
                <div className="mt-0.5 font-mono text-sm font-bold">
                  R$ {modelTco.totalMonthlyCashBrl.toLocaleString("pt-BR")}/mês
                </div>
              </div>
              <div className="rounded-lg border border-[#E2E6EA] p-3">
                <div className="text-[11px] text-[#6B7280]">Aceitação Seguro</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[#059669]">
                  {selectedProfile.insuranceScore}/100
                </div>
              </div>
              <div className="rounded-lg border border-[#E2E6EA] p-3">
                <div className="text-[11px] text-[#6B7280]">Liquidez Revenda</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[#059669]">
                  {selectedProfile.liquidityScore}/100
                </div>
              </div>
            </div>

            {/* Problemas Crônicos */}
            <div className="space-y-3">
              <h3 className="font-display text-lg font-bold text-[#0D1117]">
                Pontos Crônicos Conhecidos ({selectedProfile.chronicIssues.length})
              </h3>
              {selectedProfile.chronicIssues.map((c, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-4 ${
                    c.severity === "ALTO"
                      ? "border-[#FECACA] bg-[#FEF2F2]"
                      : c.severity === "MEDIO"
                        ? "border-[#FDE68A] bg-[#FFFBEB]"
                        : "border-[#E2E6EA] bg-[#F6F7F8]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0D1117]">
                      <ShieldWarning size={16} weight="fill" className={c.severity === "ALTO" ? "text-[#DC2626]" : "text-[#D97706]"} />
                      {c.title}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#374151]">
                      Reparo est.: {c.estimatedRepairBrl}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#374151]">{c.plainExplanation}</p>
                  <p className="mt-1.5 text-xs font-semibold text-[#0D1117]">
                    Como checar antes de pagar: <span className="font-normal">{c.howToCheck}</span>
                  </p>
                </div>
              ))}
            </div>

            {/* Cesta de Peças */}
            <div>
              <h3 className="mb-3 font-display text-lg font-bold text-[#0D1117]">
                Cesta Real de Peças & Revisões
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {selectedProfile.partsBasket.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-lg border border-[#E2E6EA] px-3.5 py-2.5 text-sm">
                    <div>
                      <div className="font-semibold text-[#0D1117]">{p.name}</div>
                      <div className="text-xs text-[#6B7280]">{p.intervalNote}</div>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#059669]">
                      R$ {p.avgPriceBrl.toLocaleString("pt-BR")}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#0D1117] p-4 text-white">
              <div className="text-xs">
                <strong>Localizador de Chassi/Motor:</strong> {selectedProfile.locatorGuide}
              </div>
              <Link
                href={`/copiloto-vistoria?modelo=${selectedProfile.slug}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
              >
                Abrir Checklist Presencial <ArrowRight size={14} weight="bold" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ConsultarPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[#6B7280]">Carregando central de consulta...</div>}>
      <ConsultarInner />
    </Suspense>
  );
}

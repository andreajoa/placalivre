"use client";
import {DeliveryStatus} from "@/components/DeliveryStatus";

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
  ShieldCheck,
  SpinnerGap,
  Wrench,
} from "@phosphor-icons/react";
import { MercosulPlateInput } from "@/components/MercosulPlateInput";
import { FipeOficialConsulta } from "@/components/FipeOficialConsulta";
import { decodeVinLocal } from "@/lib/vin-decoder";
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
    yearModel: number|null;
    askingPriceBrl: number | null;
    askingKm: number | null;
  };
  alerts: Array<{ severity: "VERDE" | "AMARELO" | "VERMELHO"; title: string; detail: string }>;
}

function ConsultarInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const abaParam = searchParams.get("aba");
  const initialTab = ((abaParam === "fipe" ? "modelo" : abaParam) as TabId) || "placa";
  const initialPlate = searchParams.get("placa") || "";
  const checkoutStatus = searchParams.get("checkout") || "";

  const [tab, setTab] = useState<TabId>(initialTab);
  const [plate, setPlate] = useState(initialPlate);
  const [askingPrice, setAskingPrice] = useState("");
  const [askingKm, setAskingKm] = useState("");
  const [tier, setTier] = useState<
    "FREE_XRAY" | "BIN_ONLY" | "GRAVAME_ONLY" | "AUCTION_ONLY" | "ESSENTIAL" | "COMPLETE"
  >(checkoutStatus==="success"||searchParams.get("credito")==="revenda"?"BIN_ONLY":"FREE_XRAY");
  const [pedido,setPedido]=useState(checkoutStatus==="success"?searchParams.get("orderId")||"":"");
  useEffect(()=>{
    const t=searchParams.get("servico");
    if(t==="COMPLETE"||t==="ESSENTIAL"||t==="BIN_ONLY"||t==="GRAVAME_ONLY"||t==="AUCTION_ONLY")setTier(t);
  },[searchParams]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPaymentCode, setNeedsPaymentCode] = useState<string | null>(null);

  // Aba Anúncio
  const [adUrl, setAdUrl] = useState("");
  const [adText, setAdText] = useState("");
  const [adLoading, setAdLoading] = useState(false);
  const [adResult, setAdResult] = useState<AdAnalysisResponse | null>(null);

  // Aba Chassi
  const [vinInput, setVinInput] = useState("");
  const [needsFipe, setNeedsFipe] = useState(false);
  const [precos,setPrecos]=useState<Record<string,number>>({});
  const fee=(code:string)=>precos[code]?.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})||"ver planos";
  const [disponivel, setDisponivel] = useState<Record<string, boolean> | null>(null);

  useEffect(() => {
    fetch("/api/vehicle/disponibilidade")
      .then((r) => r.json())
      .then(d => {setDisponivel(d.camadas);setPrecos(d.precos||{})})
      .catch(() => setDisponivel(null));
  }, []);
  const off = (t: string) => disponivel !== null && disponivel[t] === false;
  const placaOff = off("FREE_XRAY");

  async function runConsultation(
    targetPlate: string,
    targetTier:
      | "FREE_XRAY"
      | "BIN_ONLY"
      | "GRAVAME_ONLY"
      | "AUCTION_ONLY"
      | "ESSENTIAL"
      | "COMPLETE" = tier,
  ) {
    setLoading(true);
    setError(null);
    setNeedsPaymentCode(null);
    setNeedsFipe(false);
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
          requestId:crypto.randomUUID(),
          plate: targetPlate,
          tier: targetTier,
          revenda: searchParams.get("credito")==="revenda",
          askingPriceBrl: askingPrice ? Number(askingPrice.replace(/\D/g, "")) : undefined,
          askingKm: askingKm ? Number(askingKm.replace(/\D/g, "")) : undefined,
        }),
      });
      const data = (await res.json()) as {
        job?:string;
        id?: string;
        error?: string;
        requiresPayment?: boolean;
        recommendedProduct?: string;
        needsFipe?: boolean;
        unavailable?: boolean;
      };

      if(res.status===202 && data.job){setPedido(data.job);setLoading(false);return}
      if (res.status === 404 || res.status === 422 || res.status === 503) {
        setError(data.error || "Consulta indisponível agora. Nada foi cobrado.");
        setNeedsFipe(Boolean(data.needsFipe) || res.status === 422);
        setLoading(false);
        return;
      }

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

  async function handleAnalyzeAd(e: React.FormEvent) {
    e.preventDefault();
    setAdLoading(true);
    setError(null);
    trackEvent({ eventType: "TOOL_USE", label: "Analisar Link de Anúncio", path: "/consultar" });
    try {
      const res = await fetch("/api/vehicle/analyze-ad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: adUrl || undefined, pastedText: adText || undefined }),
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
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Central de Consulta Inteligente
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          Preço oficial da Tabela FIPE por marca, modelo e ano, conferência do chassi e leitura de anúncio. Só mostramos dado com fonte.
        </p>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E6EA] pb-3">
        {[
          { id: "placa", label: "Placa & Câmera OCR", icon: CarProfile },
          { id: "anuncio", label: "Link / Texto de Anúncio", icon: LinkSimple },
          { id: "chassi", label: "Decodificador de Chassi (VIN)", icon: Key },
          { id: "modelo", label: "Tabela FIPE oficial", icon: Wrench },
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
        <Link href="/leiloes#editais" className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:border-emerald-700">Editais de leilão da PRF</Link>
        <Link href="/situacao-e-restricoes" className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:border-emerald-700">
          <ShieldCheck size={17} weight="bold" /> Situação e restrições
        </Link>
      </div>

      {error && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 sm:flex-row sm:items-center">
          <p className="text-sm font-medium text-[#991B1B]">{error}</p>
          {needsFipe && (
            <button
              type="button"
              onClick={() => {
                setTab("modelo");
                setError(null);
                setNeedsFipe(false);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
            >
              Abrir a Tabela FIPE oficial <ArrowRight size={14} weight="bold" />
            </button>
          )}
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
      {tab === "placa" && placaOff && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
          <strong>A consulta grátis está temporariamente indisponível.</strong> Se você já pagou, acompanhe o pedido em Minha conta. Para consultar por modelo,
          veja o preço oficial na{" "}
          <button type="button" onClick={() => setTab("modelo")} className="font-bold underline">
            Tabela FIPE oficial
          </button>
          .
        </div>
      )}
      {pedido && <DeliveryStatus id={pedido}/>}
      {tab === "placa" && !pedido && (
        <div className="space-y-6 rounded-xl border border-[#E2E6EA] bg-white p-6">
          <MercosulPlateInput
            value={plate}
            onChange={setPlate}
            onSubmit={(p) => runConsultation(p)}
            loading={loading}
            submitLabel={
              tier === "FREE_XRAY"
                ? "Consultar placa grátis"
                : tier === "BIN_ONLY"
                  ? "Consultar BIN Oficial ("+fee("BIN_1")+")"
                  : tier === "GRAVAME_ONLY"
                    ? "Consultar Gravame · "+fee("GRAVAME_1")
                    : tier === "AUCTION_ONLY"
                      ? "Consultar Leilão + Dados · "+fee("AUCTION_1")
                      : tier === "ESSENTIAL"
                        ? "Gerar Checagem Jurídica · "+fee("ESSENTIAL_1")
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
                <option value="FREE_XRAY" disabled={off("FREE_XRAY")}>
                  {off("FREE_XRAY") ? "(em breve) " : ""}Cadastro da placa — grátis
                </option>
                <option value="BIN_ONLY" disabled={off("BIN_ONLY")}>
                  {off("BIN_ONLY") ? "(em breve) " : ""}Dados Cadastrais Oficiais BIN {searchParams.get("credito")==="revenda"?"(1 crédito de revenda)":fee("BIN_1")}
                </option>
                <option value="GRAVAME_ONLY" disabled={off("GRAVAME_ONLY")}>
                  {off("GRAVAME_ONLY") ? "(em breve) " : ""}Só Gravame / Financiamento · {fee("GRAVAME_1")}
                </option>
                <option value="ESSENTIAL" disabled={off("ESSENTIAL")}>
                  {off("ESSENTIAL") ? "(em breve) " : ""}Checagem Jurídica Completa · {fee("ESSENTIAL_1")}
                </option>
                <option value="AUCTION_ONLY" disabled={off("AUCTION_ONLY")}>
                  {off("AUCTION_ONLY") ? "(em breve) " : ""}Leilão + Dados do Veículo · {fee("AUCTION_1")}
                </option>
                <option value="COMPLETE" disabled={off("COMPLETE")}>
                  {off("COMPLETE") ? "(em breve) " : ""}Dossiê Completo · {fee("COMPLETE_1")}
                </option>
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
            <div className="grid grid-cols-1 gap-3">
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
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] p-4 text-xs text-[#4B5563]">
            <strong className="text-[#0D1117]">Só dado com fonte:</strong> o PlacaLivre nunca inventa informação. Se a base oficial de uma consulta não estiver disponível, ela não é vendida e nada é cobrado.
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
              <span />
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
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-[#E2E6EA] p-3.5">
                  <div className="text-xs text-[#6B7280]">Veículo identificado</div>
                  <div className="mt-1 font-display text-base font-bold">
                    {adResult.extracted.brand} {adResult.extracted.model} {adResult.extracted.yearModel||"· Ano não informado"}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E6EA] p-3.5">
                  <div className="text-xs text-[#6B7280]">Preço pedido</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#0D1117]">
                    {adResult.extracted.askingPriceBrl
                      ? `R$ ${adResult.extracted.askingPriceBrl.toLocaleString("pt-BR")}`
                      : "Não informado"}
                  </div>
                  <button type="button" onClick={() => setTab("modelo")} className="text-xs font-semibold text-[#059669] hover:underline">
                    Comparar com a FIPE oficial →
                  </button>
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

      {/* ABA 4: TABELA FIPE OFICIAL */}
      {tab === "modelo" && <FipeOficialConsulta />}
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

"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Camera,
  CheckCircle,
  Copy,
  ShieldCheck,
  SpinnerGap,
  XCircle,
} from "@phosphor-icons/react";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { trackEvent } from "@/lib/client-analytics";

interface ChecklistItem {
  id: string;
  group: string;
  title: string;
  estimatedRepairBrl: number;
  critical: boolean;
}

interface PhotoFinding {
  areaLabel: string;
  status: "VERDE" | "AMARELO" | "VERMELHO";
  findings: string[];
  estimatedRepairBrl: number;
  advice: string;
}

function CopilotoInner() {
  const params = useSearchParams();
  const fileRef = useRef<HTMLInputElement>(null);

  const [modelSlug, setModelSlug] = useState(params.get("modelo") || "chevrolet-onix");
  const [askingPrice, setAskingPrice] = useState("75000");
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [locatorGuide, setLocatorGuide] = useState("");
  const [statuses, setStatuses] = useState<Record<string, "OK" | "FAIL" | "PENDING">>({});
  const [photoArea, setPhotoArea] = useState("Painel ligado (luzes de alerta)");
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoFindings, setPhotoFindings] = useState<PhotoFinding[]>([]);
  const [letter, setLetter] = useState<string | null>(null);
  const [suggestedOffer, setSuggestedOffer] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/vehicle/inspection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CHECKLIST", modelSlug }),
    })
      .then((r) => r.json())
      .then((d: { checklist?: ChecklistItem[]; locatorGuide?: string }) => {
        setChecklist(d.checklist || []);
        setLocatorGuide(d.locatorGuide || "");
        setStatuses({});
        setLetter(null);
      })
      .catch(() => {});
  }, [modelSlug]);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoLoading(true);
    trackEvent({ eventType: "TOOL_USE", label: `Vistoria Foto IA (${photoArea})`, path: "/copiloto-vistoria" });
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Erro"));
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/vehicle/inspection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ANALYZE_PHOTO",
          modelSlug,
          areaLabel: photoArea,
          imageBase64: base64,
          mimeType: file.type || "image/jpeg",
        }),
      });
      const data = (await res.json()) as Omit<PhotoFinding, "areaLabel">;
      setPhotoFindings((prev) => [{ areaLabel: photoArea, ...data }, ...prev]);
    } finally {
      setPhotoLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function generateLetter() {
    const failedItems = checklist
      .filter((item) => statuses[item.id] === "FAIL")
      .map((item) => ({ title: item.title, estimatedRepairBrl: item.estimatedRepairBrl }));

    trackEvent({ eventType: "TOOL_USE", label: "Gerou Carta de Negociação Vistoria", path: "/copiloto-vistoria" });
    const res = await fetch("/api/vehicle/inspection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "NEGOTIATION_LETTER",
        modelSlug,
        askingPriceBrl: Number(askingPrice.replace(/\D/g, "")) || 75000,
        failedItems,
      }),
    });
    const data = (await res.json()) as { negotiationLetter?: string; suggestedOfferBrl?: number };
    setLetter(data.negotiationLetter || null);
    setSuggestedOffer(data.suggestedOfferBrl || null);
  }

  const failedTotal = checklist
    .filter((i) => statuses[i.id] === "FAIL")
    .reduce((acc, i) => acc + i.estimatedRepairBrl, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Copiloto Presencial de Vistoria (Grátis)
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          Abra no celular na frente do carro. Siga o checklist específico dos pontos crônicos desse modelo, analise fotos com IA e gere a proposta de desconto na hora.
        </p>
      </div>

      {/* Configuração do carro na frente */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E2E6EA] bg-white p-5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-bold text-[#374151]">Modelo que você está olhando</label>
          <select
            value={modelSlug}
            onChange={(e) => setModelSlug(e.target.value)}
            className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2.5 text-sm font-semibold text-[#0D1117]"
          >
            {BRAZIL_MODEL_CATALOG.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.brand} {m.model} ({m.yearsRange})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-[#374151]">Preço pedido pelo vendedor (R$)</label>
          <input
            type="text"
            value={askingPrice}
            onChange={(e) => setAskingPrice(e.target.value)}
            className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2.5 text-sm font-bold text-[#0D1117]"
          />
        </div>
        <div className="rounded-lg bg-[#F6F7F8] p-3 text-xs">
          <div className="font-bold text-[#0D1117]">Onde conferir o chassi e motor:</div>
          <p className="mt-0.5 text-[#4B5563]">{locatorGuide}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Checklist Guiado */}
        <div className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Checklist Inteligente ({checklist.length} pontos)
            </h2>
            {failedTotal > 0 && (
              <span className="font-mono rounded-lg bg-[#FEF2F2] px-2.5 py-1 text-xs font-bold text-[#DC2626]">
                Reparos marcados: R$ {failedTotal.toLocaleString("pt-BR")}
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {checklist.map((item) => {
              const st = statuses[item.id] || "PENDING";
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center ${
                    st === "OK"
                      ? "border-[#A7F3D0] bg-[#ECFDF5]"
                      : st === "FAIL"
                        ? "border-[#FECACA] bg-[#FEF2F2]"
                        : "border-[#E2E6EA] bg-white"
                  }`}
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      {item.group}
                    </span>
                    <div className="text-sm font-semibold text-[#0D1117]">{item.title}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setStatuses((p) => ({ ...p, [item.id]: "OK" }))}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        st === "OK"
                          ? "bg-[#059669] text-white"
                          : "border border-[#D1D5DB] bg-white text-[#374151] hover:border-[#059669]"
                      }`}
                    >
                      <CheckCircle size={14} weight="bold" /> OK
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatuses((p) => ({ ...p, [item.id]: "FAIL" }))}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        st === "FAIL"
                          ? "bg-[#DC2626] text-white"
                          : "border border-[#D1D5DB] bg-white text-[#374151] hover:border-[#DC2626]"
                      }`}
                    >
                      <XCircle size={14} weight="bold" /> Problema
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Câmera IA + Carta de Negociação */}
        <div className="space-y-5 lg:col-span-5">
          <div className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
            <div className="flex items-center gap-2">
              <Camera size={20} weight="bold" className="text-[#059669]" />
              <h2 className="font-display text-lg font-bold text-[#0D1117]">Analisar Foto com IA</h2>
            </div>
            <select
              value={photoArea}
              onChange={(e) => setPhotoArea(e.target.value)}
              className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#0D1117]"
            >
              <option>Painel ligado (luzes de alerta)</option>
              <option>Cofre do motor e reservatório de água</option>
              <option>Lataria, frestas e pintura (repintura/massa)</option>
              <option>Pneus e marca TWI</option>
              <option>Volante, pedais e banco (desgaste vs KM)</option>
            </select>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={photoLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D1117] px-4 py-3 text-sm font-bold text-white hover:bg-[#1F2937] disabled:opacity-50"
            >
              {photoLoading ? <SpinnerGap size={18} className="animate-spin" /> : <Camera size={18} weight="bold" />}
              {photoLoading ? "Analisando foto..." : "Tirar / Enviar Foto"}
            </button>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handlePhotoUpload} className="hidden" />

            {photoFindings.map((pf, idx) => (
              <div key={idx} className="rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] p-3.5 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span>{pf.areaLabel}</span>
                  <span
                    className={
                      pf.status === "VERMELHO"
                        ? "text-[#DC2626]"
                        : pf.status === "AMARELO"
                          ? "text-[#D97706]"
                          : "text-[#059669]"
                    }
                  >
                    {pf.status}
                  </span>
                </div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#374151]">
                  {pf.findings.map((f, j) => (
                    <li key={j}>{f}</li>
                  ))}
                </ul>
                <p className="mt-1.5 font-semibold text-[#0D1117]">{pf.advice}</p>
              </div>
            ))}
          </div>

          <div className="space-y-4 rounded-xl border border-[#059669] bg-white p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck size={20} weight="bold" className="text-[#059669]" />
              <h2 className="font-display text-lg font-bold text-[#0D1117]">Gerar Proposta de Desconto</h2>
            </div>
            <p className="text-xs text-[#4B5563]">
              Com base nos itens marcados com problema, calculamos uma oferta justa e escrevemos a mensagem educada para enviar no WhatsApp.
            </p>
            <button
              type="button"
              onClick={generateLetter}
              className="w-full rounded-lg bg-[#059669] px-4 py-3 text-sm font-bold text-white hover:bg-[#047857]"
            >
              Gerar Carta de Negociação
            </button>

            {letter && (
              <div className="space-y-3">
                {suggestedOffer && (
                  <div className="rounded-lg bg-[#ECFDF5] px-3 py-2 font-mono text-sm font-bold text-[#047857]">
                    Oferta sugerida: R$ {suggestedOffer.toLocaleString("pt-BR")}
                  </div>
                )}
                <p className="rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] p-3.5 text-xs leading-relaxed text-[#0D1117]">
                  {letter}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(letter).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#059669] hover:underline"
                >
                  <Copy size={15} weight="bold" />
                  {copied ? "Copiado!" : "Copiar texto para WhatsApp"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CopilotoVistoriaPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[#6B7280]">Carregando Copiloto...</div>}>
      <CopilotoInner />
    </Suspense>
  );
}

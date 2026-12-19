"use client";

import { useRef, useState } from "react";
import {
  CheckCircle,
  FileMagnifyingGlass,
  Image as ImageIcon,
  MagnifyingGlass,
  ShieldWarning,
  SpinnerGap,
  WarningOctagon,
} from "@phosphor-icons/react";
import { LAUDO_GLOSSARY } from "@/data/laudo-glossary";
import type { TranslatedLaudoResult } from "@/lib/ai/gemini";
import { trackEvent } from "@/lib/client-analytics";

const SAMPLE_LAUDO = `RESULTADO CONSULTA VEICULAR:
- Gravame: BAIXADO (Banco Santander - Quitado)
- Restrição Judicial (RENAJUD): Nada Consta
- Passagem por Leilão: SIM - Comitente Banco BV Financeira (Leilão Financeiro)
- Tipo de Chassi BIN: Normal / Sem remarcação (atenção: verificar campo REM no CRLV)
- Repintura superficial detectada na porta traseira esquerda sem dano estrutural
- Recall pendente: Campanha de chamamento do airbag passageiro`;

export default function TradutorLaudoPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/jpeg");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TranslatedLaudoResult | null>(null);
  const [glossarySearch, setGlossarySearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageMime(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  async function handleTranslate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    trackEvent({ eventType: "TOOL_USE", label: "Traduziu Laudo Grátis", path: "/tradutor-laudo" });
    try {
      const res = await fetch("/api/vehicle/translate-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text || undefined,
          imageBase64: imagePreview || undefined,
          mimeType: imagePreview ? imageMime : undefined,
        }),
      });
      const data = (await res.json()) as TranslatedLaudoResult & { error?: string };
      if (!res.ok) {
        setError(data.error || "Erro ao traduzir laudo.");
      } else {
        setResult(data);
      }
    } catch {
      setError("Erro de rede ao traduzir laudo.");
    } finally {
      setLoading(false);
    }
  }

  const filteredGlossary = LAUDO_GLOSSARY.filter((g) => {
    if (!glossarySearch.trim()) return true;
    const q = glossarySearch.toLowerCase();
    return `${g.term} ${g.plainTitle} ${g.plainExplanation}`.toLowerCase().includes(q);
  });

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Tradutor Gratuito de Laudos + Caçador de Falsos Positivos
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          Pegou um laudo do Detran, Olho no Carro, Checkauto ou vistoria cautelar cheio de siglas confusas? Cole o texto ou mande um print — traduzimos para português simples e avisamos quando é falso alarme.
        </p>
      </div>

      <form onSubmit={handleTranslate} className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-bold text-[#0D1117]">
            Cole o texto do laudo ou consulta
          </label>
          <button
            type="button"
            onClick={() => setText(SAMPLE_LAUDO)}
            className="text-xs font-semibold text-[#059669] hover:underline"
          >
            Preencher com exemplo real
          </button>
        </div>

        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ex.: Gravame baixado, leilão financeiro, restrição RENAJUD, chassi remarcado, média monta..."
          className="w-full rounded-lg border border-[#D1D5DB] p-3.5 text-sm text-[#0D1117] focus:border-[#059669] focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-[#F6F7F8] px-3.5 py-2 text-xs font-semibold text-[#0D1117] hover:border-[#059669]"
            >
              <ImageIcon size={16} weight="bold" className="text-[#059669]" />
              {imagePreview ? "Trocar foto/print do laudo" : "Enviar foto ou print do laudo"}
            </button>
            {imagePreview && (
              <span className="text-xs font-semibold text-[#047857]">Imagem anexada!</span>
            )}
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          </div>

          <button
            type="submit"
            disabled={loading || (!text.trim() && !imagePreview)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#047857] disabled:opacity-50"
          >
            {loading ? <SpinnerGap size={18} className="animate-spin" /> : <FileMagnifyingGlass size={18} weight="bold" />}
            Traduzir Laudo Grátis
          </button>
        </div>
        {error && <p className="text-sm font-medium text-[#DC2626]">{error}</p>}
      </form>

      {result && (
        <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
            <div>
              <span
                className={`inline-block rounded-lg px-3 py-1 text-xs font-bold text-white ${
                  result.riskSignal === "VERDE"
                    ? "bg-[#059669]"
                    : result.riskSignal === "AMARELO"
                      ? "bg-[#D97706]"
                      : "bg-[#DC2626]"
                }`}
              >
                {result.items.length ? "NÍVEL DE ATENÇÃO · "+result.riskSignal : "LEITURA INCONCLUSIVA"}
              </span>
              <p className="mt-2 text-sm text-[#374151]">{result.summary}</p>
            </div>
            {result.falsePositivesCount > 0 && (
              <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-xs font-bold text-[#065F46]">
                {result.falsePositivesCount} falso(s) alarme(s) detectado(s)!
              </div>
            )}
          </div>

          <div className="space-y-3">
            {result.items.map((item, idx) => (
              <div
                key={idx}
                className={`rounded-lg border p-4 ${
                  item.likelyFalsePositive
                    ? "border-[#A7F3D0] bg-[#ECFDF5]"
                    : item.severity === "VERMELHO"
                      ? "border-[#FECACA] bg-[#FEF2F2]"
                      : item.severity === "AMARELO"
                        ? "border-[#FDE68A] bg-[#FFFBEB]"
                        : "border-[#E2E6EA] bg-[#F6F7F8]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {item.likelyFalsePositive ? (
                      <CheckCircle size={18} weight="fill" className="text-[#059669]" />
                    ) : item.severity === "VERMELHO" ? (
                      <WarningOctagon size={18} weight="fill" className="text-[#DC2626]" />
                    ) : (
                      <ShieldWarning size={18} weight="fill" className="text-[#D97706]" />
                    )}
                    <span className="font-mono text-xs font-bold uppercase text-[#4B5563]">
                      {item.originalTerm}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.likelyFalsePositive && (
                      <span className="rounded bg-[#059669] px-2 py-0.5 text-[10px] font-bold text-white">
                        PROVÁVEL FALSO ALARME
                      </span>
                    )}
                    {item.discountSuggestionPct > 0 && (
                      <span className="font-mono text-xs font-bold text-[#991B1B]">
                        Desconto sugerido: ~{item.discountSuggestionPct}%
                      </span>
                    )}
                  </div>
                </div>
                <h3 className="mt-1.5 font-display text-base font-bold text-[#0D1117]">
                  {item.plainTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#374151]">{item.explanation}</p>
                <p className="mt-2 text-xs font-semibold text-[#0D1117]">
                  O que fazer / perguntar: <span className="font-normal">{item.actionStep}</span>
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* DICIONÁRIO COMPLETO PESQUISÁVEL */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0D1117]">
              Dicionário do Detran & Laudos ({LAUDO_GLOSSARY.length} termos traduzidos)
            </h2>
            <p className="text-sm text-[#4B5563]">
              Pesquise qualquer sigla antes de assustar ou fechar negócio.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={glossarySearch}
              onChange={(e) => setGlossarySearch(e.target.value)}
              placeholder="Buscar Renajud, Gravame, Monta..."
              className="w-full rounded-lg border border-[#D1D5DB] bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredGlossary.map((entry) => (
            <div key={entry.term} className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#0D1117]">{entry.term}</span>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                    entry.severity === "VERMELHO"
                      ? "bg-[#FEF2F2] text-[#DC2626]"
                      : entry.severity === "AMARELO"
                        ? "bg-[#FFFBEB] text-[#D97706]"
                        : "bg-[#ECFDF5] text-[#059669]"
                  }`}
                >
                  {entry.likelyFalsePositive ? "Atenção Falso Positivo" : entry.severity}
                </span>
              </div>
              <h3 className="mt-1.5 font-display text-base font-bold text-[#0D1117]">
                {entry.plainTitle}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">{entry.plainExplanation}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

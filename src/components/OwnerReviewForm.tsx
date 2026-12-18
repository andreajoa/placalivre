"use client";

import { useState } from "react";
import { CheckCircle, SpinnerGap, Star } from "@phosphor-icons/react";
import { trackEvent } from "@/lib/client-analytics";

export interface ReviewDisplayItem {
  id?: string;
  year: number;
  rating: number;
  kmDriven: number;
  pros: string;
  cons: string;
  chronicReported?: string | null;
  maintenanceCostMonthly?: number | null;
  authorName: string;
}

interface OwnerReviewFormProps {
  modelSlug: string;
  brand: string;
  model: string;
  defaultYear?: number;
  initialReviews: ReviewDisplayItem[];
}

export function OwnerReviewForm({
  modelSlug,
  brand,
  model,
  defaultYear = 2022,
  initialReviews,
}: OwnerReviewFormProps) {
  const [reviews, setReviews] = useState<ReviewDisplayItem[]>(initialReviews);
  const [openForm, setOpenForm] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [year, setYear] = useState(defaultYear);
  const [rating, setRating] = useState(5);
  const [kmDriven, setKmDriven] = useState(45000);
  const [maintenanceCostMonthly, setMaintenanceCostMonthly] = useState(350);
  const [pros, setPros] = useState("");
  const [cons, setCons] = useState("");
  const [chronicReported, setChronicReported] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/vehicle/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "REVIEW",
          modelSlug,
          brand,
          model,
          year: Number(year),
          rating: Number(rating),
          kmDriven: Number(kmDriven),
          maintenanceCostMonthly: Number(maintenanceCostMonthly),
          pros: pros.trim(),
          cons: cons.trim(),
          chronicReported: chronicReported.trim() || undefined,
          authorName: authorName.trim(),
        }),
      });
      const json = (await res.json()) as { review?: ReviewDisplayItem; error?: string };
      if (!res.ok || !json.review) {
        setError(json.error || "Preencha pontos positivos e de atenção (mín. 5 caracteres).");
        setSubmitting(false);
        return;
      }
      setReviews((prev) => [json.review!, ...prev]);
      setSavedMsg("Avaliação publicada! Obrigado por ajudar outros compradores no Brasil.");
      setOpenForm(false);
      setPros("");
      setCons("");
      setChronicReported("");
      trackEvent({
        eventType: "TOOL_USE",
        label: `Publicou Opiniao do Dono ${brand} ${model}`,
      });
    } catch {
      setError("Erro ao enviar avaliação.");
    } finally {
      setSubmitting(false);
    }
  }

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
      : "4.5";

  return (
    <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Star size={20} weight="fill" className="text-[#D97706]" />
            <h2 className="font-display text-xl font-bold text-[#0D1117]">
              Opinião Real de Donos do {brand} {model} ({reviews.length})
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Nota média da comunidade: <strong className="font-mono text-[#0D1117]">★ {avgRating}/5,0</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpenForm((v) => !v)}
          className="rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
        >
          {openForm ? "Fechar formulário" : "+ Já teve este carro? Deixe sua opinião"}
        </button>
      </div>

      {savedMsg && (
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#065F46]">
          <CheckCircle size={15} weight="fill" />
          {savedMsg}
        </div>
      )}

      {openForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 text-xs"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-bold text-[#0D1117]">Seu Nome *</label>
              <input
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Ex.: Carlos M."
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#0D1117]">Ano do Carro *</label>
              <input
                required
                type="number"
                min={1995}
                max={2027}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="font-mono w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#0D1117]">Nota (1 a 5) *</label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 font-bold"
              >
                <option value={5}>★★★★★ (5 - Excelente)</option>
                <option value={4}>★★★★☆ (4 - Muito bom)</option>
                <option value={3}>★★★☆☆ (3 - Regular)</option>
                <option value={2}>★★☆☆☆ (2 - Deu trabalho)</option>
                <option value={1}>★☆☆☆☆ (1 - Não recomendo)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#0D1117]">KM rodados</label>
              <input
                type="number"
                min={0}
                value={kmDriven}
                onChange={(e) => setKmDriven(Number(e.target.value))}
                className="font-mono w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-[#065F46]">Pontos Positivos *</label>
              <textarea
                required
                rows={2}
                value={pros}
                onChange={(e) => setPros(e.target.value)}
                placeholder="Ex.: Econômico, manutenção barata, ótimo de revenda..."
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#92400E]">Pontos Negativos / Atenção *</label>
              <textarea
                required
                rows={2}
                value={cons}
                onChange={(e) => setCons(e.target.value)}
                placeholder="Ex.: Suspensão dura, seguro um pouco caro..."
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-[#0D1117]">
                Teve algum defeito crônico? (opcional)
              </label>
              <input
                value={chronicReported}
                onChange={(e) => setChronicReported(e.target.value)}
                placeholder="Ex.: Bomba d'água aos 70 mil km"
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#0D1117]">Gasto médio/mês (R$)</label>
              <input
                type="number"
                min={0}
                value={maintenanceCostMonthly}
                onChange={(e) => setMaintenanceCostMonthly(Number(e.target.value))}
                className="font-mono w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2"
              />
            </div>
          </div>

          {error && <p className="font-bold text-[#DC2626]">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#047857] disabled:opacity-60"
          >
            {submitting && <SpinnerGap size={14} className="animate-spin" />}
            Publicar Opinião do Dono
          </button>
        </form>
      )}

      {reviews.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {reviews.map((rev, idx) => (
            <div key={rev.id || idx} className="rounded-lg border border-[#E2E6EA] p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#0D1117]">
                  {rev.authorName} · {model} {rev.year} ({rev.kmDriven.toLocaleString("pt-BR")} km)
                </span>
                <span className="rounded bg-[#FFFBEB] px-2 py-0.5 font-mono font-bold text-[#B45309]">
                  ★ {rev.rating.toFixed(1)}
                </span>
              </div>
              <p className="mt-2 text-[#065F46]">
                <strong>Pontos positivos:</strong> {rev.pros}
              </p>
              <p className="mt-1 text-[#92400E]">
                <strong>Pontos de atenção:</strong> {rev.cons}
              </p>
              {rev.chronicReported && (
                <p className="mt-1 text-[#991B1B]">
                  <strong>Defeito relatado:</strong> {rev.chronicReported}
                </p>
              )}
              {rev.maintenanceCostMonthly ? (
                <div className="mt-2 font-mono text-[11px] text-[#6B7280]">
                  Manutenção média reportada: R$ {rev.maintenanceCostMonthly}/mês
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

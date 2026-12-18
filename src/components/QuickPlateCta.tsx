"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, SpinnerGap } from "@phosphor-icons/react";
import { isValidPlate, normalizePlate } from "@/lib/plate";
import { trackEvent } from "@/lib/client-analytics";

interface QuickPlateCtaProps {
  heading?: string;
  subtitle?: string;
  contextLabel?: string;
  hintModelSlug?: string;
  defaultUf?: string;
}

export function QuickPlateCta({
  heading = "Puxe a placa grátis agora e descubra antes de pagar sinal",
  subtitle = "Receba FIPE, problemas crônicos, consumo INMETRO, IPVA nos 27 estados e destrave Leilão/Sinistro/Renajud quando precisar.",
  contextLabel = "CTA SEO Guia",
  defaultUf,
}: QuickPlateCtaProps) {
  const router = useRouter();
  const [plate, setPlate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = normalizePlate(plate);
    if (!isValidPlate(clean)) {
      setError("Digite uma placa válida (ex.: BRA2E19 ou ABC1234).");
      return;
    }
    setLoading(true);
    setError(null);
    trackEvent({
      eventType: "SEARCH",
      label: `${contextLabel} · Placa ${clean}`,
      plate: clean,
    });
    try {
      const res = await fetch("/api/vehicle/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plate: clean,
          tier: "FREE_XRAY",
          ufOverride: defaultUf,
        }),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        setError(json.error || "Não foi possível consultar esta placa.");
        setLoading(false);
        return;
      }
      router.push(`/relatorio/${json.id}`);
    } catch {
      setError("Erro de conexão ao consultar placa.");
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border-2 border-[#0D1117] bg-[#0D1117] p-6 text-white">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <div className="max-w-xl space-y-1.5">
          <span className="inline-block rounded bg-[#059669]/20 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#34D399]">
            RAIO-X INTELIGENTE · R$ 0,00
          </span>
          <h2 className="font-display text-xl font-extrabold sm:text-2xl">{heading}</h2>
          <p className="text-xs leading-relaxed text-[#D1D5DB] sm:text-sm">{subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-md space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              maxLength={8}
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              placeholder="ABC1D23"
              aria-label="Digite a placa do veículo"
              className="font-plate flex-1 rounded-lg border-2 border-white/20 bg-white px-4 py-3 text-lg font-extrabold uppercase tracking-widest text-[#0D1117] placeholder:text-[#9CA3AF] focus:border-[#10B981] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#047857] disabled:opacity-60"
            >
              {loading ? <SpinnerGap size={18} className="animate-spin" /> : <ArrowRight size={18} weight="bold" />}
              Consultar Grátis
            </button>
          </div>
          {error && <p className="text-xs font-semibold text-[#FCA5A5]">{error}</p>}
          <div className="flex flex-wrap gap-2 text-[11px] text-[#9CA3AF]">
            <span>Testar exemplo:</span>
            {["BRA2E19", "LEI4F88", "SIN9X01"].map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setPlate(ex)}
                className="font-mono font-bold text-[#34D399] underline hover:text-white"
              >
                {ex}
              </button>
            ))}
          </div>
        </form>
      </div>
    </div>
  );
}

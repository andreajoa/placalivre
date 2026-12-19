"use client";

import { motion, useReducedMotion } from "motion/react";
import { CheckCircle, ShieldWarning, WarningOctagon } from "@phosphor-icons/react";
import type { RiskSignal } from "@/lib/providers/types";

interface SemaforoGaugeProps {
  signal: RiskSignal;
  score: number;
  headline: string;
  summary: string;
  fairPriceBrl?: number;
  fipeBrl?: number;
}

export function SemaforoGauge({
  signal,
  score,
  headline,
  summary,
  fairPriceBrl,
  fipeBrl,
}: SemaforoGaugeProps) {
  const reduce = useReducedMotion();

  const palette =
    signal === "VERDE"
      ? {
          bg: "bg-[#ECFDF5]",
          border: "border-[#059669]",
          badge: "bg-[#059669] text-white",
          text: "text-[#065F46]",
          bar: "bg-[#059669]",
          label: "SINAL VERDE · DADOS CONSULTADOS",
          Icon: CheckCircle,
        }
      : signal === "AMARELO"
        ? {
            bg: "bg-[#FFFBEB]",
            border: "border-[#D97706]",
            badge: "bg-[#D97706] text-white",
            text: "text-[#92400E]",
            bar: "bg-[#D97706]",
            label: "SINAL AMARELO · ATENÇÃO",
            Icon: ShieldWarning,
          }
        : {
            bg: "bg-[#FEF2F2]",
            border: "border-[#DC2626]",
            badge: "bg-[#DC2626] text-white",
            text: "text-[#991B1B]",
            bar: "bg-[#DC2626]",
            label: "SINAL VERMELHO · ALTO RISCO",
            Icon: WarningOctagon,
          };

  const Icon = palette.Icon;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 120, damping: 20 }}
      className={`rounded-xl border-2 p-6 ${palette.bg} ${palette.border} print-card`}
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold tracking-wide ${palette.badge}`}>
              <Icon size={16} weight="fill" />
              {palette.label}
            </span>
            <div className="flex items-center gap-1.5 rounded-lg bg-[#0D1117] px-2.5 py-1">
              <span className={`h-2.5 w-2.5 rounded-full ${signal === "VERDE" ? "bg-[#10B981] ring-2 ring-[#10B981]/50" : "bg-white/20"}`} />
              <span className={`h-2.5 w-2.5 rounded-full ${signal === "AMARELO" ? "bg-[#F59E0B] ring-2 ring-[#F59E0B]/50" : "bg-white/20"}`} />
              <span className={`h-2.5 w-2.5 rounded-full ${signal === "VERMELHO" ? "bg-[#EF4444] ring-2 ring-[#EF4444]/50" : "bg-white/20"}`} />
            </div>
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0D1117]">
            {headline}
          </h2>
          <p className={`text-sm leading-relaxed ${palette.text}`}>{summary}</p>
        </div>

        <div className="flex shrink-0 flex-row items-center gap-4 rounded-xl border border-black/10 bg-white px-5 py-4 md:flex-col md:text-center">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              Nota PlacaLivre
            </div>
            <div className="font-mono text-4xl font-extrabold text-[#0D1117]">
              {score}
              <span className="text-base font-semibold text-[#9CA3AF]">/100</span>
            </div>
          </div>
          <div className="h-2 w-28 overflow-hidden rounded-full bg-[#E5E7EB]">
            <div className={`h-full ${palette.bar}`} style={{ width: `${score}%` }} />
          </div>
          {fairPriceBrl && (
            <div className="text-xs text-[#4B5563]">
              Preço justo sugerido:{" "}
              <strong className="font-mono text-[#0D1117]">
                R$ {fairPriceBrl.toLocaleString("pt-BR")}
              </strong>
              {fipeBrl ? (
                <span className="block text-[11px] text-[#6B7280]">
                  FIPE: R$ {fipeBrl.toLocaleString("pt-BR")}
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

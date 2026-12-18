"use client";

import { useState } from "react";
import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { BRAZIL_MODEL_CATALOG, findVehicleProfileBySlug } from "@/data/brazil-models";
import { calculateMonthlyTco } from "@/lib/ipva-tco";

export default function CompararPage() {
  const [slugs, setSlugs] = useState<string[]>([
    "chevrolet-onix",
    "volkswagen-polo",
    "hyundai-hb20",
  ]);
  const [uf, setUf] = useState("SP");
  const [yearModel, setYearModel] = useState(2022);
  const [monthlyKm, setMonthlyKm] = useState(1000);

  const selected = slugs.map((s) => findVehicleProfileBySlug(s) || BRAZIL_MODEL_CATALOG[0]);

  function updateSlot(index: number, nextSlug: string) {
    setSlugs((prev) => prev.map((v, i) => (i === index ? nextSlug : v)));
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Comparador Lado a Lado & Custo Real Mensal (27 Estados)
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          Coloque até 3 veículos frente a frente e descubra qual pesa menos no seu bolso todo mês (IPVA real do seu estado + seguro + consumo INMETRO + manutenção + desvalorização).
        </p>
      </div>

      {/* Filtros Globais */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E2E6EA] bg-white p-5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-bold text-[#374151]">Estado (IPVA e Isenção)</label>
          <select
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-semibold"
          >
            {BRAZIL_IPVA_RULES.map((st) => (
              <option key={st.uf} value={st.uf}>
                {st.uf} — {st.name} (Carro {st.carRatePct}% · Isento {st.exemptionAgeYears}a)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-[#374151]">Ano-Modelo de Referência</label>
          <input
            type="number"
            min={2000}
            max={2026}
            value={yearModel}
            onChange={(e) => setYearModel(Number(e.target.value) || 2022)}
            className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-[#374151]">
            Quilometragem mensal estimada ({monthlyKm} km/mês)
          </label>
          <input
            type="range"
            min={300}
            max={4000}
            step={100}
            value={monthlyKm}
            onChange={(e) => setMonthlyKm(Number(e.target.value))}
            className="mt-2 w-full accent-[#059669]"
          />
        </div>
      </div>

      {/* 3 Colunas Comparativas */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {selected.map((car, idx) => {
          const tco = calculateMonthlyTco({
            fipeValueBrl: car.avgFipeBrl,
            yearModel,
            uf,
            category: car.category,
            fuelType: car.specs.fuelType,
            monthlyKm,
            cityKmL: car.inmetro.cityGasKmL,
            highwayKmL: car.inmetro.highwayGasKmL,
            electricRangeKm: car.inmetro.electricRangeKm,
            depreciation12mPct: car.depreciation12mPct,
            insuranceScore: car.insuranceScore,
          });
          const highRisks = car.chronicIssues.filter((c) => c.severity === "ALTO").length;

          return (
            <div key={idx} className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-5">
              <select
                value={car.slug}
                onChange={(e) => updateSlot(idx, e.target.value)}
                className="w-full rounded-lg border-2 border-[#0D1117] px-3 py-2.5 text-sm font-bold text-[#0D1117]"
              >
                {BRAZIL_MODEL_CATALOG.map((opt) => (
                  <option key={opt.slug} value={opt.slug}>
                    {opt.brand} {opt.model} ({opt.category})
                  </option>
                ))}
              </select>

              <div className="rounded-xl bg-[#0D1117] p-4 text-white">
                <div className="text-xs text-[#9CA3AF]">Custo mensal real no bolso ({uf})</div>
                <div className="mt-1 font-mono text-3xl font-extrabold text-[#34D399]">
                  R$ {tco.totalMonthlyCashBrl.toLocaleString("pt-BR")}
                  <span className="text-sm font-normal text-[#9CA3AF]">/mês</span>
                </div>
                <div className="mt-1 text-xs text-[#9CA3AF]">
                  R$ {tco.costPerKmBrl.toFixed(2).replace(".", ",")} por km rodado
                </div>
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">FIPE Média</dt>
                  <dd className="font-mono font-bold text-[#0D1117]">R$ {car.avgFipeBrl.toLocaleString("pt-BR")}</dd>
                </div>
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">IPVA {uf} ({tco.isIpvaExempt ? "ISENTO" : `${tco.ipvaRatePct}%`})</dt>
                  <dd className="font-mono font-bold text-[#0D1117]">R$ {tco.ipvaAnnualBrl.toLocaleString("pt-BR")}/ano</dd>
                </div>
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">Combustível / Energia</dt>
                  <dd className="font-mono font-bold text-[#0D1117]">R$ {tco.fuelMonthlyBrl.toFixed(0)}/mês</dd>
                </div>
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">Seguro estimado</dt>
                  <dd className="font-mono font-bold text-[#0D1117]">R$ {tco.insuranceMonthlyBrl.toFixed(0)}/mês</dd>
                </div>
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">Manutenção</dt>
                  <dd className="font-mono font-bold text-[#0D1117]">R$ {tco.maintenanceMonthlyBrl.toFixed(0)}/mês</dd>
                </div>
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">Consumo INMETRO</dt>
                  <dd className="font-mono font-bold text-[#059669]">
                    {car.inmetro.electricRangeKm
                      ? `${car.inmetro.electricRangeKm} km`
                      : `${car.inmetro.cityGasKmL} cid / ${car.inmetro.highwayGasKmL} est`}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">Liquidez / Seguro</dt>
                  <dd className="font-mono font-bold">{car.liquidityScore}/100 · {car.insuranceScore}/100</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6B7280]">Pontos Crônicos Altos</dt>
                  <dd className={`font-bold ${highRisks > 0 ? "text-[#DC2626]" : "text-[#059669]"}`}>
                    {highRisks > 0 ? `${highRisks} alerta(s) alto(s)` : "Nenhum crítico"}
                  </dd>
                </div>
              </dl>

              <p className="rounded-lg bg-[#F6F7F8] p-3 text-xs leading-relaxed text-[#4B5563]">
                {car.summaryVerdict}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

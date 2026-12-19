"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  CarProfile,
  CheckCircle,
  Crosshair,
  Motorcycle,
  Pause,
  Play,
  ShieldWarning,
  WarningOctagon,
} from "@phosphor-icons/react";
import { trackEvent } from "@/lib/client-analytics";

type VehicleMode = "moto" | "car";
type ScanScenario = "risk" | "clean";

interface HotspotPoint {
  id: string;
  label: string;
  badge: string;
  riskImpact: string;
  cleanNote: string;
  riskNote: string;
  xPct: number;
  yPct: number;
}

const MOTO_HOTSPOTS: HotspotPoint[] = [
  {
    id: "bengala",
    label: "Mesa & Bengala",
    badge: "BATIDA / LEILÃO",
    riskImpact: "-30% na FIPE",
    cleanNote: "Sem registro de sinistro de seguradora, queda grave ou leilão com dano estrutural.",
    riskNote: "ALERTA: Moto com passagem por leilão de seguradora (colisão frontal / bengala trocada).",
    xPct: 34,
    yPct: 45,
  },
  {
    id: "painel_moto",
    label: "Painel Digital",
    badge: "KM DE APP/ENTREGA",
    riskImpact: "HODÔMETRO VOLTADO",
    cleanNote: "Quilometragem consistente com ano/modelo e sem salto suspeito de entregas intensivas.",
    riskNote: "ALERTA KM: Indício de uso intenso em aplicativo com hodômetro reduzido antes da revenda!",
    xPct: 42,
    yPct: 24,
  },
  {
    id: "motor_moto",
    label: "Bloco & Chassi",
    badge: "ROUBO / CLONADA",
    riskImpact: "1 FURTO A CADA 2 MIN",
    cleanNote: "Validação do número de chassi e motor na Base Nacional (BIN) contra motos dublês/furtadas.",
    riskNote: "RISCO CRÍTICO: Conferir chassi no pescoço da direção e numeração original do motor antes do Pix!",
    xPct: 50,
    yPct: 60,
  },
  {
    id: "tanque",
    label: "Gravame & Consórcio",
    badge: "ALIENAÇÃO B3",
    riskImpact: "IMPEDE TRANSF.",
    cleanNote: "Livre de financiamento ou consórcio ativo na B3/SNG — pronta para transferir no cartório.",
    riskNote: "GRAVAME ATIVO: Moto ainda alienada a banco/consórcio — só pague com boleto de quitação direta.",
    xPct: 51,
    yPct: 33,
  },
  {
    id: "quadro",
    label: "RENAJUD & Restrições",
    badge: "BLOQUEIO JUDICIAL",
    riskImpact: "APREENSÃO BLITZ",
    cleanNote: "Sem impedimento judicial ou administrativo que trave o licenciamento anual.",
    riskNote: "BLOQUEIO RENAJUD: Restrição judicial ativa impede emissão do CRLV-e no Detran.",
    xPct: 64,
    yPct: 42,
  },
  {
    id: "rabeta",
    label: "Placa, IPVA & FIPE",
    badge: "ISENÇÃO ATÉ 170cc",
    riskImpact: "ECONOMIA REAL",
    cleanNote: "Calcula FIPE real da moto, multas e checa isenção de IPVA para motos até 170cc por estado.",
    riskNote: "MULTAS PENDENTES: R$ 1.180 em infrações + licenciamento vencido — abata na negociação!",
    xPct: 79,
    yPct: 42,
  },
];

const CAR_HOTSPOTS: HotspotPoint[] = [
  {
    id: "longarina",
    label: "Longarina & Frente",
    badge: "LEILÃO / SINISTRO",
    riskImpact: "-35% na FIPE",
    cleanNote: "Sem registro de colisão estrutural, média/grande monta ou passagem por leilão de seguradora.",
    riskNote: "ALERTA: Colisão frontal registrada em leilão de seguradora (Média Monta) — risco de recusa em seguro!",
    xPct: 24,
    yPct: 56,
  },
  {
    id: "motor",
    label: "Motor & Câmbio",
    badge: "CRÔNICOS + RECALL",
    riskImpact: "R$ 4.500–12.000",
    cleanNote: "Verificação de problemas crônicos conhecidos do modelo + chamados oficiais de Recall SENATRAN.",
    riskNote: "ALERTA: Modelo com histórico crítico (correia banhada a óleo / trocador de calor) e recall pendente.",
    xPct: 33,
    yPct: 42,
  },
  {
    id: "hodometro",
    label: "Painel & Hodômetro",
    badge: "KM ADULTERADA",
    riskImpact: "FRAUDE COMUM",
    cleanNote: "Linha do tempo de KM coerente entre revisões, vistorias e anúncios monitorados.",
    riskNote: "ALERTA KM VOLTADA: Anúncio anterior marcava 112.500 km e o painel atual exibe 59.000 km!",
    xPct: 48,
    yPct: 34,
  },
  {
    id: "chassi",
    label: "Chassi & BIN",
    badge: "ROUBO / DUBLÊ",
    riskImpact: "BLOQUEIO TOTAL",
    cleanNote: "Decodificação VIN ISO 3779 + localizador exato de gravação do chassi e número do motor.",
    riskNote: "ATENÇÃO: Confira remarcação de chassi e alerta de roubo/furto antes de transferir qualquer sinal.",
    xPct: 60,
    yPct: 57,
  },
  {
    id: "renajud",
    label: "Justiça & Gravame",
    badge: "RENAJUD / B3",
    riskImpact: "IMPEDE TRANSF.",
    cleanNote: "Zero bloqueios judiciais no CNJ/RENAJUD e financiamento quitado (sem gravame ativo).",
    riskNote: "BLOQUEIO JUDICIAL ATIVO: Restrição RENAJUD impede transferência e gera risco de apreensão.",
    xPct: 67,
    yPct: 30,
  },
  {
    id: "placa",
    label: "Placa & Débitos",
    badge: "IPVA + MULTAS",
    riskImpact: "DESCONTO NA MESA",
    cleanNote: "Consulta IPVA nos 27 estados, licenciamento e valor exato de multas para abater do preço.",
    riskNote: "DÉBITOS EM ABERTO: R$ 3.240,50 em IPVA e multas vencidas — exija desconto integral!",
    xPct: 84,
    yPct: 44,
  },
];

const SWITCH_INTERVAL_MS = 5500;

export function Vehicle3DScanner() {
  // Começa na Moto 3D, depois muda para Carro 3D e vai intercalando automaticamente!
  const [mode, setMode] = useState<VehicleMode>("moto");
  const [scenario, setScenario] = useState<ScanScenario>("risk");
  const [autoCycle, setAutoCycle] = useState(true);
  const [activeHotspotIdx, setActiveHotspotIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  // Intercala automaticamente entre Moto 3D ↔ Carro 3D a cada 5,5 segundos
  useEffect(() => {
    if (!autoCycle) return;
    const timer = setInterval(() => {
      setMode((prev) => (prev === "moto" ? "car" : "moto"));
      setActiveHotspotIdx((prev) => (prev + 1) % 6);
    }, SWITCH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [autoCycle]);

  // Alterna ponto diagnóstico enquanto exibe o veículo
  useEffect(() => {
    const hsTimer = setInterval(() => {
      setActiveHotspotIdx((prev) => (prev + 1) % 6);
    }, 2750);
    return () => clearInterval(hsTimer);
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - ny) * 14,
      ry: (nx - 0.5) * 18,
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
    });
  }

  function resetTilt() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  }

  const hotspots = mode === "moto" ? MOTO_HOTSPOTS : CAR_HOTSPOTS;
  const activeHotspot = hotspots[activeHotspotIdx] || hotspots[0];
  const isRisk = scenario === "risk";
  const imageSrc = mode === "moto" ? "/images/hero-moto-3d.jpg" : "/images/hero-carro-3d.jpg";

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#0D1117] bg-[#080B10] text-white shadow-2xl">
      <p className="bg-slate-800 px-4 py-2 text-xs font-semibold text-white">Simulação com dados fictícios · sem consulta ao veículo</p>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0D1117] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode("moto");
              trackEvent({ eventType: "TOOL_USE", label: "Scanner 3D Modo Moto" });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
              mode === "moto"
                ? "bg-[#059669] text-white shadow-sm"
                : "bg-white/10 text-[#D1D5DB] hover:bg-white/20"
            }`}
          >
            <Motorcycle size={15} weight="bold" />
            Moto 3D
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("car");
              trackEvent({ eventType: "TOOL_USE", label: "Scanner 3D Modo Carro" });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
              mode === "car"
                ? "bg-[#059669] text-white shadow-sm"
                : "bg-white/10 text-[#D1D5DB] hover:bg-white/20"
            }`}
          >
            <CarProfile size={15} weight="bold" />
            Carro 3D
          </button>
          <button
            type="button"
            onClick={() => setAutoCycle((v) => !v)}
            title={autoCycle ? "Pausar troca automática Moto/Carro" : "Ativar troca automática Moto/Carro"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#D1D5DB] hover:bg-white/15 hover:text-white"
          >
            {autoCycle ? <Pause size={13} weight="bold" /> : <Play size={13} weight="bold" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScenario("risk")}
            className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-extrabold uppercase transition ${
              isRisk
                ? "bg-[#DC2626] text-white"
                : "border border-white/15 text-[#9CA3AF] hover:text-white"
            }`}
          >
            Alerta Leilão/KM
          </button>
          <button
            type="button"
            onClick={() => setScenario("clean")}
            className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-extrabold uppercase transition ${
              !isRisk
                ? "bg-[#059669] text-white"
                : "border border-white/15 text-[#9CA3AF] hover:text-white"
            }`}
          >
            Limpo
          </button>
        </div>
      </div>

      {/* Palco 3D Fotorrealista: Moto 3D ⇄ Carro 3D com Tilt 3D, Laser X-Ray e Hotspots */}
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={resetTilt}
        className="scene-3d relative aspect-[16/10] w-full overflow-hidden bg-[#080B10] select-none"
      >
        <div
          className="plate-3d-card relative h-full w-full transition-transform duration-200 ease-out"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.03)`,
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, rotateY: -22, scale: 0.92 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, rotateY: 22, scale: 0.92 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="relative h-full w-full"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageSrc}
                alt={
                  mode === "moto"
                    ? "Moto 3D em Raio-X PlacaLivre"
                    : "Carro SUV 3D em Raio-X PlacaLivre"
                }
                className="h-full w-full object-cover object-center"
              />

              {/* Reflexo holográfico seguindo o cursor */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 mix-blend-screen opacity-45"
                style={{
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, ${
                    isRisk ? "rgba(239,68,68,0.38)" : "rgba(16,185,129,0.42)"
                  }, transparent 52%)`,
                }}
              />

              {/* Laser Scanner Raio-X varrendo o veículo 3D */}
              <div
                aria-hidden="true"
                className={`laser-sweep-bar pointer-events-none absolute inset-y-0 w-16 ${
                  isRisk ? "laser-sweep-red" : ""
                }`}
              />

              {/* 6 Hotspots diagnósticos posicionados nas peças reais da Moto 3D e do Carro 3D */}
              {hotspots.map((hs, idx) => {
                const isActive = idx === activeHotspotIdx;
                const isDangerNode = isRisk && (idx === 0 || idx === 1 || idx === 4);
                return (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => setActiveHotspotIdx(idx)}
                    style={{ left: `${hs.xPct}%`, top: `${hs.yPct}%` }}
                    aria-label={`${hs.label} — ${hs.badge}`}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                  >
                    <span
                      className={`absolute inset-0 -m-2.5 rounded-full ${
                        isActive ? "animate-ping" : ""
                      } ${isDangerNode ? "bg-[#EF4444]/45" : "bg-[#10B981]/45"}`}
                    />
                    <span
                      className={`relative flex h-4 w-4 items-center justify-center rounded-full border-2 border-white shadow-lg transition-transform ${
                        isActive ? "scale-125" : "scale-95 group-hover:scale-115"
                      } ${isDangerNode ? "bg-[#DC2626]" : "bg-[#059669]"}`}
                    />
                    {isActive && (
                      <span
                        className={`pointer-events-none absolute left-1/2 bottom-full mb-2 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-1 font-mono text-[10px] font-extrabold text-white shadow-xl backdrop-blur-sm ${
                          isDangerNode
                            ? "border-[#EF4444] bg-[#0D1117]/92"
                            : "border-[#10B981] bg-[#0D1117]/92"
                        }`}
                      >
                        {hs.label} · {hs.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* HUD Superior Esquerdo */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 rounded bg-black/75 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#34D399] backdrop-blur-xs">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#34D399]" />
            {mode === "moto" ? "RAIO-X 3D · MOTO" : "RAIO-X 3D · CARRO"}
          </span>
          <span className="rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-[#D1D5DB]">
            {autoCycle ? "Intercalando Moto ⇄ Carro 3D" : "Modo manual"}
          </span>
        </div>

        {/* Badge Semáforo em Tempo Real */}
        <div className="pointer-events-none absolute right-3 top-3">
          <div
            className={`rounded-lg border px-2.5 py-1.5 text-right font-mono text-[10px] font-extrabold backdrop-blur-xs ${
              isRisk
                ? "border-[#DC2626] bg-[#0D1117]/85 text-[#FCA5A5]"
                : "border-[#059669] bg-[#0D1117]/85 text-[#6EE7B7]"
            }`}
          >
            <div>{isRisk ? "SEMÁFORO VERMELHO" : "SEMÁFORO VERDE"}</div>
            <div className="text-sm text-white">{isRisk ? "31/100" : "94/100"}</div>
          </div>
        </div>

        {/* Barra de progresso da transição automática Moto ↔ Carro */}
        {autoCycle && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/10">
            <motion.div
              key={`${mode}-${autoCycle}`}
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: SWITCH_INTERVAL_MS / 1000, ease: "linear" }}
              className={`h-full ${isRisk ? "bg-[#EF4444]" : "bg-[#10B981]"}`}
            />
          </div>
        )}
      </div>

      {/* Seletor rápido dos 6 pontos de inspeção */}
      <div className="border-t border-white/10 bg-[#0D1117] px-4 py-3.5">
        <div className="flex flex-wrap gap-1.5">
          {hotspots.map((hs, idx) => (
            <button
              key={hs.id}
              type="button"
              onClick={() => setActiveHotspotIdx(idx)}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                idx === activeHotspotIdx
                  ? isRisk
                    ? "bg-[#DC2626] text-white"
                    : "bg-[#059669] text-white"
                  : "bg-white/5 text-[#9CA3AF] hover:bg-white/15 hover:text-white"
              }`}
            >
              <Crosshair size={12} weight="bold" />
              {hs.label}
            </button>
          ))}
        </div>

        {/* Diagnóstico vivo do ponto selecionado */}
        <div
          className={`mt-3 rounded-xl border p-3.5 ${
            isRisk
              ? "border-[#DC2626]/50 bg-[#DC2626]/10"
              : "border-[#059669]/50 bg-[#059669]/10"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white">
              {isRisk ? (
                <WarningOctagon size={16} weight="fill" className="text-[#F87171]" />
              ) : (
                <CheckCircle size={16} weight="fill" className="text-[#34D399]" />
              )}
              {activeHotspot.label} · {activeHotspot.badge}
            </div>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                isRisk ? "bg-[#DC2626] text-white" : "bg-[#059669] text-white"
              }`}
            >
              {activeHotspot.riskImpact}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#E5E7EB]">
            {isRisk ? activeHotspot.riskNote : activeHotspot.cleanNote}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#9CA3AF]">
              <ShieldWarning size={13} className="text-[#FBBF24]" />
              Consulta completa para carros, motos e caminhonetes no Brasil
            </span>
            <Link
              href={mode === "car" ? "/placa/LEI4F88" : "/consultar"}
              className="inline-flex items-center gap-1 font-bold text-[#34D399] hover:underline"
            >
              {mode === "car" ? "Abrir exemplo fictício" : "Consultar placa de moto"}
              <ArrowRight size={13} weight="bold" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

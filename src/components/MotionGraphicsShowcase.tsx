"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import {
  ArrowRight,
  CarProfile,
  CheckCircle,
  Motorcycle,
  ShieldWarning,
  Sparkle,
  Stack,
  WarningOctagon,
} from "@phosphor-icons/react";

function AnimatedCounter({
  target,
  prefix = "",
  suffix = "",
  decimals = 0,
}: {
  target: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setVal(target);
      return;
    }
    const start = performance.now();
    const duration = 1150;
    let raf = 0;

    function tick(now: number) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, target]);

  const formatted =
    decimals > 0
      ? val.toFixed(decimals).replace(".", ",")
      : Math.round(val).toLocaleString("pt-BR");

  return (
    <span ref={ref} className="font-mono tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

const LAYERS_3D = [
  {
    id: "layer1",
    level: "CAMADA 01 · GRÁTIS NA HORA",
    title: "Raio-X Inteligente (Carro & Moto)",
    color: "border-[#059669] bg-[#ECFDF5]",
    badge: "bg-[#059669] text-white",
    text: "Tabela FIPE + curva 12m, problemas crônicos conhecidos, cesta de peças, consumo INMETRO, IPVA nos 27 estados (incluindo motos até 170cc) e Detector de Anúncio Falso.",
    saving: "Custo R$ 0,00 · Instantâneo",
  },
  {
    id: "layer2",
    level: "CAMADA 02 · PASSADO OCULTO",
    title: "Leilão, Sinistro, Fotos & KM Voltada",
    color: "border-[#D97706] bg-[#FFFBEB]",
    badge: "bg-[#D97706] text-white",
    text: "Cruza pátios de leilão (banco e seguradora), indício de batida (Pequena/Média/Grande Monta), fotos de anúncios antigos e linha do tempo de KM para pegar hodômetro adulterado.",
    saving: "Evita prejuízo de R$ 15 mil a R$ 40 mil",
  },
  {
    id: "layer3",
    level: "CAMADA 03 · BLINDAGEM JURÍDICA",
    title: "Roubo, RENAJUD, Gravame & Multas",
    color: "border-[#DC2626] bg-[#FEF2F2]",
    badge: "bg-[#DC2626] text-white",
    text: "Checa bloqueios judiciais (CNJ/RENAJUD), roubo/furto, financiamento ativo na B3 (Gravame), débitos estaduais e traduz tudo em Semáforo Verde/Amarelo/Vermelho.",
    saving: "Evita apreensão em blitz e trava no Detran",
  },
];

export function MotionGraphicsShowcase() {
  const [plateMode, setPlateMode] = useState<"car" | "moto">("car");
  const [tilt, setTilt] = useState({ rx: -6, ry: 10, gx: 50, gy: 50 });
  const [activeLayer, setActiveLayer] = useState(1);
  const [exploded, setExploded] = useState(true);

  function handlePlateMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - ny) * 24,
      ry: (nx - 0.5) * 28,
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
    });
  }

  function resetTilt() {
    setTilt({ rx: -6, ry: 10, gx: 50, gy: 50 });
  }

  const currentLayer = LAYERS_3D[activeLayer] || LAYERS_3D[0];

  return (
    <section className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6">
      {/* 1. ODÔMETRO CINÉTICO DE MOTION GRAPHICS (DADOS REAIS DO MERCADO BRASILEIRO) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.45 }}
        className="grid grid-cols-2 gap-4 rounded-2xl border border-[#E2E6EA] bg-[#0D1117] p-6 text-white lg:grid-cols-4"
      >
        <div className="space-y-1 border-white/10 lg:border-r lg:pr-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#F87171]">
            GOLPES EM USADOS / ANO (BR)
          </div>
          <div className="text-2xl font-extrabold text-white sm:text-3xl">
            <AnimatedCounter target={3.5} prefix="R$ " suffix=" bi" decimals={1} />
          </div>
          <p className="text-[11px] text-[#9CA3AF]">
            Falso intermediário, leilão oculto e KM adulterada em carros e motos.
          </p>
        </div>

        <div className="space-y-1 border-white/10 lg:border-r lg:pr-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FBBF24]">
            PERDA MÉDIA DE LEILÃO OCULTO
          </div>
          <div className="text-2xl font-extrabold text-[#FBBF24] sm:text-3xl">
            <AnimatedCounter target={35} prefix="-" suffix="%" />
          </div>
          <p className="text-[11px] text-[#9CA3AF]">
            Desvalorização na revenda + recusa de seguro em média/grande monta.
          </p>
        </div>

        <div className="space-y-1 border-white/10 lg:border-r lg:pr-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
            PÁGINAS DE MODELOS + ESTADOS
          </div>
          <div className="text-2xl font-extrabold text-[#34D399] sm:text-3xl">
            <AnimatedCounter target={350} suffix="+" />
          </div>
          <p className="text-[11px] text-[#9CA3AF]">
            Fichas por ano-modelo, crônicos reais, FIPE e regras de IPVA nos 27 estados.
          </p>
        </div>

        <div className="space-y-1">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
            TEMPO DO RAIO-X NA TELA
          </div>
          <div className="text-2xl font-extrabold text-white sm:text-3xl">
            <AnimatedCounter target={5} suffix=" seg" />
          </div>
          <p className="text-[11px] text-[#9CA3AF]">
            Semáforo humano Verde/Amarelo/Vermelho para carro ou moto no celular.
          </p>
        </div>
      </motion.div>

      {/* 2. MOTION GRAPHICS 3D: PLACA MERCOSUL 3D HOLOGRÁFICA (CARRO/MOTO) + PILHA ISOMÉTRICA 3D */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Esquerda: Placa Mercosul 3D Interativa (Carro e Moto) */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5 }}
          className="flex flex-col justify-between rounded-2xl border border-[#E2E6EA] bg-white p-6 lg:col-span-5"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#047857]">
                <Sparkle size={12} weight="fill" />
                PLACA 3D INTERATIVA · CARRO &amp; MOTO
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setPlateMode("car")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    plateMode === "car"
                      ? "bg-[#0D1117] text-white"
                      : "bg-[#F6F7F8] text-[#4B5563] hover:text-[#0D1117]"
                  }`}
                >
                  <CarProfile size={13} weight="bold" /> Carro
                </button>
                <button
                  type="button"
                  onClick={() => setPlateMode("moto")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    plateMode === "moto"
                      ? "bg-[#0D1117] text-white"
                      : "bg-[#F6F7F8] text-[#4B5563] hover:text-[#0D1117]"
                  }`}
                >
                  <Motorcycle size={13} weight="bold" /> Moto
                </button>
              </div>
            </div>

            <h3 className="mt-3 font-display text-xl font-extrabold text-[#0D1117]">
              Uma única placa revela o passado inteiro do {plateMode === "car" ? "carro" : "moto"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
              Passe o mouse ou arraste sobre a placa 3D abaixo — o PlacaLivre aceita placa Mercosul e cinza antiga de carros, motos, caminhonetes e utilitários.
            </p>
          </div>

          {/* Palco CSS 3D Perspective da Placa */}
          <div
            onPointerMove={handlePlateMove}
            onPointerLeave={resetTilt}
            className="scene-3d my-6 flex min-h-[195px] items-center justify-center rounded-xl bg-gradient-to-br from-[#0D1117] via-[#111827] to-[#064E3B] p-6"
          >
            <div
              className="plate-3d-card relative select-none transition-transform duration-150 ease-out"
              style={{
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
            >
              {/* Camada de profundidade metálica traseira */}
              <div
                aria-hidden="true"
                className={`absolute inset-0 rounded-xl bg-[#94A3B8] ${
                  plateMode === "car" ? "w-[270px] h-[96px]" : "w-[186px] h-[142px]"
                }`}
                style={{ transform: "translateZ(-10px)" }}
              />

              {/* Face frontal Mercosul com brilho holográfico seguindo o ponteiro */}
              <div
                className={`relative overflow-hidden rounded-xl border-[3px] border-[#0D1117] bg-white shadow-2xl ${
                  plateMode === "car" ? "w-[270px] h-[96px]" : "w-[186px] h-[142px]"
                }`}
                style={{ transform: "translateZ(6px)" }}
              >
                {/* Faixa azul oficial Mercosul */}
                <div className="flex h-6 items-center justify-between bg-[#003399] px-3 text-[9px] font-extrabold tracking-widest text-white">
                  <span>MERCOSUL</span>
                  <span>BRASIL</span>
                  <span className="rounded-xs bg-[#059669] px-1 text-[8px]">BR</span>
                </div>

                {/* Caracteres da Placa (horizontal p/ carro, 2 linhas p/ moto!) */}
                {plateMode === "car" ? (
                  <div className="flex h-[68px] items-center justify-center">
                    <span className="font-plate text-4xl font-black tracking-[0.14em] text-[#0D1117]">
                      BRA2E19
                    </span>
                  </div>
                ) : (
                  <div className="flex h-[112px] flex-col items-center justify-center leading-none">
                    <span className="font-plate text-3xl font-black tracking-[0.16em] text-[#0D1117]">
                      MTO
                    </span>
                    <span className="font-plate mt-1 text-4xl font-black tracking-[0.14em] text-[#0D1117]">
                      4G26
                    </span>
                  </div>
                )}

                {/* Feixe holográfico 3D seguindo o cursor + scanner laser */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-45"
                  style={{
                    background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(16,185,129,0.55), transparent 58%)`,
                  }}
                />
                <div aria-hidden="true" className="laser-sweep-bar pointer-events-none absolute inset-y-0 w-10" />
              </div>

              {/* Chip flutuante elevado em Z */}
              <div
                className="pointer-events-none absolute -bottom-3 -right-3 rounded-lg border border-[#34D399] bg-[#0D1117] px-2.5 py-1 font-mono text-[10px] font-extrabold text-[#34D399] shadow-lg"
                style={{ transform: "translateZ(26px)" }}
              >
                {plateMode === "car" ? "CARRO · FIPE + LEILÃO OK" : "MOTO · ROUBO + KM OK"}
              </div>
            </div>
          </div>

          <Link
            href="/consultar"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#047857]"
          >
            Testar minha placa de {plateMode === "car" ? "carro" : "moto"} agora
            <ArrowRight size={15} weight="bold" />
          </Link>
        </motion.div>

        {/* Direita: Pilha Isométrica 3D Explodida (3 Camadas de Dados do PlacaLivre) */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="flex flex-col justify-between rounded-2xl border border-[#E2E6EA] bg-white p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded bg-[#FFFBEB] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#B45309]">
                <Stack size={12} weight="bold" />
                ARQUITETURA DE RAIO-X EM 3 CAMADAS 3D
              </span>
              <h3 className="mt-2 font-display text-xl font-extrabold text-[#0D1117]">
                O que o PlacaLivre cruza em segundos (e o Detran grátis esconde)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              className="rounded-lg border border-[#D1D5DB] bg-[#F6F7F8] px-3 py-1.5 text-[11px] font-bold text-[#0D1117] hover:border-[#059669]"
            >
              {exploded ? "Compactar camadas 3D" : "Expandir camadas 3D"}
            </button>
          </div>

          <div className="my-5 grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
            {/* Pilha Isométrica 3D Interativa */}
            <div className="scene-3d flex h-[230px] items-center justify-center md:col-span-6">
              <div className="iso-stack-3d relative h-[150px] w-[220px]">
                {LAYERS_3D.map((layer, idx) => {
                  const isSelected = idx === activeLayer;
                  const zOffset = exploded ? (2 - idx) * 44 : (2 - idx) * 14;
                  const lift = isSelected ? 12 : 0;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setActiveLayer(idx)}
                      style={{
                        transform: `translateZ(${zOffset + lift}px)`,
                      }}
                      className={`absolute inset-0 flex flex-col justify-between rounded-xl border-2 p-3.5 text-left shadow-xl transition-all duration-500 ${
                        layer.color
                      } ${isSelected ? "ring-2 ring-[#0D1117] ring-offset-2" : "opacity-85 hover:opacity-100"}`}
                    >
                      <span
                        className={`inline-block w-fit rounded px-2 py-0.5 font-mono text-[9px] font-extrabold ${layer.badge}`}
                      >
                        {layer.level}
                      </span>
                      <div>
                        <div className="font-display text-sm font-extrabold text-[#0D1117]">
                          {layer.title}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] font-bold text-[#374151]">
                          {layer.saving}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Painel Explicativo da Camada Selecionada */}
            <div className="space-y-3 md:col-span-6">
              <div className="flex gap-1.5">
                {LAYERS_3D.map((l, idx) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setActiveLayer(idx)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                      idx === activeLayer
                        ? "bg-[#0D1117] text-white"
                        : "bg-[#F6F7F8] text-[#4B5563] hover:text-[#0D1117]"
                    }`}
                  >
                    Camada 0{idx + 1}
                  </button>
                ))}
              </div>

              <div className={`rounded-xl border-2 p-4 ${currentLayer.color}`}>
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0D1117]">
                  {activeLayer === 0 ? (
                    <CheckCircle size={17} weight="fill" className="text-[#059669]" />
                  ) : activeLayer === 1 ? (
                    <ShieldWarning size={17} weight="fill" className="text-[#D97706]" />
                  ) : (
                    <WarningOctagon size={17} weight="fill" className="text-[#DC2626]" />
                  )}
                  {currentLayer.title}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#374151]">{currentLayer.text}</p>
                <div className="mt-3 inline-block rounded bg-white px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#0D1117] shadow-xs">
                  {currentLayer.saving}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F4F6] pt-3 text-xs text-[#4B5563]">
            <span>Cache inteligente de 3 camadas: entrega instantânea e preço abaixo da Olho no Carro.</span>
            <Link href="/planos" className="inline-flex items-center gap-1 font-bold text-[#059669] hover:underline">
              Ver Planos &amp; Combos <ArrowRight size={13} weight="bold" />
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CarProfile,
  CheckCircle,
  Crosshair,
  HandGrabbing,
  Motorcycle,
  ShieldWarning,
  WarningOctagon,
} from "@phosphor-icons/react";
import { trackEvent } from "@/lib/client-analytics";

type VehicleMode = "car" | "moto";
type ScanScenario = "clean" | "risk";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Edge3D {
  a: number;
  b: number;
  group: "body" | "chassis" | "wheel" | "accent" | "damage";
}

interface Hotspot3D {
  id: string;
  label: string;
  badge: string;
  riskImpact: string;
  cleanNote: string;
  riskNote: string;
  pos: Vec3;
}

interface Mesh3D {
  verts: Vec3[];
  edges: Edge3D[];
  wheelCenters: Array<{ x: number; y: number; z: number; r: number; width: number }>;
}

const CAR_HOTSPOTS: Hotspot3D[] = [
  {
    id: "longarina",
    label: "Longarina & Frente",
    badge: "LEILÃO / SINISTRO",
    riskImpact: "-35% na FIPE",
    cleanNote: "Sem registro de colisão estrutural, média/grande monta ou passagem por leilão de seguradora.",
    riskNote: "ALERTA: Colisão frontal registrada em leilão de seguradora (Média Monta) — risco de recusa em seguro!",
    pos: { x: 1.85, y: 0.25, z: 0.55 },
  },
  {
    id: "motor",
    label: "Motor & Câmbio",
    badge: "CRÔNICOS + RECALL",
    riskImpact: "R$ 4.500–12.000",
    cleanNote: "Verificação de problemas crônicos conhecidos do modelo + chamados oficiais de Recall SENATRAN.",
    riskNote: "ALERTA: Modelo com histórico crítico (correia banhada a óleo / trocador de calor) e recall pendente.",
    pos: { x: 1.25, y: 0.42, z: 0.0 },
  },
  {
    id: "hodometro",
    label: "Painel & Hodômetro",
    badge: "KM ADULTERADA",
    riskImpact: "FRAUDE COMUM",
    cleanNote: "Linha do tempo de KM coerente entre revisões, vistorias e anúncios monitorados.",
    riskNote: "ALERTA KM VOLTADA: Anúncio anterior marcava 112.500 km e o painel atual exibe 59.000 km!",
    pos: { x: 0.35, y: 0.78, z: 0.35 },
  },
  {
    id: "chassi",
    label: "Chassi & BIN",
    badge: "ROUBO / DUBLÊ",
    riskImpact: "BLOQUEIO TOTAL",
    cleanNote: "Decodificação VIN ISO 3779 + localizador exato de gravação do chassi e número do motor.",
    riskNote: "ATENÇÃO: Confira remarcação de chassi e alerta de roubo/furto antes de transferir qualquer sinal.",
    pos: { x: -0.1, y: 0.15, z: -0.68 },
  },
  {
    id: "renajud",
    label: "Justiça & Gravame",
    badge: "RENAJUD / B3",
    riskImpact: "IMPEDE TRANSF.",
    cleanNote: "Zero bloqueios judiciais no CNJ/RENAJUD e financiamento quitado (sem gravame ativo).",
    riskNote: "BLOQUEIO JUDICIAL ATIVO: Restrição RENAJUD impede transferência e gera risco de apreensão.",
    pos: { x: -0.65, y: 0.92, z: 0.0 },
  },
  {
    id: "placa",
    label: "Placa & Débitos",
    badge: "IPVA + MULTAS",
    riskImpact: "DESCONTO NA MESA",
    cleanNote: "Consulta IPVA nos 27 estados, licenciamento e valor exato de multas para abater do preço.",
    riskNote: "DÉBITOS EM ABERTO: R$ 3.240,50 em IPVA e multas vencidas — exija desconto integral!",
    pos: { x: -2.05, y: 0.32, z: 0.0 },
  },
];

const MOTO_HOTSPOTS: Hotspot3D[] = [
  {
    id: "bengala",
    label: "Mesa & Bengala",
    badge: "BATIDA / LEILÃO",
    riskImpact: "-30% na FIPE",
    cleanNote: "Sem registro de sinistro de seguradora, queda grave ou leilão com dano estrutural.",
    riskNote: "ALERTA: Moto com passagem por leilão de seguradora (colisão frontal / bengala trocada).",
    pos: { x: 1.38, y: 0.72, z: 0.0 },
  },
  {
    id: "painel_moto",
    label: "Painel Digital",
    badge: "KM DE APP/ENTREGA",
    riskImpact: "HODÔMETRO VOLTADO",
    cleanNote: "Quilometragem consistente com ano/modelo e sem salto suspeito de entregas intensivas.",
    riskNote: "ALERTA KM: Indício de uso intenso em aplicativo com hodômetro reduzido antes da revenda!",
    pos: { x: 0.92, y: 1.12, z: 0.12 },
  },
  {
    id: "motor_moto",
    label: "Bloco & Chassi",
    badge: "ROUBO / CLONADA",
    riskImpact: "1 FURTO A CADA 2 MIN",
    cleanNote: "Validação do número de chassi e motor na Base Nacional (BIN) contra motos dublês/furtadas.",
    riskNote: "RISCO CRÍTICO: Conferir chassi no pescoço da direção e numeração original do motor antes do Pix!",
    pos: { x: 0.15, y: 0.32, z: 0.25 },
  },
  {
    id: "tanque",
    label: "Gravame & Consórcio",
    badge: "ALIENAÇÃO B3",
    riskImpact: "IMPEDE TRANSF.",
    cleanNote: "Livre de financiamento ou consórcio ativo na B3/SNG — pronta para transferir no cartório.",
    riskNote: "GRAVAME ATIVO: Moto ainda alienada a banco/consórcio — só pague com boleto de quitação direta.",
    pos: { x: 0.35, y: 0.88, z: -0.18 },
  },
  {
    id: "quadro",
    label: "RENAJUD & Restrições",
    badge: "BLOQUEIO JUDICIAL",
    riskImpact: "APREENSÃO BLITZ",
    cleanNote: "Sem impedimento judicial ou administrativo que trave o licenciamento anual.",
    riskNote: "BLOQUEIO RENAJUD: Restrição judicial ativa impede emissão do CRLV-e no Detran.",
    pos: { x: -0.58, y: 0.65, z: 0.0 },
  },
  {
    id: "rabeta",
    label: "Placa, IPVA & FIPE",
    badge: "ISENÇÃO ATÉ 170cc",
    riskImpact: "ECONOMIA REAL",
    cleanNote: "Calcula FIPE real da moto, multas e checa isenção de IPVA para motos até 170cc por estado.",
    riskNote: "MULTAS PENDENTES: R$ 1.180 em infrações + licenciamento vencido — abata na negociação!",
    pos: { x: -1.48, y: 0.68, z: 0.0 },
  },
];

function buildCarMesh(): Mesh3D {
  const verts: Vec3[] = [];
  const edges: Edge3D[] = [];
  const addV = (x: number, y: number, z: number) => {
    verts.push({ x, y, z });
    return verts.length - 1;
  };
  const addE = (a: number, b: number, group: Edge3D["group"] = "body") => {
    edges.push({ a, b, group });
  };

  // Perfil lateral esculpido de SUV/Sedan esportivo (espelhado esquerda/direita)
  const profile: Array<[number, number, number]> = [
    [2.12, 0.12, 0.78],  // 0: bumper front bottom
    [2.18, 0.42, 0.80],  // 1: nose tip
    [1.96, 0.58, 0.78],  // 2: hood front
    [1.10, 0.66, 0.82],  // 3: windshield base
    [0.42, 1.16, 0.66],  // 4: roof front
    [-0.86, 1.14, 0.66], // 5: roof rear
    [-1.62, 0.72, 0.78], // 6: rear glass base
    [-2.10, 0.64, 0.78], // 7: trunk/spoiler lip
    [-2.14, 0.24, 0.78], // 8: rear bumper bottom
    [-1.78, 0.06, 0.80], // 9: rear rocker
    [1.72, 0.06, 0.80],  // 10: front rocker
  ];

  const leftIdx = profile.map(([x, y, z]) => addV(x, y, -z));
  const rightIdx = profile.map(([x, y, z]) => addV(x, y, z));

  for (let i = 0; i < profile.length; i++) {
    const next = (i + 1) % profile.length;
    const isFrontDamage = i <= 2;
    const grp: Edge3D["group"] = isFrontDamage ? "damage" : "body";
    addE(leftIdx[i], leftIdx[next], grp);
    addE(rightIdx[i], rightIdx[next], grp);
    // Travessas transversais conectando lados
    addE(leftIdx[i], rightIdx[i], isFrontDamage ? "damage" : "body");
  }

  // Linha de cintura (beltline) e colunas B/C para realismo automotivo
  const bPillarL = addV(-0.18, 1.15, -0.66);
  const bPillarR = addV(-0.18, 1.15, 0.66);
  const bBaseL = addV(-0.18, 0.66, -0.82);
  const bBaseR = addV(-0.18, 0.66, 0.82);
  addE(bPillarL, bBaseL, "body");
  addE(bPillarR, bBaseR, "body");
  addE(bPillarL, bPillarR, "body");
  addE(leftIdx[3], bBaseL, "accent");
  addE(bBaseL, leftIdx[6], "accent");
  addE(rightIdx[3], bBaseR, "accent");
  addE(bBaseR, rightIdx[6], "accent");

  // Longarinas estruturais internas do chassi (Raio-X!)
  const railFL = addV(1.92, 0.18, -0.42);
  const railFR = addV(1.92, 0.18, 0.42);
  const railRL = addV(-1.90, 0.18, -0.42);
  const railRR = addV(-1.90, 0.18, 0.42);
  addE(railFL, railRL, "chassis");
  addE(railFR, railRR, "chassis");
  addE(railFL, railFR, "damage");
  addE(railRL, railRR, "chassis");

  // Bloco do motor 3D no cofre dianteiro
  const eng = [
    addV(1.62, 0.24, -0.28),
    addV(1.62, 0.24, 0.28),
    addV(1.08, 0.24, 0.28),
    addV(1.08, 0.24, -0.28),
    addV(1.58, 0.52, -0.24),
    addV(1.58, 0.52, 0.24),
    addV(1.12, 0.52, 0.24),
    addV(1.12, 0.52, -0.24),
  ];
  const boxPairs = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  for (const [a, b] of boxPairs) addE(eng[a], eng[b], "accent");

  // Eixos conectando rodas
  const axFL = addV(1.32, 0.08, -0.82);
  const axFR = addV(1.32, 0.08, 0.82);
  const axRL = addV(-1.32, 0.08, -0.82);
  const axRR = addV(-1.32, 0.08, 0.82);
  addE(axFL, axFR, "chassis");
  addE(axRL, axRR, "chassis");

  const wheelCenters = [
    { x: 1.32, y: 0.08, z: -0.84, r: 0.42, width: 0.24 },
    { x: 1.32, y: 0.08, z: 0.84, r: 0.42, width: 0.24 },
    { x: -1.32, y: 0.08, z: -0.84, r: 0.42, width: 0.24 },
    { x: -1.32, y: 0.08, z: 0.84, r: 0.42, width: 0.24 },
  ];

  return { verts, edges, wheelCenters };
}

function buildMotoMesh(): Mesh3D {
  const verts: Vec3[] = [];
  const edges: Edge3D[] = [];
  const addV = (x: number, y: number, z: number) => {
    verts.push({ x, y, z });
    return verts.length - 1;
  };
  const addE = (a: number, b: number, group: Edge3D["group"] = "body") => {
    edges.push({ a, b, group });
  };

  // Eixos dianteiro e traseiro da moto
  const frontAxleL = addV(1.42, 0.06, -0.14);
  const frontAxleR = addV(1.42, 0.06, 0.14);
  const rearAxleL = addV(-1.26, 0.06, -0.16);
  const rearAxleR = addV(-1.26, 0.06, 0.16);
  addE(frontAxleL, frontAxleR, "chassis");
  addE(rearAxleL, rearAxleR, "chassis");

  // Mesa de direção + bengalas duplas (suspensão dianteira)
  const headTop = addV(0.92, 1.04, 0);
  const headBotL = addV(1.06, 0.78, -0.15);
  const headBotR = addV(1.06, 0.78, 0.15);
  addE(headTop, headBotL, "damage");
  addE(headTop, headBotR, "damage");
  addE(headBotL, headBotR, "damage");
  addE(headBotL, frontAxleL, "damage");
  addE(headBotR, frontAxleR, "damage");

  // Guidão esportivo / street
  const barL = addV(0.84, 1.12, -0.52);
  const barR = addV(0.84, 1.12, 0.52);
  addE(headTop, barL, "accent");
  addE(headTop, barR, "accent");

  // Carenagem / Farol dianteiro angular
  const nose = addV(1.48, 0.88, 0);
  const windTop = addV(0.98, 1.24, 0);
  const fairL = addV(1.16, 0.80, -0.26);
  const fairR = addV(1.16, 0.80, 0.26);
  addE(nose, windTop, "body");
  addE(nose, fairL, "damage");
  addE(nose, fairR, "damage");
  addE(windTop, fairL, "body");
  addE(windTop, fairR, "body");
  addE(fairL, fairR, "damage");

  // Tanque esculpido 3D (espelhado)
  const tankFL = addV(0.76, 0.94, -0.24);
  const tankFR = addV(0.76, 0.94, 0.24);
  const tankTop = addV(0.42, 1.06, 0);
  const tankRL = addV(0.02, 0.78, -0.20);
  const tankRR = addV(0.02, 0.78, 0.20);
  addE(headTop, tankFL, "body");
  addE(headTop, tankFR, "body");
  addE(tankFL, tankTop, "body");
  addE(tankFR, tankTop, "body");
  addE(tankTop, tankRL, "body");
  addE(tankTop, tankRR, "body");
  addE(tankFL, tankRL, "body");
  addE(tankFR, tankRR, "body");
  addE(tankRL, tankRR, "body");

  // Banco piloto + rabeta esportiva
  const seatMidL = addV(-0.56, 0.74, -0.18);
  const seatMidR = addV(-0.56, 0.74, 0.18);
  const tailTip = addV(-1.54, 0.98, 0);
  const tailUnder = addV(-1.18, 0.74, 0);
  addE(tankRL, seatMidL, "body");
  addE(tankRR, seatMidR, "body");
  addE(seatMidL, seatMidR, "body");
  addE(seatMidL, tailTip, "body");
  addE(seatMidR, tailTip, "body");
  addE(seatMidL, tailUnder, "chassis");
  addE(seatMidR, tailUnder, "chassis");
  addE(tailUnder, tailTip, "body");

  // Quadro treliçado (Trellis Frame) + Balança traseira
  const pivotL = addV(-0.22, 0.26, -0.18);
  const pivotR = addV(-0.22, 0.26, 0.18);
  addE(headBotL, pivotL, "chassis");
  addE(headBotR, pivotR, "chassis");
  addE(tankRL, pivotL, "chassis");
  addE(tankRR, pivotR, "chassis");
  addE(pivotL, pivotR, "chassis");
  addE(pivotL, rearAxleL, "chassis");
  addE(pivotR, rearAxleR, "chassis");
  addE(seatMidL, pivotL, "chassis");
  addE(seatMidR, pivotR, "chassis");

  // Bloco do Motor + Escapamento lateral
  const engF = addV(0.56, 0.22, 0);
  const engTop = addV(0.32, 0.58, 0);
  const engBL = addV(-0.08, 0.18, -0.20);
  const engBR = addV(-0.08, 0.18, 0.20);
  const exhaustTip = addV(-1.32, 0.42, 0.28);
  addE(engF, engTop, "accent");
  addE(engF, engBL, "accent");
  addE(engF, engBR, "accent");
  addE(engTop, engBL, "accent");
  addE(engTop, engBR, "accent");
  addE(engBL, engBR, "accent");
  addE(engBR, exhaustTip, "accent");

  const wheelCenters = [
    { x: 1.42, y: 0.06, z: 0, r: 0.56, width: 0.18 },
    { x: -1.26, y: 0.06, z: 0, r: 0.56, width: 0.22 },
  ];

  return { verts, edges, wheelCenters };
}

const CAR_MESH = buildCarMesh();
const MOTO_MESH = buildMotoMesh();

export function Vehicle3DScanner() {
  const [mode, setMode] = useState<VehicleMode>("car");
  const [scenario, setScenario] = useState<ScanScenario>("risk");
  const [activeHotspotIdx, setActiveHotspotIdx] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<VehicleMode>(mode);
  const scenarioRef = useRef<ScanScenario>(scenario);
  const activeHotspotRef = useRef<number>(activeHotspotIdx);
  const screenHotspotsRef = useRef<Array<{ x: number; y: number; idx: number }>>([]);

  // Estado de câmera 3D (arrastar com mouse ou dedo para girar 360°)
  const yawRef = useRef(-0.62);
  const pitchRef = useRef(0.24);
  const velYawRef = useRef(0.0055);
  const draggingRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const visibleRef = useRef(true);

  useEffect(() => {
    modeRef.current = mode;
    setActiveHotspotIdx(0);
  }, [mode]);

  useEffect(() => {
    scenarioRef.current = scenario;
  }, [scenario]);

  useEffect(() => {
    activeHotspotRef.current = activeHotspotIdx;
  }, [activeHotspotIdx]);

  // Alterna hotspot automaticamente a cada 4,2s para dar vida de motion graphics
  useEffect(() => {
    const timer = setInterval(() => {
      if (!draggingRef.current) {
        setActiveHotspotIdx((prev) => (prev + 1) % 6);
      }
    }, 4200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const io = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    let rafId = 0;
    let wheelAngle = 0;
    let t = 0;

    function resize() {
      if (!canvas || !container) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = container.getBoundingClientRect();
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    function project(v: Vec3, yaw: number, pitch: number, w: number, h: number) {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      // Rotação Y (yaw)
      const x1 = v.x * cy - v.z * sy;
      const z1 = v.x * sy + v.z * cy;
      // Rotação X (pitch)
      const y2 = v.y * cp - z1 * sp;
      const z2 = v.y * sp + z1 * cp;

      const cameraDist = 5.4;
      const focal = Math.min(w, h) * 0.98;
      const depth = cameraDist + z2;
      const scale = focal / Math.max(1.5, depth);
      return {
        x: w * 0.5 + x1 * scale,
        y: h * 0.58 - y2 * scale,
        scale,
        depth,
      };
    }

    function drawFrame() {
      rafId = requestAnimationFrame(drawFrame);
      if (!visibleRef.current || !canvas || !ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);

      if (!reducedMotion) {
        t += 0.018;
        wheelAngle += 0.055;
        if (!draggingRef.current) {
          yawRef.current += velYawRef.current;
          velYawRef.current += (0.0052 - velYawRef.current) * 0.04;
        }
      }

      const yaw = yawRef.current;
      const pitch = pitchRef.current;
      const isRisk = scenarioRef.current === "risk";
      const mesh = modeRef.current === "car" ? CAR_MESH : MOTO_MESH;
      const hotspots = modeRef.current === "car" ? CAR_HOTSPOTS : MOTO_HOTSPOTS;
      const scanX = Math.sin(t * 1.15) * 2.25;

      // Fundo técnico escuro automotivo com vinheta sutil
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.52, 20, w * 0.5, h * 0.52, Math.max(w, h) * 0.72);
      bgGrad.addColorStop(0, isRisk ? "#191215" : "#0D1A17");
      bgGrad.addColorStop(1, "#080B10");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Grade 3D no chão (plataforma giratória de inspeção)
      const groundY = modeRef.current === "car" ? -0.36 : -0.52;
      ctx.lineWidth = 1;
      for (let gx = -2.4; gx <= 2.41; gx += 0.6) {
        const p1 = project({ x: gx, y: groundY, z: -1.8 }, yaw, pitch, w, h);
        const p2 = project({ x: gx, y: groundY, z: 1.8 }, yaw, pitch, w, h);
        ctx.strokeStyle = "rgba(16, 185, 129, 0.11)";
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      for (let gz = -1.8; gz <= 1.81; gz += 0.6) {
        const p1 = project({ x: -2.4, y: groundY, z: gz }, yaw, pitch, w, h);
        const p2 = project({ x: 2.4, y: groundY, z: gz }, yaw, pitch, w, h);
        ctx.strokeStyle = "rgba(16, 185, 129, 0.11)";
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      // Anel de radar 3D no chão sob o veículo
      const ringRadius = 2.35;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const ang = (i / 48) * Math.PI * 2;
        const rp = project(
          { x: Math.cos(ang) * ringRadius, y: groundY, z: Math.sin(ang) * ringRadius * 0.75 },
          yaw,
          pitch,
          w,
          h
        );
        if (i === 0) ctx.moveTo(rp.x, rp.y);
        else ctx.lineTo(rp.x, rp.y);
      }
      ctx.strokeStyle = isRisk ? "rgba(239, 68, 68, 0.35)" : "rgba(16, 185, 129, 0.38)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Plano do Laser X-Ray 3D varrendo o veículo
      const laserHalfZ = modeRef.current === "car" ? 1.15 : 0.72;
      const lp1 = project({ x: scanX, y: groundY, z: -laserHalfZ }, yaw, pitch, w, h);
      const lp2 = project({ x: scanX, y: groundY, z: laserHalfZ }, yaw, pitch, w, h);
      const lp3 = project({ x: scanX, y: 1.45, z: laserHalfZ }, yaw, pitch, w, h);
      const lp4 = project({ x: scanX, y: 1.45, z: -laserHalfZ }, yaw, pitch, w, h);

      ctx.beginPath();
      ctx.moveTo(lp1.x, lp1.y);
      ctx.lineTo(lp2.x, lp2.y);
      ctx.lineTo(lp3.x, lp3.y);
      ctx.lineTo(lp4.x, lp4.y);
      ctx.closePath();
      ctx.fillStyle = isRisk ? "rgba(239, 68, 68, 0.08)" : "rgba(16, 185, 129, 0.09)";
      ctx.fill();
      ctx.strokeStyle = isRisk ? "rgba(248, 113, 113, 0.65)" : "rgba(52, 211, 153, 0.72)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Projeta vértices do veículo
      const projected = mesh.verts.map((v) => project(v, yaw, pitch, w, h));

      // Desenha arestas 3D com iluminação dinâmica pelo laser X-Ray
      for (const edge of mesh.edges) {
        const va = mesh.verts[edge.a];
        const vb = mesh.verts[edge.b];
        const pa = projected[edge.a];
        const pb = projected[edge.b];
        const midX = (va.x + vb.x) * 0.5;
        const nearLaser = Math.abs(midX - scanX) < 0.48;

        let stroke = "rgba(52, 211, 153, 0.78)";
        let lw = 1.65;

        if (edge.group === "chassis") {
          stroke = nearLaser ? "#FBBF24" : "rgba(245, 158, 11, 0.62)";
          lw = nearLaser ? 2.4 : 1.5;
        } else if (edge.group === "accent") {
          stroke = nearLaser ? "#FFFFFF" : "rgba(16, 185, 129, 0.92)";
          lw = nearLaser ? 2.5 : 1.8;
        } else if (edge.group === "damage") {
          stroke = isRisk
            ? nearLaser
              ? "#FFFFFF"
              : "#EF4444"
            : nearLaser
              ? "#6EE7B7"
              : "rgba(52, 211, 153, 0.85)";
          lw = isRisk ? 2.5 : 1.75;
        } else if (nearLaser) {
          stroke = isRisk ? "#FCA5A5" : "#A7F3D0";
          lw = 2.4;
        }

        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }

      // Rodas 3D girando com aros, largura de pneu e raios!
      const segments = 18;
      for (const wh of mesh.wheelCenters) {
        const halfW = wh.width * 0.5;
        const nearWheelLaser = Math.abs(wh.x - scanX) < 0.55;
        const tireColor = nearWheelLaser
          ? "#6EE7B7"
          : isRisk && wh.x > 0
            ? "rgba(248, 113, 113, 0.88)"
            : "rgba(52, 211, 153, 0.78)";

        for (const zOff of [-halfW, halfW]) {
          ctx.beginPath();
          for (let s = 0; s <= segments; s++) {
            const ang = (s / segments) * Math.PI * 2 + wheelAngle;
            const wp = project(
              {
                x: wh.x + Math.cos(ang) * wh.r,
                y: wh.y + Math.sin(ang) * wh.r,
                z: wh.z + zOff,
              },
              yaw,
              pitch,
              w,
              h
            );
            if (s === 0) ctx.moveTo(wp.x, wp.y);
            else ctx.lineTo(wp.x, wp.y);
          }
          ctx.strokeStyle = tireColor;
          ctx.lineWidth = 1.65;
          ctx.stroke();
        }

        // Raios internos girando
        const centerP = project({ x: wh.x, y: wh.y, z: wh.z }, yaw, pitch, w, h);
        for (let sp = 0; sp < 5; sp++) {
          const ang = (sp / 5) * Math.PI * 2 + wheelAngle;
          const rimP = project(
            {
              x: wh.x + Math.cos(ang) * wh.r * 0.72,
              y: wh.y + Math.sin(ang) * wh.r * 0.72,
              z: wh.z,
            },
            yaw,
            pitch,
            w,
            h
          );
          ctx.beginPath();
          ctx.moveTo(centerP.x, centerP.y);
          ctx.lineTo(rimP.x, rimP.y);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }

      // Hotspots diagnósticos 3D interativos orbitando junto com o carro/moto
      const nextHits: Array<{ x: number; y: number; idx: number }> = [];
      const activeIdx = activeHotspotRef.current;

      hotspots.forEach((hs, idx) => {
        const hp = project(hs.pos, yaw, pitch, w, h);
        nextHits.push({ x: hp.x, y: hp.y, idx });
        const isActive = idx === activeIdx;
        const pulse = 1 + Math.sin(t * 4 + idx) * 0.25;
        const nodeColor = isRisk && (idx === 0 || idx === 2 || idx === 4) ? "#EF4444" : "#10B981";

        // Halo pulsante
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, (isActive ? 13 : 8) * pulse, 0, Math.PI * 2);
        ctx.fillStyle = isActive
          ? nodeColor === "#EF4444"
            ? "rgba(239, 68, 68, 0.28)"
            : "rgba(16, 185, 129, 0.28)"
          : "rgba(255, 255, 255, 0.12)";
        ctx.fill();

        // Núcleo do ponto
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, isActive ? 5.5 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? nodeColor : "#E5E7EB";
        ctx.fill();
        ctx.strokeStyle = "#0D1117";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Rótulo flutuante do ponto selecionado em tempo real no canvas 3D
        if (isActive) {
          const labelText = `${hs.label} · ${hs.badge}`;
          ctx.font = "700 11px ui-monospace, SFMono-Regular, monospace";
          const tw = ctx.measureText(labelText).width;
          const bx = Math.min(Math.max(12, hp.x - tw * 0.5 - 10), w - tw - 28);
          const by = Math.max(14, hp.y - 34);

          ctx.strokeStyle = nodeColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(hp.x, hp.y - 6);
          ctx.lineTo(bx + tw * 0.5 + 10, by + 22);
          ctx.stroke();

          ctx.fillStyle = "rgba(13, 17, 23, 0.92)";
          ctx.beginPath();
          ctx.roundRect(bx, by, tw + 20, 22, 6);
          ctx.fill();
          ctx.strokeStyle = nodeColor;
          ctx.stroke();

          ctx.fillStyle = "#FFFFFF";
          ctx.fillText(labelText, bx + 10, by + 14.5);
        }
      });

      screenHotspotsRef.current = nextHits;
      ctx.restore();
    }

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Verifica se clicou em algum hotspot 3D diretamente
    for (const hit of screenHotspotsRef.current) {
      if (Math.hypot(hit.x - px, hit.y - py) <= 22) {
        setActiveHotspotIdx(hit.idx);
        return;
      }
    }

    draggingRef.current = true;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    yawRef.current += dx * 0.011;
    velYawRef.current = dx * 0.004;
    pitchRef.current = Math.max(-0.22, Math.min(0.68, pitchRef.current + dy * 0.008));
  }

  function handlePointerUp() {
    draggingRef.current = false;
  }

  const hotspots = mode === "car" ? CAR_HOTSPOTS : MOTO_HOTSPOTS;
  const activeHotspot = hotspots[activeHotspotIdx] || hotspots[0];
  const isRisk = scenario === "risk";

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#0D1117] bg-[#080B10] text-white shadow-2xl">
      {/* Barra superior HUD do Scanner 3D */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0D1117] px-4 py-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMode("car");
              trackEvent({ eventType: "TOOL_USE", label: "Scanner 3D Modo Carro" });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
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
            onClick={() => {
              setMode("moto");
              trackEvent({ eventType: "TOOL_USE", label: "Scanner 3D Modo Moto" });
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              mode === "moto"
                ? "bg-[#059669] text-white shadow-sm"
                : "bg-white/10 text-[#D1D5DB] hover:bg-white/20"
            }`}
          >
            <Motorcycle size={15} weight="bold" />
            Moto 3D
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
            Simular Alerta Leilão/KM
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
            Veículo Limpo
          </button>
        </div>
      </div>

      {/* Palco 3D Interativo (Canvas Retina 60 FPS) */}
      <div ref={containerRef} className="relative h-[320px] w-full sm:h-[360px]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
          aria-label={
            mode === "car"
              ? "Scanner 3D interativo de Raio-X para carros usados"
              : "Scanner 3D interativo de Raio-X para motos usadas"
          }
        />

        {/* HUD Superior Esquerdo */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 rounded bg-black/70 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#34D399] backdrop-blur-xs">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#34D399]" />
            SCANNER RAIO-X 3D AO VIVO
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-black/60 px-2 py-0.5 font-mono text-[10px] text-[#9CA3AF]">
            <HandGrabbing size={12} /> Arraste para girar 360° ou toque nos pontos
          </span>
        </div>

        {/* Badge Semáforo em Tempo Real */}
        <div className="pointer-events-none absolute right-3 top-3">
          <div
            className={`rounded-lg border px-2.5 py-1.5 text-right font-mono text-[10px] font-extrabold backdrop-blur-xs ${
              isRisk
                ? "border-[#DC2626] bg-[#DC2626]/20 text-[#FCA5A5]"
                : "border-[#059669] bg-[#059669]/20 text-[#6EE7B7]"
            }`}
          >
            <div>{isRisk ? "SEMÁFORO VERMELHO" : "SEMÁFORO VERDE"}</div>
            <div className="text-sm text-white">{isRisk ? "31/100" : "94/100"}</div>
          </div>
        </div>
      </div>

      {/* Seletor rápido dos 6 pontos de inspeção 3D */}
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
              Funciona para qualquer carro, moto ou utilitário no Brasil
            </span>
            <Link
              href={mode === "car" ? "/placa/LEI4F88" : "/consultar"}
              className="inline-flex items-center gap-1 font-bold text-[#34D399] hover:underline"
            >
              {mode === "car" ? "Abrir exemplo real" : "Consultar placa de moto"}
              <ArrowRight size={13} weight="bold" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

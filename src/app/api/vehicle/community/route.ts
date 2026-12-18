import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { isValidPlate, normalizePlate } from "@/lib/plate";
import { store } from "@/lib/store";

const reviewSchema = z.object({
  type: z.literal("REVIEW"),
  modelSlug: z.string().min(2),
  brand: z.string().min(2),
  model: z.string().min(1),
  year: z.number().int().min(1990).max(2027),
  rating: z.number().int().min(1).max(5),
  kmDriven: z.number().int().min(0).max(999999),
  pros: z.string().min(5).max(500),
  cons: z.string().min(5).max(500),
  chronicReported: z.string().max(300).optional(),
  maintenanceCostMonthly: z.number().min(0).max(20000).optional(),
  authorName: z.string().min(2).max(60),
});

const alertSchema = z.object({
  type: z.literal("PLATE_ALERT"),
  plate: z.string().min(7).max(8),
  km: z.number().int().min(0).optional(),
  priceBrl: z.number().min(0).optional(),
  city: z.string().max(60).optional(),
  uf: z.string().length(2).optional(),
  summary: z.string().min(5).max(400),
});

const monitorSchema = z.object({
  type: z.literal("MONITOR_PLATE"),
  plate: z.string().min(7).max(8),
  nickname: z.string().max(60).optional(),
  uf: z.string().length(2).default("SP"),
});

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const modelSlug = searchParams.get("modelSlug") || undefined;
  const reviews = await store.listReviews(modelSlug);
  return NextResponse.json({ reviews });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const user = await getSessionUser();

    if (body?.type === "REVIEW") {
      const parsed = reviewSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Preencha todos os campos da avaliação." }, { status: 400 });
      }
      const created = await store.createReview({
        modelSlug: parsed.data.modelSlug,
        brand: parsed.data.brand,
        model: parsed.data.model,
        year: parsed.data.year,
        rating: parsed.data.rating,
        kmDriven: parsed.data.kmDriven,
        pros: parsed.data.pros,
        cons: parsed.data.cons,
        chronicReported: parsed.data.chronicReported || null,
        maintenanceCostMonthly: parsed.data.maintenanceCostMonthly ?? null,
        authorName: parsed.data.authorName,
        userId: user?.id || null,
      });
      return NextResponse.json({ review: created });
    }

    if (body?.type === "PLATE_ALERT") {
      const parsed = alertSchema.safeParse(body);
      if (!parsed.success || !isValidPlate(parsed.data.plate)) {
        return NextResponse.json({ error: "Informe uma placa válida e o relato." }, { status: 400 });
      }
      const plate = normalizePlate(parsed.data.plate);
      const created = await store.addTimelineEvent({
        plate,
        eventType: "COMMUNITY_ALERT",
        eventDate: new Date().toISOString().slice(0, 10),
        km: parsed.data.km ?? null,
        priceBrl: parsed.data.priceBrl ?? null,
        city: parsed.data.city || null,
        uf: parsed.data.uf || null,
        source: "Comunidade Waze dos Usados (Anônimo LGPD)",
        summary: parsed.data.summary,
        verified: false,
      });
      return NextResponse.json({ event: created });
    }

    if (body?.type === "MONITOR_PLATE") {
      if (!user) {
        return NextResponse.json({ error: "Entre na sua conta para salvar carros na Garagem." }, { status: 401 });
      }
      const parsed = monitorSchema.safeParse(body);
      if (!parsed.success || !isValidPlate(parsed.data.plate)) {
        return NextResponse.json({ error: "Placa inválida." }, { status: 400 });
      }
      const plate = normalizePlate(parsed.data.plate);
      const cached = await store.getVehicleCache(plate);
      const item = await store.addMonitoredVehicle({
        userId: user.id,
        plate,
        nickname: parsed.data.nickname || (cached ? `${cached.brand} ${cached.model}` : plate),
        brand: cached?.brand || null,
        model: cached?.model || null,
        yearModel: cached?.yearModel || null,
        uf: parsed.data.uf,
        lastFipeBrl: cached?.fipeValueBrl || null,
        alertPriceDrop: true,
        alertRecall: true,
      });
      return NextResponse.json({ monitored: item });
    }

    return NextResponse.json({ error: "Tipo de ação inválido." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Erro ao salvar registro comunitário." }, { status: 500 });
  }
}

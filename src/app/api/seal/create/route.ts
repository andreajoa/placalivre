import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getBaseUrl } from "@/lib/stripe";
import { store } from "@/lib/store";

const sealSchema = z.object({
  reportId: z.string().min(2).max(80),
  dealerName: z.string().min(2).max(80).default("Anunciante"),
  dealerWhatsapp: z.string().max(30).optional(),
  dealerCity: z.string().max(60).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = sealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos para gerar o selo." }, { status: 400 });
    }

    const report = await store.getReport(parsed.data.reportId);
    if (!report) {
      return NextResponse.json({ error: "Relatório não encontrado." }, { status: 404 });
    }

    const r = report.payload;
    if(r.cacheMeta.isDemoBureau) return NextResponse.json({error:"Exemplo fictício não permite gerar selo."},{status:400});
    const seal = await store.createVerifiedSeal({
      plate: r.plate,
      plateMercosul: r.plateMercosul,
      reportId: report.id,
      dealerName: parsed.data.dealerName.trim(),
      dealerWhatsapp: parsed.data.dealerWhatsapp?.replace(/\D/g, "") || null,
      dealerCity: parsed.data.dealerCity?.trim() || `${r.basic.city} · ${r.basic.uf}`,
      vehicleLabel: `${r.basic.brand} ${r.basic.model} ${r.basic.version} ${r.basic.yearModel}`.trim(),
      signal: r.verdict.signal,
      score: r.verdict.score,
      fipeValueBrl: r.basic.fipeValueBrl,
    });

    const baseUrl = getBaseUrl(req.url);
    const publicUrl = `${baseUrl}/verificado/${seal.code}`;

    return NextResponse.json({
      ok: true,
      seal,
      publicUrl,
    });
  } catch {
    return NextResponse.json({ error: "Erro ao gerar selo verificado." }, { status: 500 });
  }
}

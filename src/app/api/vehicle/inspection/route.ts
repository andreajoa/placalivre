import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { findVehicleProfile, findVehicleProfileBySlug } from "@/data/brazil-models";
import { analyzeInspectionPhoto } from "@/lib/ai/gemini";

const inspectionSchema = z.object({
  action: z.enum(["CHECKLIST", "ANALYZE_PHOTO", "NEGOTIATION_LETTER"]),
  modelSlug: z.string().optional(),
  vehicleLabel: z.string().optional(),
  askingPriceBrl: z.number().optional(),
  areaLabel: z.string().optional(),
  imageBase64: z.string().optional(),
  mimeType: z.string().optional(),
  failedItems: z
    .array(
      z.object({
        title: z.string(),
        estimatedRepairBrl: z.number().default(0),
      })
    )
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = inspectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
    }

    const profile = parsed.data.modelSlug
      ? findVehicleProfileBySlug(parsed.data.modelSlug)
      : findVehicleProfile(parsed.data.vehicleLabel, parsed.data.vehicleLabel);

    if (parsed.data.action === "CHECKLIST") {
      const baseChecklist = [
        { id: "doc_chassi", group: "Documentação & Estrutura", title: `Conferir gravação do chassi (${profile?.locatorGuide || "assoalho/vidros"}) bate com o CRLV`, estimatedRepairBrl: 0, critical: true },
        { id: "vidros", group: "Documentação & Estrutura", title: "Confirmar que todos os vidros têm o mesmo número final do chassi e selo original", estimatedRepairBrl: 1200, critical: true },
        { id: "longarina", group: "Documentação & Estrutura", title: "Abrir capô e checar longarinas/parafusos dos para-lamas sem marcas de chave ou solda", estimatedRepairBrl: 6500, critical: true },
        { id: "arrefecimento", group: "Motor & Câmbio", title: "Abrir reservatório de água FRIO: líquido limpo, sem ferrugem ou borra de óleo", estimatedRepairBrl: 2200, critical: true },
        { id: "partida_frio", group: "Motor & Câmbio", title: "Partida a frio lisa, sem barulho metálico, sem fumaça azul/branca no escapamento", estimatedRepairBrl: 3500, critical: true },
        { id: "cambio", group: "Motor & Câmbio", title: "Testar todas as marchas (inclusive ré e subida) sem trancos, demora ou patinação", estimatedRepairBrl: 5500, critical: true },
        { id: "painel_luzes", group: "Elétrica & Interior", title: "Girar a chave: luz de injeção e airbag acendem no teste e apagam depois de ligar?", estimatedRepairBrl: 1500, critical: true },
        { id: "ar_cond", group: "Elétrica & Interior", title: "Ar-condicionado gela forte em menos de 2 minutos com carro parado", estimatedRepairBrl: 1800, critical: false },
        { id: "pneus_twi", group: "Rodas & Suspensão", title: "Os 4 pneus são da mesma marca/medida e acima da marca TWI (e estepe/macaco presentes)", estimatedRepairBrl: 2200, critical: false },
        { id: "km_desgaste", group: "Desgaste Real", title: "Desgaste do volante, pedais e banco do motorista condiz com a KM marcada no painel", estimatedRepairBrl: 0, critical: true },
      ];

      const modelSpecific = (profile?.chronicIssues || []).map((c, idx) => ({
        id: `chronic_${idx}`,
        group: `Ponto Crônico do ${profile?.model}`,
        title: `${c.title} — ${c.howToCheck}`,
        estimatedRepairBrl: c.severity === "ALTO" ? 3000 : 1200,
        critical: c.severity === "ALTO",
      }));

      return NextResponse.json({
        vehicleLabel: profile ? `${profile.brand} ${profile.model}` : parsed.data.vehicleLabel || "Veículo Usado",
        locatorGuide:
          profile?.locatorGuide || "Confira o chassi gravado no assoalho, torre do motor, etiquetas da coluna B e vidros.",
        checklist: [...modelSpecific, ...baseChecklist],
      });
    }

    if (parsed.data.action === "ANALYZE_PHOTO") {
      if (!parsed.data.imageBase64) {
        return NextResponse.json({ error: "Envie uma foto para análise." }, { status: 400 });
      }
      const res = await analyzeInspectionPhoto({
        imageBase64: parsed.data.imageBase64,
        mimeType: parsed.data.mimeType || "image/jpeg",
        areaLabel: parsed.data.areaLabel || "Inspeção Geral",
        vehicleLabel: profile ? `${profile.brand} ${profile.model}` : parsed.data.vehicleLabel || "Carro Usado",
      });
      return NextResponse.json(res);
    }

    const failed = parsed.data.failedItems || [];
    const totalDiscount = failed.reduce((acc, item) => acc + (item.estimatedRepairBrl || 0), 0);
    const asking = parsed.data.askingPriceBrl || profile?.avgFipeBrl || 70000;
    const suggestedOffer = Math.max(5000, Math.round((asking - totalDiscount) / 100) * 100);
    const vName = profile ? `${profile.brand} ${profile.model}` : parsed.data.vehicleLabel || "o veículo";

    const letter =
      failed.length === 0
        ? `Olá! Fiz a inspeção completa em ${vName} e gostei bastante do estado geral. Considerando a tabela FIPE atual e fechando pagamento rápido à vista após a consulta documental, você aceita fechar por R$ ${Math.round((asking * 0.95) / 100) * 100}?`
        : `Olá! Gostei muito de ${vName} e tenho interesse real em fechar hoje. Durante a vistoria técnica, identifiquei ${failed.length} ponto(s) que vou precisar regularizar logo após a compra (${failed
            .map((f) => f.title.split("—")[0].trim())
            .join("; ")}), somando cerca de R$ ${totalDiscount.toLocaleString("pt-BR")} em manutenção imediata. Descontando esses reparos do valor pedido (R$ ${asking.toLocaleString("pt-BR")}), consigo fechar à vista por R$ ${suggestedOffer.toLocaleString("pt-BR")}. Podemos fechar negócio?`;

    return NextResponse.json({
      totalDiscountBrl: totalDiscount,
      suggestedOfferBrl: suggestedOffer,
      negotiationLetter: letter,
    });
  } catch {
    return NextResponse.json({ error: "Erro no Copiloto de Vistoria." }, { status: 500 });
  }
}

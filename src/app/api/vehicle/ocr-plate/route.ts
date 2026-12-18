import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractPlateFromImage } from "@/lib/ai/gemini";
import { isValidPlate, normalizePlate } from "@/lib/plate";

const ocrSchema = z.object({
  imageBase64: z.string().min(50),
  mimeType: z.string().default("image/jpeg"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ocrSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Envie uma foto válida da placa." }, { status: 400 });
    }
    const result = await extractPlateFromImage(parsed.data.imageBase64, parsed.data.mimeType);
    const cleaned = result.plate ? normalizePlate(result.plate) : null;
    return NextResponse.json({
      plate: cleaned && isValidPlate(cleaned) ? cleaned : null,
      confidence: result.confidence,
      note: result.note,
    });
  } catch {
    return NextResponse.json({ error: "Erro ao ler placa pela imagem." }, { status: 500 });
  }
}

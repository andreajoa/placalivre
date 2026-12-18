import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { translateLaudoContent } from "@/lib/ai/gemini";

const translateSchema = z.object({
  text: z.string().max(15000).optional(),
  imageBase64: z.string().optional(),
  mimeType: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = translateSchema.safeParse(body);
    if (!parsed.success || (!parsed.data.text?.trim() && !parsed.data.imageBase64)) {
      return NextResponse.json(
        { error: "Cole o texto do laudo ou envie uma foto/print do documento." },
        { status: 400 }
      );
    }

    const result = await translateLaudoContent(parsed.data);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Não foi possível traduzir o laudo agora." }, { status: 500 });
  }
}

import { getSessionUser } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { normalizeAffiliateCode } from "@/lib/affiliates";
import { store } from "@/lib/store";

const registerAffiliateSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  whatsapp: z.string().max(30).optional(),
  code: z.string().min(3).max(24),
  pixHolderName: z.string().min(3).max(100),
  bankName: z.string().min(2).max(60),
  pixKeyType: z.enum(["CPF", "CNPJ", "EMAIL", "PHONE", "RANDOM"]),
  pixKey: z.string().min(4).max(120),
  payoutMode: z.enum(["PIX_SCHEDULED", "STRIPE_CONNECT"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerAffiliateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Preencha nome, e-mail válido, código (3-24 letras/números) e sua chave Pix." },
        { status: 400 }
      );
    }

    const cleanCode = normalizeAffiliateCode(parsed.data.code);
    if (cleanCode.length < 3) {
      return NextResponse.json(
        { error: "Seu código de afiliado precisa ter pelo menos 3 letras ou números." },
        { status: 400 }
      );
    }

    const existingEmail = await store.getAffiliateByEmail(parsed.data.email);
    const user=await getSessionUser();
    if(!user || user.email.toLowerCase()!==parsed.data.email.trim().toLowerCase())return NextResponse.json({error:"Entre em Minha conta com o mesmo e-mail antes de cadastrar o Pix."},{status:403});
    if (existingEmail) {
      // Atualiza chave Pix se já era cadastrado e devolve o painel existente
      const updated = await store.updateAffiliate(existingEmail.id, {
        name: parsed.data.name.trim(),
        whatsapp: parsed.data.whatsapp?.trim() || existingEmail.whatsapp,
        pixHolderName: parsed.data.pixHolderName.trim(),
        bankName: parsed.data.bankName.trim(),
        pixKey: parsed.data.pixKey.trim(),
        pixKeyType: parsed.data.pixKeyType,
        payoutMode: parsed.data.payoutMode || existingEmail.payoutMode,
      });
      return NextResponse.json({ affiliate: updated || existingEmail, alreadyRegistered: true });
    }

    const existingCode = await store.getAffiliateByCode(cleanCode);
    if (existingCode) {
      return NextResponse.json(
        { error: `O código ${cleanCode} já está em uso. Escolha outro (ex.: ${cleanCode}26).` },
        { status: 409 }
      );
    }

    const created = await store.createAffiliate({
      code: cleanCode,
      name: parsed.data.name,
      email: parsed.data.email,
      whatsapp: parsed.data.whatsapp || null,
      pixHolderName: parsed.data.pixHolderName,
      bankName: parsed.data.bankName,
      pixKey: parsed.data.pixKey,
      pixKeyType: parsed.data.pixKeyType,
      payoutMode: parsed.data.payoutMode || "PIX_SCHEDULED",
    });

    return NextResponse.json({ affiliate: created, alreadyRegistered: false });
  } catch {
    return NextResponse.json({ error: "Erro ao criar conta de afiliado." }, { status: 500 });
  }
}

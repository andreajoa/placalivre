import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateReferralCode, hashPassword, isAdminEmail, setSessionCookie } from "@/lib/auth";
import { store } from "@/lib/store";

const registerSchema = z.object({
  name: z.string().min(2, "Informe seu nome").max(80),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres").max(100),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const existing = await store.getUserByEmail(parsed.data.email);
    if (existing) {
      return NextResponse.json({ error: "Este e-mail já está cadastrado." }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const role = isAdminEmail(parsed.data.email) ? "ADMIN" : "USER";
    const user = await store.createUser({
      name: parsed.data.name.trim(),
      email: parsed.data.email.trim().toLowerCase(),
      passwordHash,
      role,
      referralCode: generateReferralCode(parsed.data.name),
    });

    await setSessionCookie(user);
    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        planTier: user.planTier,
        subscriptionStatus: user.subscriptionStatus,
        essentialCredits: user.essentialCredits,
        completeCredits: user.completeCredits,
        referralCode: user.referralCode,
      },
    });
  } catch {
    return NextResponse.json({ error: "Erro ao criar conta." }, { status: 500 });
  }
}

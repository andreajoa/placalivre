import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { store } from "@/lib/store";

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "Informe sua senha"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "E-mail ou senha inválidos." }, { status: 400 });
    }

    const user = await store.getUserByEmail(parsed.data.email);
    if (!user) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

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
    return NextResponse.json({ error: "Erro ao entrar." }, { status: 500 });
  }
}

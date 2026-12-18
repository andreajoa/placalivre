import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { isValidPlate, normalizePlate } from "@/lib/plate";
import { runVehicleConsultation } from "@/lib/providers/orchestrator";
import {
  PaidDataUnavailableError,
  SHOWCASE_PLATES,
  VehicleNotFoundError,
  VehicleSourceUnavailableError,
  missingSourcesForTier,
} from "@/lib/providers/paid-readiness";
import { store } from "@/lib/store";

const UNAVAILABLE_MSG =
  "A base oficial desta consulta está fora do ar agora. Nada foi descontado — seu crédito/pagamento continua guardado. Tente de novo em alguns minutos.";

const consultSchema = z.object({
  plate: z.string().min(6).max(10),
  tier: z
    .enum([
      "FREE_XRAY",
      "BIN_ONLY",
      "GRAVAME_ONLY",
      "AUCTION_ONLY",
      "ESSENTIAL",
      "COMPLETE",
      "REFRESH_DYNAMIC",
    ])
    .default("FREE_XRAY"),
  askingPriceBrl: z.number().positive().optional(),
  askingKm: z.number().nonnegative().optional(),
  ufOverride: z.string().length(2).optional(),
  hintBrand: z.string().max(60).optional(),
  hintModel: z.string().max(80).optional(),
  hintYear: z.number().int().min(1980).max(2028).optional(),
  forceRefreshShort: z.boolean().optional(),
  orderId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = consultSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Verifique a placa informada (ex.: BRA2E19 ou ABC1234)." }, { status: 400 });
    }

    const cleanPlate = normalizePlate(parsed.data.plate);
    if (!isValidPlate(cleanPlate)) {
      return NextResponse.json(
        { error: "Placa inválida. Use formato Mercosul (ABC1D23) ou antigo (ABC1234)." },
        { status: 400 }
      );
    }

    const user = await getSessionUser();
    let pricePaidBrl = 0;
    const isShowcase = SHOWCASE_PLATES.has(cleanPlate);
    // Crédito consumido nesta chamada (para devolver se a base oficial falhar)
    let consumedCredit: { userId: string; field: "completeCredits" | "essentialCredits" } | null = null;

    // Trava anti-laudo inventado: sem base oficial ligada, nem cobra nem consome crédito.
    if (parsed.data.tier !== "FREE_XRAY" && !isShowcase && missingSourcesForTier(parsed.data.tier).length) {
      return NextResponse.json({ error: UNAVAILABLE_MSG, unavailable: true }, { status: 503 });
    }

    // Controle de acesso para camadas pagas (FREE_XRAY é sempre 100% gratuito!)
    if (parsed.data.tier !== "FREE_XRAY") {

      let authorized = isShowcase || user?.role === "ADMIN";

      // Autorização via pedido pago recém-confirmado
      if (!authorized && parsed.data.orderId) {
        const orders = await store.listOrders();
        const match = orders.find(
          (o) =>
            o.id === parsed.data.orderId &&
            o.status === "FULFILLED" &&
            (!o.reportId || o.plate === cleanPlate)
        );
        if (match) {
          authorized = true;
          pricePaidBrl = match.amountBrl;
        }
      }

      // Autorização via crédito de assinatura / pacote do usuário
      if (!authorized && user) {
        if (parsed.data.tier === "COMPLETE" && user.completeCredits > 0) {
          await store.updateUser(user.id, { completeCredits: user.completeCredits - 1 });
          consumedCredit = { userId: user.id, field: "completeCredits" };
          authorized = true;
        } else if (
          (parsed.data.tier === "ESSENTIAL" ||
            parsed.data.tier === "BIN_ONLY" ||
            parsed.data.tier === "GRAVAME_ONLY" ||
            parsed.data.tier === "AUCTION_ONLY" ||
            parsed.data.tier === "REFRESH_DYNAMIC") &&
          (user.essentialCredits > 0 || user.completeCredits > 0)
        ) {
          if (user.essentialCredits > 0) {
            await store.updateUser(user.id, { essentialCredits: user.essentialCredits - 1 });
            consumedCredit = { userId: user.id, field: "essentialCredits" };
          } else {
            await store.updateUser(user.id, { completeCredits: user.completeCredits - 1 });
            consumedCredit = { userId: user.id, field: "completeCredits" };
          }
          authorized = true;
        }
      }

      if (!authorized) {
        const recommendedProduct =
          parsed.data.tier === "BIN_ONLY"
            ? "BIN_1"
            : parsed.data.tier === "GRAVAME_ONLY"
              ? "GRAVAME_1"
              : parsed.data.tier === "AUCTION_ONLY"
                ? "AUCTION_1"
                : parsed.data.tier === "ESSENTIAL"
                  ? "ESSENTIAL_1"
                  : "SUB_CACADOR_MENSAL";
        return NextResponse.json(
          {
            error: "Esta camada consulta bases oficiais pagas (Leilão, Sinistro, Renajud e Gravame). Assine o Clube Caçador (R$ 49,90/mês), pegue um Combo que nunca expira ou escolha a consulta avulsa no Pix.",
            requiresPayment: true,
            recommendedProduct,
          },
          { status: 402 }
        );
      }
    }

    let report;
    try {
      report = await runVehicleConsultation({
        plate: cleanPlate,
        tier: parsed.data.tier,
        userId: user?.id || null,
        askingPriceBrl: parsed.data.askingPriceBrl,
        askingKm: parsed.data.askingKm,
        ufOverride: parsed.data.ufOverride,
        hintBrand: parsed.data.hintBrand,
        hintModel: parsed.data.hintModel,
        hintYear: parsed.data.hintYear,
        forceRefreshShort: parsed.data.forceRefreshShort,
        pricePaidBrl,
        allowDemo: isShowcase,
      });
    } catch (err) {
      if (err instanceof PaidDataUnavailableError) {
        // Devolve o crédito consumido; pedido Pix pago (orderId) continua FULFILLED e reutilizável.
        if (consumedCredit) {
          const fresh = await store.getUserById(consumedCredit.userId);
          if (fresh) {
            await store.updateUser(fresh.id, {
              [consumedCredit.field]: fresh[consumedCredit.field] + 1,
            });
          }
        }
        console.warn("Base oficial indisponível, laudo recusado:", cleanPlate, err.missing.join(","));
        return NextResponse.json({ error: UNAVAILABLE_MSG, unavailable: true }, { status: 503 });
      }
      if (err instanceof VehicleSourceUnavailableError || err instanceof VehicleNotFoundError) {
        if (consumedCredit) {
          const fresh = await store.getUserById(consumedCredit.userId);
          if (fresh) await store.updateUser(fresh.id, { [consumedCredit.field]: fresh[consumedCredit.field] + 1 });
        }
        const notFound = err instanceof VehicleNotFoundError;
        return NextResponse.json({ error: err.message, needsFipe: !notFound, notFound }, { status: notFound ? 404 : 422 });
      }
      throw err;
    }

    return NextResponse.json({
      id: report.id,
      shareToken: report.shareToken,
      report: report.payload,
    });
  } catch (error) {
    console.error("Erro /api/vehicle/consult:", error);
    return NextResponse.json({ error: "Não foi possível concluir a consulta agora." }, { status: 500 });
  }
}

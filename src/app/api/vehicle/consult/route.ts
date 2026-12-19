import {store} from "@/lib/store";
import {reserve} from "@/lib/deliveries";
import {getPanelUser} from "@/lib/panel";
import {catalog,price} from "@/lib/providers/credpro";
import {COMPLETE_COST} from "@/lib/providers/bureaus";
import {commercial,take} from "@/lib/commerce";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { placaEstrita } from "@/lib/providers/placadata";
import { runVehicleConsultation } from "@/lib/providers/orchestrator";
import {
  PaidDataUnavailableError,
  VehicleNotFoundError,
  VehicleSourceUnavailableError,
  missingSourcesForTier,
} from "@/lib/providers/paid-readiness";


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
  requestId:z.string().uuid().optional(),
  confirmCost:z.number().int().nonnegative().optional(),
  orderId: z.string().optional(),
  revenda: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = consultSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Verifique a placa informada (ex.: BRA2E19 ou ABC1234)." }, { status: 400 });
    }

    const cleanPlate = placaEstrita(parsed.data.plate);
    if (!cleanPlate) {
      return NextResponse.json(
        { error: "Placa inválida. Use formato Mercosul (ABC1D23) ou antigo (ABC1234)." },
        { status: 400 }
      );
    }

    const user = await getSessionUser();
    const pricePaidBrl = 0;
    const isShowcase = false;
    // Crédito consumido nesta chamada (para devolver se a base oficial falhar)
    let receipt:string|null=null;

    // Trava anti-laudo inventado: sem base oficial ligada, nem cobra nem consome crédito.
    if (parsed.data.tier !== "FREE_XRAY" && !isShowcase && missingSourcesForTier(parsed.data.tier).length) {
      return NextResponse.json({ error: UNAVAILABLE_MSG, unavailable: true }, { status: 503 });
    }

    // Controle de acesso para camadas pagas (FREE_XRAY é sempre 100% gratuito!)
    if (parsed.data.tier !== "FREE_XRAY") {

      let authorized=false;
      if(user?.role==="ADMIN"){
        if(!(await getPanelUser())||req.headers.get("origin")!=="https://placalivre.click")return NextResponse.json({error:"Abra o painel do titular."},{status:403});
        const tier=parsed.data.tier;
        const expected=Math.round(COMPLETE_COST*100)+(tier==="BIN_ONLY"?0:price(tier,await catalog()));
        if(parsed.data.confirmCost!==expected)return NextResponse.json({error:"Atualize os custos e confirme a consulta no painel."},{status:409});
        const {grant}=await import("@/lib/deliveries");
        const settings=await store.getSettings();
        const code=({BIN_ONLY:"BIN_1",GRAVAME_ONLY:"GRAVAME_1",AUCTION_ONLY:"AUCTION_1",ESSENTIAL:"ESSENTIAL_1",COMPLETE:"COMPLETE_1",REFRESH_DYNAMIC:""})[tier];
        const p=settings.plans.find(x=>x.code===code);
        if(!p||!parsed.data.requestId)return NextResponse.json({error:"Confirme o serviço no painel."},{status:400});
        const job="interno-"+user.id+"-"+parsed.data.requestId;
        await grant(job,user.id,p,cleanPlate);
        return NextResponse.json({job},{status:202});
      }

      if(!authorized && user && parsed.data.revenda && parsed.data.tier==="BIN_ONLY"){
        receipt=await take(user.id,"revendas");
        if(!receipt)return NextResponse.json({error:"Sem saldo de revenda. Confira os créditos em Serviços."},{status:402});
        authorized=true;
      }
      if(!authorized && user){
        const job=await reserve(user.id,parsed.data.tier,cleanPlate,user.id+"-"+(parsed.data.requestId??crypto.randomUUID()));
        if(job.id)return NextResponse.json({job:job.id},{status:202});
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
                  : parsed.data.tier==="COMPLETE"?"COMPLETE_1":"ESSENTIAL_1";
        return NextResponse.json(
          {
            error: "Esta consulta exige crédito. Se já pagou, confira a confirmação na sua conta antes de comprar novamente.",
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
      if(receipt&&user)await commercial("restore",{user:user.id,id:receipt});
      if (err instanceof PaidDataUnavailableError) {
        console.warn("Base oficial indisponível, laudo recusado:", cleanPlate, err.missing.join(","));
        return NextResponse.json({ error: UNAVAILABLE_MSG, unavailable: true }, { status: 503 });
      }
      if (err instanceof VehicleSourceUnavailableError || err instanceof VehicleNotFoundError) {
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

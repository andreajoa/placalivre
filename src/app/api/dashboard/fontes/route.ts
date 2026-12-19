import {catalog,cost} from "@/lib/providers/credpro";
import {alerts,queue,type Margins} from "@/lib/deliveries";
import { resumo } from "@/lib/margens";
import { NextResponse } from "next/server";
import { getPanelUser } from "@/lib/panel";
import { store } from "@/lib/store";
import { calculateStripeFee } from "@/data/plans-pricing";
import { BASIC_COST, COMPLETE_COST, fetchApiPlacasLiveBalance } from "@/lib/providers/bureaus";
import { configuredSources, missingSourcesForTier, tierForProduct } from "@/lib/providers/paid-readiness";

export const dynamic = "force-dynamic";



/**
 * Painel do dono: saldo ao vivo da API Placas + o que cada produto custa e quanto sobra.
 * Só mostra custo de fonte que existe; produto sem fonte aparece como "não vendido".
 */
export async function GET() {
  const user = await getPanelUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  const apiPlacas = await fetchApiPlacasLiveBalance();
  const custoConsulta = apiPlacas.pricePerQueryBrl??BASIC_COST;
  const [prices,pending,history]=await Promise.all([catalog().catch(()=>null),alerts().catch(()=>null),
    queue<{rows:{tier:string;basic_cost:number|null;provider_cost:number|null;created:number;state:string;done:number}[]}>("costs").catch(()=>null)]);
  const fontes = configuredSources();

  const dados = await store.financialData();
  const vendas = await queue<Margins>("margins").catch(()=>null);
  const produtos = (await store.getSettings()).plans.map((p) => {
    const tier = tierForProduct(p.code);
    const faltando = tier ? missingSourcesForTier(tier) : [];
    const vendido = faltando.length===0 && (!!tier || (fontes.basic && apiPlacas.ok && (apiPlacas.balanceBrl??0)>=BASIC_COST));
    let custo:number|null=null;
    if(!tier)custo=apiPlacas.ok?custoConsulta:null;
    else if(tier==="BIN_ONLY")custo=COMPLETE_COST;
    else if(prices){try{custo=cost(p,tier,prices)/100}catch{/* sem cotação */}}
    const taxaCartao = !p.priceBrl ? 0 : calculateStripeFee(p.priceBrl, "card");
    const taxaPix = calculateStripeFee(p.priceBrl, "pix");
    return {
      code: p.code,
      nome: p.code === "FREE" ? "Consulta por placa" : p.name,
      precoBrl: p.priceBrl,
      intervalo: p.interval,
      vendido,
      faltando,
      custoFonteBrl: custo,
      taxaCartaoBrl: taxaCartao,
      taxaPixBrl: taxaPix,
      lucroPixBrl: custo === null ? null : Number((p.priceBrl - custo - taxaPix).toFixed(2)),
      lucroCartaoBrl: custo === null ? null : Number((p.priceBrl - custo - taxaCartao).toFixed(2)),
    };
  });

  const saldo = apiPlacas.balanceBrl ?? null;
  const nivel = saldo === null ? "desconhecido" : saldo < 10 ? "critico" : saldo < 20 ? "baixo" : "ok";

  return NextResponse.json(
    {
      credpro:{vendas:vendas?.rows??null,catalogo:prices,pendentes:pending?.rows??null,ultimos:history?.rows.slice(0,20)??null},
      periodos: resumo(dados.orders, dados.reports, process.env.PL_OWNER_ID),
      verificadoEm: new Date().toISOString(),
      apiPlacas: {
        ligada: Boolean(process.env.API_PLACAS_TOKEN?.trim() || process.env.APIPLACAS_TOKEN?.trim()),
        respondeu: apiPlacas.ok,
        saldoBrl: saldo,
        consultasDisponiveis: saldo === null ? null : Math.floor(Math.round(100*saldo)/Math.round(BASIC_COST*100)),
        custoPorConsultaBrl: custoConsulta,
        nivel,
        recarregarEm: "https://apiplacas.com.br/comprar",
      },
      placadataConfigurada: Boolean(process.env.PLACADATA_API_KEY?.trim()),
      outrasFontes: {
        directData: fontes.directData,
        anyCar: fontes.anyCar,
      },
      custoConsultaGratisBrl: custoConsulta,
      produtos,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

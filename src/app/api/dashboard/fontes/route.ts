import { resumo } from "@/lib/margens";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { store } from "@/lib/store";
import { calculateStripeFee } from "@/data/plans-pricing";
import { fetchApiPlacasLiveBalance } from "@/lib/providers/bureaus";
import { configuredSources, missingSourcesForTier, tierForProduct } from "@/lib/providers/paid-readiness";

export const dynamic = "force-dynamic";

/** Custo REAL por consulta de cada fonte ligada (centavos medidos na conta). */
const SOURCE_COST_BRL = { apiPlacasPorConsulta: 0.03 };

/**
 * Painel do dono: saldo ao vivo da API Placas + o que cada produto custa e quanto sobra.
 * Só mostra custo de fonte que existe; produto sem fonte aparece como "não vendido".
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  const apiPlacas = await fetchApiPlacasLiveBalance();
  const custoConsulta = apiPlacas.pricePerQueryBrl ?? SOURCE_COST_BRL.apiPlacasPorConsulta;
  const fontes = configuredSources();

  const dados = await store.financialData();
  const produtos = (await store.getSettings()).plans.map((p) => {
    const tier = tierForProduct(p.code);
    const faltando = tier ? missingSourcesForTier(tier) : [];
    if (fontes.basic && (process.env.API_PLACAS_TOKEN?.trim() || process.env.APIPLACAS_TOKEN?.trim()) && !(apiPlacas.queriesAvailable ?? 0)) faltando.push("SALDO_API_PLACAS");
    const vendido = faltando.length === 0;
    // Hoje só a API Placas está ligada: ela cobre o cadastro da placa (BIN).
    const consultasPorVenda = Math.max(1, p.includedCompleteQueries || 1);
    const custo = vendido && apiPlacas.ok && (tier === "BIN_ONLY" || p.code === "FREE") ? Number((custoConsulta * consultasPorVenda).toFixed(2)) : null;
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
      periodos: resumo(dados.orders, dados.reports, process.env.PL_OWNER_ID),
      verificadoEm: new Date().toISOString(),
      apiPlacas: {
        ligada: Boolean(process.env.API_PLACAS_TOKEN?.trim() || process.env.APIPLACAS_TOKEN?.trim()),
        respondeu: apiPlacas.ok,
        saldoBrl: saldo,
        consultasDisponiveis: apiPlacas.queriesAvailable ?? null,
        custoPorConsultaBrl: custoConsulta,
        nivel,
        recarregarEm: "https://apiplacas.com.br/comprar",
      },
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

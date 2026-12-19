import { NextRequest, NextResponse } from "next/server";
import {
  type FipeTipo,
  fipeBrands,
  fipeHistory,
  fipeModels,
  mirrorHistory,
  fipePrice,
  fipeYears,
  realVariationPct,
} from "@/lib/providers/fipe-oficial";

const TIPOS: FipeTipo[] = ["carros", "motos", "caminhoes"];
const ID = /^[0-9A-Za-z-]{1,20}$/;

/**
 * Consulta FIPE oficial passo a passo:
 *  ?tipo=carros                      → marcas
 *  ?tipo=carros&marca=23             → modelos
 *  ?tipo=carros&marca=23&modelo=8988 → anos
 *  ...&ano=2024-5                    → preço do mês + histórico real de 12 meses
 */
export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams;
  const tipo = (sp.get("tipo") || "carros") as FipeTipo;
  const marca = sp.get("marca") || "";
  const modelo = sp.get("modelo") || "";
  const ano = sp.get("ano") || "";

  if (!TIPOS.includes(tipo) || [marca, modelo, ano].some((v) => v && !ID.test(v))) {
    return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
  }

  try {
    if (!marca) return NextResponse.json({ marcas: await fipeBrands(tipo) });
    if (!modelo) return NextResponse.json({ modelos: await fipeModels(tipo, marca) });
    if (!ano) return NextResponse.json({ anos: await fipeYears(tipo, marca, modelo) });

    const atual = await fipePrice(tipo, marca, modelo, ano);
    let historico: Awaited<ReturnType<typeof fipeHistory>> = [];
    try {
      historico = atual.source === "PARALLELUM_FIPE" ? await mirrorHistory(tipo, atual, ano) : await fipeHistory((ref) => fipePrice(tipo, marca, modelo, ano, ref), 12);
    } catch {
      historico = [];
    }
    return NextResponse.json(
      { atual, historico, variacao12mPct: realVariationPct(historico), fonte: atual.source === "PARALLELUM_FIPE" ? "Tabela FIPE" : "Tabela FIPE oficial (veiculos.fipe.org.br)" },
      { headers: { "Cache-Control": "public, max-age=3600" } }
    );
  } catch (error) {
    console.error("FIPE oficial indisponível:", error);
    return NextResponse.json(
      { error: "A tabela FIPE oficial não respondeu agora. Tente de novo em alguns segundos." },
      { status: 503 }
    );
  }
}

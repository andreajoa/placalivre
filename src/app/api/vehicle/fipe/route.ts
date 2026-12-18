import { NextRequest, NextResponse } from "next/server";
import { BRAZIL_MODEL_CATALOG, searchVehicleProfiles } from "@/data/brazil-models";
import { fetchFipeBrands, fetchFipeByCode } from "@/lib/providers/fipe";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || "Todos";
  const fipeCode = searchParams.get("fipeCode");
  const mode = searchParams.get("mode");

  if (fipeCode) {
    const live = await fetchFipeByCode(fipeCode);
    return NextResponse.json({ live });
  }

  if (mode === "brands") {
    const brands = await fetchFipeBrands("carros");
    return NextResponse.json({ brands });
  }

  const models = searchVehicleProfiles(q, category);
  return NextResponse.json({
    totalCatalog: BRAZIL_MODEL_CATALOG.length,
    models: models.map(({slug,brand,model,category,yearsRange})=>({slug,brand,model,category,yearsRange})),
  });
}

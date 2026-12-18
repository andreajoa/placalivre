import { NextResponse } from "next/server";
import { configuredSources, missingSourcesForTier } from "@/lib/providers/paid-readiness";
import type { ReportTier } from "@/lib/providers/types";

export const dynamic = "force-dynamic";

const TIERS: ReportTier[] = ["BIN_ONLY", "GRAVAME_ONLY", "AUCTION_ONLY", "ESSENTIAL", "COMPLETE"];

/** Quais consultas têm fonte real ligada agora (a tela só oferece essas). */
export async function GET() {
  const placa = configuredSources().basic;
  const camadas = Object.fromEntries(TIERS.map((t) => [t, missingSourcesForTier(t).length === 0]));
  return NextResponse.json(
    { placa, camadas: { FREE_XRAY: placa, ...camadas }, fipeOficial: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}

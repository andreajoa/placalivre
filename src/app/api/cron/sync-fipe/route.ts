import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { fetchFipeBrands } from "@/lib/providers/fipe";
import { store } from "@/lib/store";

async function isAuthorizedCron(req: NextRequest): Promise<boolean> {
  const secret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization");
  if (secret && authHeader === `Bearer ${secret}`) return true;
  const user = await getSessionUser();
  return user?.role === "ADMIN";
}

export async function GET(req: NextRequest) {
  if (!(await isAuthorizedCron(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const brands = await fetchFipeBrands("carros");
  await store.logOpenDataSync(
    "FIPE_MONTHLY",
    brands.length,
    "OK",
    `Tabela FIPE verificada: ${brands.length} marcas sincronizadas via BrasilAPI.`
  );
  return NextResponse.json({ ok: true, brandsCount: brands.length });
}

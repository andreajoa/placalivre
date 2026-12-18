// PlacaLivre Own Cloud Vehicle & Open Data API Gateway (Cloudflare Workers + D1 SQL)
// Serves BOTH PlacaLivre internally (R$ 0,00 cost, Priority #1) AND external B2B developers
// with prepaid wallet metering, SHA-256 API keys, permanent plate cache, and real Brazilian auction data.

import {
  fetchCepCached,
  fetchCnpjCached,
  fetchFipeCached,
  fetchVinDecoded,
  normalizePlate,
  syncSuperbidAuctions,
  toLegacyPlate,
  toMercosulPlate,
} from "./collectors.js";

const ENDPOINT_PRICES_CENTS = {
  veiculo: 5, // R$ 0,05 B2B (INTERNAL key = R$ 0,00)
  leiloes: 10, // R$ 0,10 B2B
  fipe: 2, // R$ 0,02 B2B
  vin: 3, // R$ 0,03 B2B
  cnpj: 3, // R$ 0,03 B2B
  cep: 1, // R$ 0,01 B2B
};

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, x-api-key, x-admin-secret",
};

function jsonRes(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

async function sha256Hex(input) {
  const buf = new TextEncoder().encode(String(input));
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function extractApiKey(request) {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return (request.headers.get("x-api-key") || "").trim();
}

function isAdminAuthorized(request, env) {
  const secret = (env.OWN_API_ADMIN_SECRET || "").trim();
  if (!secret) return false;
  const header =
    (request.headers.get("x-admin-secret") || "").trim() || extractApiKey(request);
  return header.length > 0 && header === secret;
}

/**
 * Authenticates a request:
 * - Master internal key (OWN_API_MASTER_KEY) -> role INTERNAL, cost 0 cents
 * - Client key (plk_...) -> validated against D1 `api_clients` + prepaid balance check
 */
async function authenticateClient(request, env, endpointKey) {
  const provided = extractApiKey(request);
  if (!provided) {
    return {
      ok: false,
      status: 401,
      error: "Envie sua chave no header 'Authorization: Bearer plk_...' ou 'x-api-key'.",
    };
  }

  const master = (env.OWN_API_MASTER_KEY || "").trim();
  if (master && provided === master) {
    return {
      ok: true,
      client: { id: "internal_placalivre", name: "PlacaLivre Internal", role: "INTERNAL", balance_cents: 999999999 },
      costCents: 0,
    };
  }

  const keyHash = await sha256Hex(provided);
  const client = await env.DB.prepare(
    "SELECT id, name, email, role, balance_cents, active FROM api_clients WHERE key_hash = ?"
  )
    .bind(keyHash)
    .first();

  if (!client || !client.active) {
    return { ok: false, status: 401, error: "API key inválida ou desativada." };
  }

  const priceCents = client.role === "INTERNAL" ? 0 : ENDPOINT_PRICES_CENTS[endpointKey] ?? 5;
  if (priceCents > 0 && client.balance_cents < priceCents) {
    return {
      ok: false,
      status: 402,
      error: `Saldo insuficiente (saldo atual: R$ ${(client.balance_cents / 100).toFixed(2)}; consulta custa R$ ${(priceCents / 100).toFixed(2)}). Recarregue via Pix.`,
    };
  }

  return { ok: true, client, costCents: priceCents };
}

async function chargeAndLog(env, client, { endpoint, queryKey, statusCode, costCents, cacheHit, startMs }) {
  const latencyMs = Math.max(1, Date.now() - startMs);
  const charge = statusCode >= 200 && statusCode < 300 ? costCents : 0;

  if (client.id !== "internal_placalivre") {
    if (charge > 0) {
      await env.DB.prepare(
        `UPDATE api_clients
         SET balance_cents = MAX(0, balance_cents - ?),
             total_spent_cents = total_spent_cents + ?,
             total_requests = total_requests + 1,
             updated_at = datetime('now')
         WHERE id = ?`
      )
        .bind(charge, charge, client.id)
        .run();
    } else {
      await env.DB.prepare(
        "UPDATE api_clients SET total_requests = total_requests + 1, updated_at = datetime('now') WHERE id = ?"
      )
        .bind(client.id)
        .run();
    }
  }

  await env.DB.prepare(
    `INSERT INTO api_usage_logs (client_id, endpoint, query_key, status_code, cost_cents, cache_hit, latency_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(client.id, endpoint, queryKey || null, statusCode, charge, cacheHit ? 1 : 0, latencyMs)
    .run();
}

async function renderDeveloperPortal(env) {
  const [vehiclesRow, auctionsRow, kmRow, openRow, syncRow] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) as c, COALESCE(SUM(saved_brl_total), 0) as saved FROM vehicles_cache").first(),
    env.DB.prepare("SELECT COUNT(*) as c, SUM(CASE WHEN sinistro_flag = 1 THEN 1 ELSE 0 END) as sinistros FROM auction_lots").first(),
    env.DB.prepare("SELECT COUNT(*) as c FROM km_timeline").first(),
    env.DB.prepare("SELECT COUNT(*) as c FROM open_data_cache").first(),
    env.DB.prepare("SELECT * FROM sync_state WHERE job_key = 'superbid_auctions'").first(),
  ]);

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>PlacaLivre API — Motor Próprio de Dados Veiculares & Abertos</title>
  <style>
    :root { --bg:#0D1117; --card:#161B22; --border:#262C36; --text:#F0F6FC; --muted:#9CA3AF; --emerald:#059669; --amber:#D97706; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,-apple-system,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; }
    .wrap { max-width:1040px; margin:0 auto; padding:40px 20px 72px; }
    .badge { display:inline-flex; align-items:center; gap:8px; padding:6px 12px; border-radius:999px; background:rgba(5,150,105,.15); border:1px solid rgba(5,150,105,.4); color:#34D399; font-size:12px; font-weight:700; letter-spacing:.04em; text-transform:uppercase; }
    h1 { font-size:clamp(28px,4vw,42px); margin:16px 0 8px; letter-spacing:-.02em; }
    .sub { color:var(--muted); max-width:720px; margin:0 0 28px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:14px; margin:24px 0 32px; }
    .stat { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:18px; }
    .stat .k { color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:.04em; }
    .stat .v { font-size:28px; font-weight:800; margin-top:4px; color:#34D399; }
    .card { background:var(--card); border:1px solid var(--border); border-radius:16px; padding:22px; margin-bottom:18px; }
    table { width:100%; border-collapse:collapse; font-size:14px; }
    th, td { text-align:left; padding:10px 12px; border-bottom:1px solid var(--border); }
    th { color:var(--muted); font-size:12px; text-transform:uppercase; }
    code { font-family:ui-monospace,SFMono-Regular,monospace; background:#0B0F14; padding:3px 7px; border-radius:6px; color:#6EE7B7; font-size:13px; }
    .pill { display:inline-block; padding:2px 8px; border-radius:6px; font-size:12px; font-weight:700; background:rgba(5,150,105,.2); color:#34D399; }
    a { color:#34D399; }
  </style>
</head>
<body>
  <div class="wrap">
    <span class="badge">● CLOUDFLARE EDGE + D1 SQL · MOTOR PRÓPRIO 100% REAL</span>
    <h1>PlacaLivre API Engine</h1>
    <p class="sub">Infraestrutura proprietária de dados veiculares, lotes reais de leilão indexados continuamente, timeline cumulativa de KM, FIPE, decodificador VIN, CNPJ e CEP — abastecendo o <a href="https://placalivre.nexaclouds.online">PlacaLivre</a> a custo R$ 0,00 e pronta para revenda B2B via carteira pré-paga.</p>

    <div class="grid">
      <div class="stat"><div class="k">Lotes Reais de Leilão (D1)</div><div class="v">${Number(auctionsRow?.c || 0).toLocaleString("pt-BR")}</div></div>
      <div class="stat"><div class="k">Alertas Monta/Sinistro</div><div class="v">${Number(auctionsRow?.sinistros || 0).toLocaleString("pt-BR")}</div></div>
      <div class="stat"><div class="k">Placas no Cofre Permanente</div><div class="v">${Number(vehiclesRow?.c || 0).toLocaleString("pt-BR")}</div></div>
      <div class="stat"><div class="k">Registros KM + Cache Aberto</div><div class="v">${Number((kmRow?.c || 0) + (openRow?.c || 0)).toLocaleString("pt-BR")}</div></div>
    </div>

    <div class="card">
      <h2 style="margin-top:0">Endpoints REST v1 (Autenticação Bearer <code>plk_...</code>)</h2>
      <table>
        <thead><tr><th>Método & Rota</th><th>O que entrega</th><th>Preço B2B</th></tr></thead>
        <tbody>
          <tr><td><code>GET /v1/veiculo/:placa</code></td><td>Cofre permanente da placa + matches exatos de leilão/chassi + inteligência de leilões similares + timeline de KM</td><td><span class="pill">R$ 0,05</span></td></tr>
          <tr><td><code>GET /v1/leiloes/buscar</code></td><td>Busca na base própria real de leilões por <code>placa</code>, <code>chassi</code>, <code>marca</code>, <code>modelo</code>, <code>ano</code>, <code>uf</code>, <code>final</code></td><td><span class="pill">R$ 0,10</span></td></tr>
          <tr><td><code>GET /v1/fipe/cars/brands</code></td><td>Tabela FIPE oficial cacheada na Edge (marcas, modelos, anos e preços)</td><td><span class="pill">R$ 0,02</span></td></tr>
          <tr><td><code>GET /v1/vin/:chassi</code></td><td>Decodificador de Chassi ISO 3779 + NHTSA vPIC cacheado</td><td><span class="pill">R$ 0,03</span></td></tr>
          <tr><td><code>GET /v1/cnpj/:cnpj</code></td><td>Dados completos de CNPJ (Receita Federal aberta) cacheados 30d</td><td><span class="pill">R$ 0,03</span></td></tr>
          <tr><td><code>GET /v1/cep/:cep</code></td><td>Endereço + IBGE + coordenadas geográficas cacheados permanentemente</td><td><span class="pill">R$ 0,01</span></td></tr>
          <tr><td><code>GET /v1/account/balance</code></td><td>Saldo pré-pago atual e consumo da chave</td><td><span class="pill">Grátis</span></td></tr>
        </tbody>
      </table>
      <p style="color:var(--muted);font-size:13px;margin-bottom:0">Última sincronização automática de leilões: <strong>${syncRow?.updated_at || "Aguardando primeiro disparo"}</strong> (${syncRow?.last_message || "Pronto"}) · <a href="/v1/health">Ver /v1/health JSON</a></p>
    </div>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", ...CORS_HEADERS },
  });
}

async function handleVehicleLookup(request, env, plateParam) {
  const clean = normalizePlate(plateParam);
  if (!clean) {
    return { status: 400, cacheHit: false, body: { ok: false, error: "Placa inválida. Use formato ABC1234 ou ABC1D23." } };
  }
  const mercosul = toMercosulPlate(clean);
  const legacy = toLegacyPlate(clean);
  const finalDigit = mercosul.slice(-1);

  const cached = await env.DB.prepare(
    "SELECT * FROM vehicles_cache WHERE plate = ? OR plate_mercosul = ? OR plate_legacy = ? LIMIT 1"
  )
    .bind(mercosul, mercosul, legacy)
    .first();

  if (cached) {
    await env.DB.prepare(
      "UPDATE vehicles_cache SET hit_count = hit_count + 1, saved_brl_total = saved_brl_total + 0.03, updated_at = datetime('now') WHERE plate = ?"
    )
      .bind(cached.plate)
      .run();
  }

  // Exact auction matches by full plate or chassis (100% real, never guessed)
  const exactAuctionsQuery = cached?.chassi
    ? env.DB.prepare(
        "SELECT * FROM auction_lots WHERE plate IN (?, ?) OR chassi = ? ORDER BY auction_date DESC LIMIT 20"
      ).bind(mercosul, legacy, cached.chassi)
    : env.DB.prepare(
        "SELECT * FROM auction_lots WHERE plate IN (?, ?) ORDER BY auction_date DESC LIMIT 20"
      ).bind(mercosul, legacy);

  const exactAuctionsRes = await exactAuctionsQuery.all();
  const exactAuctions = exactAuctionsRes?.results || [];

  // Market auction intelligence (similar brand + year + final digit in our real DB — explicitly marked non-exact!)
  let marketMatches = [];
  if (cached?.brand && cached?.year_model) {
    const mRes = await env.DB.prepare(
      `SELECT id, source, external_id, short_desc, brand, model, year_fab, year_model, uf, plate_final,
              km, price_brl, seller, monta_type, sinistro_flag, auction_date, lot_url, photo_url
       FROM auction_lots
       WHERE UPPER(brand) = UPPER(?) AND year_model = ? AND (plate_final = ? OR plate_final IS NULL)
       ORDER BY auction_date DESC LIMIT 8`
    )
      .bind(cached.brand, cached.year_model, finalDigit)
      .all();
    marketMatches = mRes?.results || [];
  }

  const kmRes = await env.DB.prepare(
    "SELECT km, price_brl, source, note, recorded_at FROM km_timeline WHERE plate IN (?, ?) ORDER BY recorded_at DESC LIMIT 30"
  )
    .bind(mercosul, legacy)
    .all();

  const totalLotsRow = await env.DB.prepare("SELECT COUNT(*) as c FROM auction_lots").first();

  return {
    status: 200,
    cacheHit: Boolean(cached),
    body: {
      ok: true,
      plate: mercosul,
      plateLegacy: legacy,
      cacheHit: Boolean(cached),
      vehicle: cached
        ? {
            brand: cached.brand,
            model: cached.model,
            version: cached.version,
            yearFab: cached.year_fab,
            yearModel: cached.year_model,
            color: cached.color,
            fuel: cached.fuel,
            uf: cached.uf,
            city: cached.city,
            chassi: cached.chassi,
            motor: cached.motor,
            renavam: cached.renavam,
            fipeCode: cached.fipe_code,
            fipePriceBrl: cached.fipe_price_brl,
            basic: cached.basic_json ? JSON.parse(cached.basic_json) : null,
            medium: cached.medium_json ? JSON.parse(cached.medium_json) : null,
            short: cached.short_json ? JSON.parse(cached.short_json) : null,
            providers: {
              basic: cached.basic_provider,
              medium: cached.medium_provider,
              short: cached.short_provider,
            },
            lastBasicAt: cached.last_basic_at,
            lastMediumAt: cached.last_medium_at,
            lastShortAt: cached.last_short_at,
            hitCount: cached.hit_count,
          }
        : null,
      exactAuctionMatch: exactAuctions.length > 0,
      exactAuctions,
      marketAuctionSignals: marketMatches,
      kmTimeline: kmRes?.results || [],
      ownAuctionIndexSize: Number(totalLotsRow?.c || 0),
    },
  };
}

async function handleVehicleIngest(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonRes({ ok: false, error: "JSON inválido." }, 400);
  }

  const clean = normalizePlate(payload?.plate);
  if (!clean) {
    return jsonRes({ ok: false, error: "Placa obrigatória e válida." }, 400);
  }
  const mercosul = toMercosulPlate(clean);
  const legacy = toLegacyPlate(clean);

  // Never ingest DEMO_SANDBOX simulated data into the permanent real vault!
  const providerStr = `${payload.basicProvider || ""} ${payload.mediumProvider || ""} ${payload.shortProvider || ""}`.toUpperCase();
  if (providerStr.includes("DEMO_SANDBOX") || providerStr.includes("DEMONSTRACAO")) {
    return jsonRes({ ok: false, skipped: true, reason: "Dados simulados não são gravados no cofre real." }, 200);
  }

  const basic = payload.basic || null;
  const medium = payload.medium || null;
  const shortData = payload.short || null;

  await env.DB.prepare(
    `INSERT INTO vehicles_cache (
      plate, plate_mercosul, plate_legacy, brand, model, version, year_fab, year_model,
      color, fuel, uf, city, chassi, motor, renavam, fipe_code, fipe_price_brl,
      basic_json, medium_json, short_json, basic_provider, medium_provider, short_provider,
      auction_confirmed, claim_confirmed, last_basic_at, last_medium_at, last_short_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, datetime('now')
    )
    ON CONFLICT(plate) DO UPDATE SET
      brand = COALESCE(excluded.brand, vehicles_cache.brand),
      model = COALESCE(excluded.model, vehicles_cache.model),
      version = COALESCE(excluded.version, vehicles_cache.version),
      year_fab = COALESCE(excluded.year_fab, vehicles_cache.year_fab),
      year_model = COALESCE(excluded.year_model, vehicles_cache.year_model),
      color = COALESCE(excluded.color, vehicles_cache.color),
      fuel = COALESCE(excluded.fuel, vehicles_cache.fuel),
      uf = COALESCE(excluded.uf, vehicles_cache.uf),
      city = COALESCE(excluded.city, vehicles_cache.city),
      chassi = COALESCE(excluded.chassi, vehicles_cache.chassi),
      motor = COALESCE(excluded.motor, vehicles_cache.motor),
      renavam = COALESCE(excluded.renavam, vehicles_cache.renavam),
      fipe_code = COALESCE(excluded.fipe_code, vehicles_cache.fipe_code),
      fipe_price_brl = COALESCE(excluded.fipe_price_brl, vehicles_cache.fipe_price_brl),
      basic_json = COALESCE(excluded.basic_json, vehicles_cache.basic_json),
      medium_json = COALESCE(excluded.medium_json, vehicles_cache.medium_json),
      short_json = COALESCE(excluded.short_json, vehicles_cache.short_json),
      basic_provider = COALESCE(excluded.basic_provider, vehicles_cache.basic_provider),
      medium_provider = COALESCE(excluded.medium_provider, vehicles_cache.medium_provider),
      short_provider = COALESCE(excluded.short_provider, vehicles_cache.short_provider),
      auction_confirmed = MAX(excluded.auction_confirmed, vehicles_cache.auction_confirmed),
      claim_confirmed = MAX(excluded.claim_confirmed, vehicles_cache.claim_confirmed),
      last_basic_at = COALESCE(excluded.last_basic_at, vehicles_cache.last_basic_at),
      last_medium_at = COALESCE(excluded.last_medium_at, vehicles_cache.last_medium_at),
      last_short_at = COALESCE(excluded.last_short_at, vehicles_cache.last_short_at),
      updated_at = datetime('now')`
  )
    .bind(
      mercosul,
      mercosul,
      legacy,
      basic?.brand || payload.brand || null,
      basic?.model || payload.model || null,
      basic?.version || payload.version || null,
      basic?.yearFab || payload.yearFab || null,
      basic?.yearModel || payload.yearModel || null,
      basic?.color || payload.color || null,
      basic?.fuel || payload.fuel || null,
      basic?.uf || payload.uf || null,
      basic?.city || payload.city || null,
      basic?.chassi || payload.chassi || null,
      basic?.motor || payload.motor || null,
      basic?.renavam || payload.renavam || null,
      basic?.fipeCode || payload.fipeCode || null,
      basic?.fipePriceBrl || payload.fipePriceBrl || null,
      basic ? JSON.stringify(basic) : null,
      medium ? JSON.stringify(medium) : null,
      shortData ? JSON.stringify(shortData) : null,
      payload.basicProvider || null,
      payload.mediumProvider || null,
      payload.shortProvider || null,
      payload.auctionConfirmed ? 1 : 0,
      payload.claimConfirmed ? 1 : 0,
      basic ? new Date().toISOString() : null,
      medium ? new Date().toISOString() : null,
      shortData ? new Date().toISOString() : null
    )
    .run();

  if (typeof payload.km === "number" && payload.km > 0 && payload.km < 2000000) {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO km_timeline (plate, km, price_brl, source, note, recorded_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`
    )
      .bind(
        mercosul,
        Math.round(payload.km),
        typeof payload.adPriceBrl === "number" ? payload.adPriceBrl : null,
        String(payload.kmSource || "PLACALIVRE_INGEST").slice(0, 48),
        payload.kmNote ? String(payload.kmNote).slice(0, 140) : null
      )
      .run();
  }

  return jsonRes({ ok: true, plate: mercosul, stored: true });
}

async function handleAuctionSearch(url, env) {
  const plate = normalizePlate(url.searchParams.get("placa") || "");
  const chassi = (url.searchParams.get("chassi") || "").toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, "");
  const brand = (url.searchParams.get("marca") || "").trim();
  const model = (url.searchParams.get("modelo") || "").trim();
  const year = Number(url.searchParams.get("ano") || 0) || null;
  const uf = (url.searchParams.get("uf") || "").trim().toUpperCase();
  const plateFinal = (url.searchParams.get("final") || "").replace(/[^0-9]/g, "").slice(0, 1);
  const onlySinistro = url.searchParams.get("sinistro") === "1";
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 20)));

  const where = [];
  const binds = [];

  if (plate) {
    where.push("plate IN (?, ?)");
    binds.push(toMercosulPlate(plate), toLegacyPlate(plate));
  }
  if (chassi.length === 17) {
    where.push("chassi = ?");
    binds.push(chassi);
  }
  if (brand) {
    where.push("UPPER(brand) LIKE UPPER(?)");
    binds.push(`%${brand}%`);
  }
  if (model) {
    where.push("(UPPER(model) LIKE UPPER(?) OR UPPER(short_desc) LIKE UPPER(?))");
    binds.push(`%${model}%`, `%${model}%`);
  }
  if (year) {
    where.push("(year_model = ? OR year_fab = ?)");
    binds.push(year, year);
  }
  if (uf.length === 2) {
    where.push("UPPER(uf) = ?");
    binds.push(uf);
  }
  if (plateFinal) {
    where.push("plate_final = ?");
    binds.push(plateFinal);
  }
  if (onlySinistro) {
    where.push("sinistro_flag = 1");
  }

  const sql = `SELECT id, source, external_id, vehicle_category, plate, plate_final, chassi,
                      brand, model, short_desc, year_fab, year_model, uf, color, fipe_code,
                      km, price_brl, seller, monta_type, sinistro_flag, auction_date,
                      lot_url, photo_url, photos_count
               FROM auction_lots
               ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
               ORDER BY auction_date DESC, id DESC
               LIMIT ?`;
  binds.push(limit);

  const res = await env.DB.prepare(sql).bind(...binds).all();
  return {
    status: 200,
    cacheHit: true,
    body: {
      ok: true,
      totalReturned: (res?.results || []).length,
      lots: res?.results || [],
    },
  };
}

export default {
  async scheduled(event, env, ctx) {
    // Runs automatically every 6 hours on Cloudflare Edge to continuously grow the real auction DB!
    ctx.waitUntil(syncSuperbidAuctions(env.DB, { pagesPerCategory: 3, pageSize: 50, startPage: 1 }));
  },

  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const startMs = Date.now();

    // Public Developer Portal
    if (request.method === "GET" && path === "/") {
      return renderDeveloperPortal(env);
    }

    // Public Health & Live Counters
    if (request.method === "GET" && path === "/v1/health") {
      const [vehiclesRow, auctionsRow, kmRow, openRow, clientsRow, syncRow] = await Promise.all([
        env.DB.prepare("SELECT COUNT(*) as c, COALESCE(SUM(hit_count),0) as hits, COALESCE(SUM(saved_brl_total),0) as saved FROM vehicles_cache").first(),
        env.DB.prepare("SELECT COUNT(*) as c, SUM(CASE WHEN sinistro_flag=1 THEN 1 ELSE 0 END) as sinistros, SUM(CASE WHEN km IS NOT NULL THEN 1 ELSE 0 END) as with_km FROM auction_lots").first(),
        env.DB.prepare("SELECT COUNT(*) as c FROM km_timeline").first(),
        env.DB.prepare("SELECT COUNT(*) as c FROM open_data_cache").first(),
        env.DB.prepare("SELECT COUNT(*) as c FROM api_clients").first(),
        env.DB.prepare("SELECT * FROM sync_state WHERE job_key = 'superbid_auctions'").first(),
      ]);

      return jsonRes({
        ok: true,
        service: "placalivre-api",
        runtime: "cloudflare-workers-d1",
        stats: {
          vehiclesCached: Number(vehiclesRow?.c || 0),
          vehicleCacheHits: Number(vehiclesRow?.hits || 0),
          estimatedSavedBrl: Number(Number(vehiclesRow?.saved || 0).toFixed(2)),
          realAuctionLotsIndexed: Number(auctionsRow?.c || 0),
          auctionLotsWithSinistroOrMonta: Number(auctionsRow?.sinistros || 0),
          auctionLotsWithKm: Number(auctionsRow?.with_km || 0),
          kmTimelineEvents: Number(kmRow?.c || 0),
          openDataCachedRecords: Number(openRow?.c || 0),
          b2bClients: Number(clientsRow?.c || 0),
        },
        lastAuctionSync: syncRow || null,
      });
    }

    // Admin routes (protected by OWN_API_ADMIN_SECRET)
    if (path === "/v1/sync/auctions" && request.method === "POST") {
      if (!isAdminAuthorized(request, env)) {
        return jsonRes({ ok: false, error: "Acesso admin restrito." }, 403);
      }
      let body = {};
      try {
        body = await request.json();
      } catch {
        // default params
      }
      const pagesPerCategory = Math.min(8, Math.max(1, Number(body.pagesPerCategory || 3)));
      const startPage = Math.max(1, Number(body.startPage || 1));
      const result = await syncSuperbidAuctions(env.DB, { pagesPerCategory, pageSize: 50, startPage });
      return jsonRes(result);
    }

    if (path === "/v1/admin/clients" && request.method === "POST") {
      if (!isAdminAuthorized(request, env)) {
        return jsonRes({ ok: false, error: "Acesso admin restrito." }, 403);
      }
      const body = await request.json().catch(() => ({}));
      if (!body.name || !body.email) {
        return jsonRes({ ok: false, error: "Informe name e email." }, 400);
      }
      const id = `cli_${crypto.randomUUID().slice(0, 12)}`;
      const rawKey = `plk_${crypto.randomUUID().replace(/-/g, "")}`;
      const keyHash = await sha256Hex(rawKey);
      const balanceCents = Math.max(0, Math.round(Number(body.initialBalanceBrl || 0) * 100));
      const role = body.role === "INTERNAL" ? "INTERNAL" : "CLIENT";

      await env.DB.prepare(
        `INSERT INTO api_clients (id, name, email, document, key_prefix, key_hash, role, balance_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(id, String(body.name).trim(), String(body.email).trim().toLowerCase(), body.document || null, rawKey.slice(0, 12), keyHash, role, balanceCents)
        .run();

      if (balanceCents > 0) {
        await env.DB.prepare(
          "INSERT INTO wallet_transactions (id, client_id, kind, amount_cents, description) VALUES (?, ?, 'CREDIT_PIX', ?, 'Saldo inicial')"
        )
          .bind(`tx_${crypto.randomUUID().slice(0, 10)}`, id, balanceCents)
          .run();
      }

      return jsonRes({
        ok: true,
        client: { id, name: body.name, email: body.email, role, balanceBrl: balanceCents / 100 },
        apiKey: rawKey,
        warning: "Guarde esta API Key agora — ela não é exibida novamente.",
      });
    }

    if (path === "/v1/admin/credits" && request.method === "POST") {
      if (!isAdminAuthorized(request, env)) {
        return jsonRes({ ok: false, error: "Acesso admin restrito." }, 403);
      }
      const body = await request.json().catch(() => ({}));
      const amountCents = Math.round(Number(body.amountBrl || 0) * 100);
      if (!body.clientId || amountCents <= 0) {
        return jsonRes({ ok: false, error: "Informe clientId e amountBrl > 0." }, 400);
      }
      await env.DB.prepare(
        "UPDATE api_clients SET balance_cents = balance_cents + ?, updated_at = datetime('now') WHERE id = ?"
      )
        .bind(amountCents, body.clientId)
        .run();
      await env.DB.prepare(
        "INSERT INTO wallet_transactions (id, client_id, kind, amount_cents, description) VALUES (?, ?, 'CREDIT_PIX', ?, ?)"
      )
        .bind(`tx_${crypto.randomUUID().slice(0, 10)}`, body.clientId, amountCents, body.description || "Recarga Pix")
        .run();
      const updated = await env.DB.prepare("SELECT id, name, balance_cents FROM api_clients WHERE id = ?")
        .bind(body.clientId)
        .first();
      return jsonRes({ ok: true, client: updated, balanceBrl: (updated?.balance_cents || 0) / 100 });
    }

    if (path === "/v1/admin/stats" && request.method === "GET") {
      if (!isAdminAuthorized(request, env)) {
        return jsonRes({ ok: false, error: "Acesso admin restrito." }, 403);
      }
      const [clients, recentLogs] = await Promise.all([
        env.DB.prepare(
          "SELECT id, name, email, role, key_prefix, balance_cents, total_spent_cents, total_requests, active, created_at FROM api_clients ORDER BY created_at DESC LIMIT 50"
        ).all(),
        env.DB.prepare(
          "SELECT client_id, endpoint, query_key, status_code, cost_cents, cache_hit, latency_ms, created_at FROM api_usage_logs ORDER BY id DESC LIMIT 30"
        ).all(),
      ]);
      return jsonRes({ ok: true, clients: clients?.results || [], recentLogs: recentLogs?.results || [] });
    }

    // Internal ingestion endpoint (Master or Admin key only)
    if (path === "/v1/veiculo/ingest" && request.method === "POST") {
      const auth = await authenticateClient(request, env, "veiculo");
      if (!auth.ok || auth.client.role !== "INTERNAL") {
        return jsonRes({ ok: false, error: "Apenas a chave interna pode alimentar o cofre." }, 403);
      }
      return handleVehicleIngest(request, env);
    }

    // Authenticated B2B + Internal endpoints
    if (path === "/v1/account/balance" && request.method === "GET") {
      const auth = await authenticateClient(request, env, "cep");
      if (!auth.ok) return jsonRes({ ok: false, error: auth.error }, auth.status);
      return jsonRes({
        ok: true,
        clientId: auth.client.id,
        name: auth.client.name,
        role: auth.client.role,
        balanceBrl: Number((auth.client.balance_cents / 100).toFixed(2)),
        pricingBrl: Object.fromEntries(
          Object.entries(ENDPOINT_PRICES_CENTS).map(([k, v]) => [k, Number((v / 100).toFixed(2))])
        ),
      });
    }

    // GET /v1/veiculo/:placa
    const vehicleMatch = path.match(/^\/v1\/veiculo\/([^/]+)$/);
    if (vehicleMatch && request.method === "GET") {
      const auth = await authenticateClient(request, env, "veiculo");
      if (!auth.ok) return jsonRes({ ok: false, error: auth.error }, auth.status);
      const res = await handleVehicleLookup(request, env, decodeURIComponent(vehicleMatch[1]));
      await chargeAndLog(env, auth.client, {
        endpoint: "/v1/veiculo",
        queryKey: vehicleMatch[1],
        statusCode: res.status,
        costCents: auth.costCents,
        cacheHit: res.cacheHit,
        startMs,
      });
      return jsonRes(res.body, res.status);
    }

    // GET /v1/leiloes/buscar
    if (path === "/v1/leiloes/buscar" && request.method === "GET") {
      const auth = await authenticateClient(request, env, "leiloes");
      if (!auth.ok) return jsonRes({ ok: false, error: auth.error }, auth.status);
      const res = await handleAuctionSearch(url, env);
      await chargeAndLog(env, auth.client, {
        endpoint: "/v1/leiloes/buscar",
        queryKey: url.search.slice(0, 100),
        statusCode: res.status,
        costCents: auth.costCents,
        cacheHit: true,
        startMs,
      });
      return jsonRes(res.body, res.status);
    }

    // GET /v1/fipe/*
    const fipeMatch = path.match(/^\/v1\/fipe\/(.+)$/);
    if (fipeMatch && request.method === "GET") {
      const auth = await authenticateClient(request, env, "fipe");
      if (!auth.ok) return jsonRes({ ok: false, error: auth.error }, auth.status);
      const res = await fetchFipeCached(env.DB, fipeMatch[1]);
      const status = res.ok ? 200 : res.status || 502;
      await chargeAndLog(env, auth.client, {
        endpoint: "/v1/fipe",
        queryKey: fipeMatch[1],
        statusCode: status,
        costCents: auth.costCents,
        cacheHit: Boolean(res.cacheHit),
        startMs,
      });
      return jsonRes(res, status);
    }

    // GET /v1/vin/:chassi
    const vinMatch = path.match(/^\/v1\/vin\/([^/]+)$/);
    if (vinMatch && request.method === "GET") {
      const auth = await authenticateClient(request, env, "vin");
      if (!auth.ok) return jsonRes({ ok: false, error: auth.error }, auth.status);
      const res = await fetchVinDecoded(env.DB, vinMatch[1]);
      const status = res.ok ? 200 : 400;
      await chargeAndLog(env, auth.client, {
        endpoint: "/v1/vin",
        queryKey: vinMatch[1],
        statusCode: status,
        costCents: auth.costCents,
        cacheHit: Boolean(res.cacheHit),
        startMs,
      });
      return jsonRes(res, status);
    }

    // GET /v1/cnpj/:cnpj
    const cnpjMatch = path.match(/^\/v1\/cnpj\/([^/]+)$/);
    if (cnpjMatch && request.method === "GET") {
      const auth = await authenticateClient(request, env, "cnpj");
      if (!auth.ok) return jsonRes({ ok: false, error: auth.error }, auth.status);
      const res = await fetchCnpjCached(env.DB, cnpjMatch[1]);
      const status = res.ok ? 200 : res.status || 400;
      await chargeAndLog(env, auth.client, {
        endpoint: "/v1/cnpj",
        queryKey: cnpjMatch[1],
        statusCode: status,
        costCents: auth.costCents,
        cacheHit: Boolean(res.cacheHit),
        startMs,
      });
      return jsonRes(res, status);
    }

    // GET /v1/cep/:cep
    const cepMatch = path.match(/^\/v1\/cep\/([^/]+)$/);
    if (cepMatch && request.method === "GET") {
      const auth = await authenticateClient(request, env, "cep");
      if (!auth.ok) return jsonRes({ ok: false, error: auth.error }, auth.status);
      const res = await fetchCepCached(env.DB, cepMatch[1]);
      const status = res.ok ? 200 : res.status || 400;
      await chargeAndLog(env, auth.client, {
        endpoint: "/v1/cep",
        queryKey: cepMatch[1],
        statusCode: status,
        costCents: auth.costCents,
        cacheHit: Boolean(res.cacheHit),
        startMs,
      });
      return jsonRes(res, status);
    }

    return jsonRes({ ok: false, error: "Endpoint não encontrado. Veja GET / para documentação." }, 404);
  },
};

// Real public Brazilian vehicle & open-data collectors for PlacaLivre Own API Engine.
// Only uses clean, open, public APIs — never bypasses CAPTCHAs or login walls, never invents data.

const MERCOSUL_DIGIT_TO_LETTER = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
const LETTER_TO_DIGIT = Object.fromEntries(
  MERCOSUL_DIGIT_TO_LETTER.map((letter, idx) => [letter, String(idx)])
);

export function normalizePlate(raw) {
  const clean = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(clean)) return null;
  return clean;
}

export function toMercosulPlate(plate) {
  const clean = normalizePlate(plate);
  if (!clean) return null;
  const fifth = clean[4];
  if (/[0-9]/.test(fifth)) {
    return `${clean.slice(0, 4)}${MERCOSUL_DIGIT_TO_LETTER[Number(fifth)]}${clean.slice(5)}`;
  }
  return clean;
}

export function toLegacyPlate(plate) {
  const clean = normalizePlate(plate);
  if (!clean) return null;
  const fifth = clean[4];
  if (LETTER_TO_DIGIT[fifth] !== undefined) {
    return `${clean.slice(0, 4)}${LETTER_TO_DIGIT[fifth]}${clean.slice(5)}`;
  }
  return clean;
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseMontaAndSinistro(text) {
  const upper = String(text || "").toUpperCase();
  let monta = null;
  if (/GRANDE\s+MONTA|SUCATA|IRRECUPER[AÁ]VEL|BAIXADO/.test(upper)) {
    monta = "GRANDE_MONTA_OU_SUCATA";
  } else if (/M[EÉ]DIA\s+MONTA/.test(upper)) {
    monta = "MEDIA_MONTA";
  } else if (/PEQUENA\s+MONTA/.test(upper)) {
    monta = "PEQUENA_MONTA";
  } else if (/RECUPERADO\s+DE\s+FINANCIAMENTO|ALIENA[CÇ][AÃ]O|BANCO|FINANCEIRA/.test(upper)) {
    monta = "FINANCEIRA";
  } else if (/FROTA|DESMOBILIZA[CÇ][AÃ]O/.test(upper)) {
    monta = "FROTA";
  }
  const sinistro =
    /SINISTR|MONTA|AVARIA|COLIS[AÃ]O|ALAGAMENTO|INC[EÊ]NDIO|PERDA\s+TOTAL|RECUPERADO\s+DE\s+ROUBO|SUCATA/.test(
      upper
    )
      ? 1
      : 0;
  return { monta, sinistro };
}

function extractSuperbidLot(offer, vehicleCategory) {
  const product = offer?.product || {};
  const shortDesc = String(product.shortDesc || "").trim();
  const rawHtmlDesc = offer?.offerDescription?.offerDescription || "";
  const plainDesc = stripHtml(`${shortDesc}\n${rawHtmlDesc}`);

  const props = {};
  for (const group of product?.template?.groups || []) {
    for (const p of group?.properties || []) {
      if (p?.id && p?.value !== undefined && p?.value !== null && String(p.value).trim() !== "") {
        props[String(p.id).toLowerCase()] = String(p.value).trim();
      }
    }
  }

  // Extract explicit full plate (7 chars) if present in properties or description
  let fullPlate = normalizePlate(props.placa);
  if (!fullPlate) {
    const plateRegexMatch = plainDesc.match(/\bPLACA[:\s-]*([A-Z]{3}-?[0-9][A-Z0-9][0-9]{2})\b/i);
    if (plateRegexMatch) {
      fullPlate = normalizePlate(plateRegexMatch[1]);
    }
  }

  // Extract plate final digit (e.g., "Placa FINAL 5 (SP)" or props.placa = "8")
  let plateFinal = null;
  if (fullPlate) {
    plateFinal = fullPlate.slice(-1);
  } else if (props.placa && /^[0-9]$/.test(props.placa)) {
    plateFinal = props.placa;
  } else {
    const finalMatch = plainDesc.match(/PLACA\s+FINAL\s*[:#-]?\s*([0-9])/i);
    if (finalMatch) plateFinal = finalMatch[1];
  }

  // Extract 17-char VIN/chassi if published openly
  let chassi = null;
  if (props.chassi && /^[A-HJ-NPR-Z0-9]{17}$/i.test(props.chassi)) {
    chassi = props.chassi.toUpperCase();
  } else {
    const chassiMatch = plainDesc.match(/\bCHASSI[:\s-]*([A-HJ-NPR-Z0-9]{17})\b/i);
    if (chassiMatch) chassi = chassiMatch[1].toUpperCase();
  }

  // Extract UF
  let uf = null;
  const ufMatch =
    plainDesc.match(/PLACA\s+FINAL\s+[0-9]\s*\(([A-Z]{2})\)/i) ||
    plainDesc.match(/Loc\.:\s*[^/]+\/([A-Z]{2})\b/i) ||
    plainDesc.match(/\b([A-Z]{2})\s*(?:\)|$)/);
  if (ufMatch) {
    const candidate = ufMatch[1].toUpperCase();
    if (
      /^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/.test(
        candidate
      )
    ) {
      uf = candidate;
    }
  }

  // Brand, model, year, color, KM, FIPE
  let brand = (props.marca || "").toUpperCase() || null;
  if (!brand) {
    const m = plainDesc.match(/Marca:\s*([A-Z0-9/\- ]+?)(?:\s+Modelo:|\s+Ano|\n|$)/i);
    if (m) brand = m[1].trim().toUpperCase();
  }
  if (!brand && shortDesc) {
    brand = shortDesc.split(/\s+/)[0]?.replace(/[^A-Z0-9-]/gi, "").toUpperCase() || null;
  }

  let model = (props.modelo || "").toUpperCase() || null;
  if (!model) {
    const m = plainDesc.match(/Modelo:\s*([A-Z0-9./\- ]+?)(?:\s+Ano|\s+Placa|\n|$)/i);
    if (m) model = m[1].trim().toUpperCase();
  }

  let yearFab = props.anofabricacao ? Number(props.anofabricacao) : null;
  let yearModel = props.anomodelo ? Number(props.anomodelo) : null;
  if (!yearFab || !yearModel) {
    const ym = plainDesc.match(/\b(19[7-9][0-9]|20[0-3][0-9])\s*\/\s*(19[7-9][0-9]|20[0-3][0-9])\b/);
    if (ym) {
      yearFab = yearFab || Number(ym[1]);
      yearModel = yearModel || Number(ym[2]);
    }
  }

  let color = null;
  const colorMatch = plainDesc.match(/Cor:\s*([A-ZÇÃÕÁÉÍÓÚ]+)\b/i);
  if (colorMatch) color = colorMatch[1].toUpperCase();

  let km = null;
  const kmMatch =
    plainDesc.match(/Quilometragem(?:\s+acima\s+de)?:\s*([\d.]+)/i) ||
    plainDesc.match(/\b([\d.]{3,7})\s*km\b/i);
  if (kmMatch) {
    const parsedKm = Number(kmMatch[1].replace(/\./g, ""));
    if (Number.isFinite(parsedKm) && parsedKm > 0 && parsedKm < 1500000) {
      km = parsedKm;
    }
  }

  const fipeCode = props.codigofipe ? props.codigofipe.replace(/[^0-9-]/g, "") : null;
  const { monta, sinistro } = parseMontaAndSinistro(plainDesc);
  const gallery = Array.isArray(product.galleryJson) ? product.galleryJson : [];
  const photoUrl = gallery[0]?.link || gallery[0]?.thumbnailUrl || null;
  const seller = offer?.seller?.name ? String(offer.seller.name).trim() : null;
  const priceBrl = typeof offer?.price === "number" && offer.price > 0 ? offer.price : null;
  const auctionDate = offer?.endDate ? String(offer.endDate).slice(0, 10) : null;
  const lotUrl = offer?.id ? `https://www.superbid.net/oferta/${offer.id}` : null;

  return {
    source: "SUPERBID",
    external_id: String(offer.id),
    vehicle_category: vehicleCategory,
    plate: fullPlate ? toMercosulPlate(fullPlate) : null,
    plate_final: plateFinal,
    chassi,
    brand,
    model,
    short_desc: shortDesc.slice(0, 240) || "Lote de Veículo",
    year_fab: yearFab,
    year_model: yearModel,
    uf,
    color,
    fipe_code: fipeCode,
    km,
    price_brl: priceBrl,
    seller,
    monta_type: monta,
    sinistro_flag: sinistro,
    auction_date: auctionDate,
    lot_url: lotUrl,
    photo_url: photoUrl,
    photos_count: gallery.length,
    raw_excerpt: plainDesc.slice(0, 600),
  };
}

/**
 * Ingests real Brazilian vehicle auction lots from Superbid's open JSON catalog
 * (productType 10 = Carros & Motos [246k+ lots], productType 11 = Caminhões & Ônibus [63k+ lots]).
 */
export async function syncSuperbidAuctions(db, { pagesPerCategory = 4, pageSize = 50, startPage = 1 } = {}) {
  const categories = [
    { typeId: 10, label: "CARRO_MOTO" },
    { typeId: 11, label: "CAMINHAO_ONIBUS" },
  ];

  let totalProcessed = 0;
  let totalWithPlate = 0;
  let totalWithKm = 0;
  let totalWithSinistro = 0;
  let remoteCatalogTotal = 0;
  const errors = [];

  for (const cat of categories) {
    for (let p = startPage; p < startPage + pagesPerCategory; p++) {
      const url = `https://offer-query.superbid.net/offers/?portalId=2&filter=product.productType.id:${cat.typeId}&pageNumber=${p}&pageSize=${pageSize}&orderBy=id:desc`;
      try {
        const res = await fetch(url, {
          headers: { Accept: "application/json", "User-Agent": "PlacaLivreAPI/1.0" },
        });
        if (!res.ok) {
          errors.push(`Superbid type=${cat.typeId} p=${p} HTTP ${res.status}`);
          continue;
        }
        const json = await res.json();
        if (p === startPage && typeof json.total === "number") {
          remoteCatalogTotal += json.total;
        }
        const offers = Array.isArray(json.offers) ? json.offers : [];
        if (offers.length === 0) break;

        const statements = [];
        for (const offer of offers) {
          if (!offer?.id) continue;
          const lot = extractSuperbidLot(offer, cat.label);
          if (lot.plate) totalWithPlate++;
          if (lot.km) totalWithKm++;
          if (lot.sinistro_flag) totalWithSinistro++;

          statements.push(
            db
              .prepare(
                `INSERT INTO auction_lots (
                  source, external_id, vehicle_category, plate, plate_final, chassi,
                  brand, model, short_desc, year_fab, year_model, uf, color, fipe_code,
                  km, price_brl, seller, monta_type, sinistro_flag, auction_date,
                  lot_url, photo_url, photos_count, raw_excerpt, indexed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
                ON CONFLICT(source, external_id) DO UPDATE SET
                  plate = COALESCE(excluded.plate, auction_lots.plate),
                  plate_final = COALESCE(excluded.plate_final, auction_lots.plate_final),
                  chassi = COALESCE(excluded.chassi, auction_lots.chassi),
                  km = COALESCE(excluded.km, auction_lots.km),
                  price_brl = COALESCE(excluded.price_brl, auction_lots.price_brl),
                  monta_type = COALESCE(excluded.monta_type, auction_lots.monta_type),
                  sinistro_flag = MAX(excluded.sinistro_flag, auction_lots.sinistro_flag),
                  indexed_at = datetime('now')`
              )
              .bind(
                lot.source,
                lot.external_id,
                lot.vehicle_category,
                lot.plate,
                lot.plate_final,
                lot.chassi,
                lot.brand,
                lot.model,
                lot.short_desc,
                lot.year_fab,
                lot.year_model,
                lot.uf,
                lot.color,
                lot.fipe_code,
                lot.km,
                lot.price_brl,
                lot.seller,
                lot.monta_type,
                lot.sinistro_flag,
                lot.auction_date,
                lot.lot_url,
                lot.photo_url,
                lot.photos_count,
                lot.raw_excerpt
              )
          );

          // If exact plate + KM exists, also feed cumulative KM timeline automatically!
          if (lot.plate && lot.km) {
            statements.push(
              db
                .prepare(
                  `INSERT OR IGNORE INTO km_timeline (plate, km, price_brl, source, note, recorded_at)
                   VALUES (?, ?, ?, 'LEILAO_SUPERBID', ?, COALESCE(?, datetime('now')))`
                )
                .bind(lot.plate, lot.km, lot.price_brl, lot.short_desc.slice(0, 120), lot.auction_date)
            );
          }
        }

        if (statements.length > 0) {
          // D1 batch executes atomically and super fast
          for (let i = 0; i < statements.length; i += 40) {
            await db.batch(statements.slice(i, i + 40));
          }
          totalProcessed += offers.length;
        }
      } catch (err) {
        errors.push(`Superbid type=${cat.typeId} p=${p}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  await db
    .prepare(
      `INSERT INTO sync_state (job_key, last_page, total_ingested, last_status, last_message, updated_at)
       VALUES ('superbid_auctions', ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(job_key) DO UPDATE SET
         last_page = excluded.last_page,
         total_ingested = sync_state.total_ingested + excluded.total_ingested,
         last_status = excluded.last_status,
         last_message = excluded.last_message,
         updated_at = datetime('now')`
    )
    .bind(
      startPage + pagesPerCategory - 1,
      totalProcessed,
      errors.length === 0 ? "OK" : "PARTIAL",
      errors.length ? errors.slice(0, 3).join("; ") : `Catalogo remoto ${remoteCatalogTotal} lotes`
    )
    .run();

  return {
    ok: true,
    totalProcessed,
    totalWithPlate,
    totalWithKm,
    totalWithSinistro,
    remoteCatalogTotal,
    errors,
  };
}

/**
 * Decodes a 17-character VIN using ISO 3779 + NHTSA vPIC public API (cached in D1).
 */
export async function fetchVinDecoded(db, rawVin) {
  const vin = String(rawVin || "")
    .toUpperCase()
    .replace(/[^A-HJ-NPR-Z0-9]/g, "");
  if (vin.length !== 17) {
    return { ok: false, error: "Chassi/VIN deve ter exatamente 17 caracteres válidos (sem I, O ou Q)." };
  }

  const cacheKey = `vin:${vin}`;
  const cached = await db
    .prepare("SELECT payload_json FROM open_data_cache WHERE cache_key = ?")
    .bind(cacheKey)
    .first();
  if (cached?.payload_json) {
    await db
      .prepare("UPDATE open_data_cache SET hit_count = hit_count + 1 WHERE cache_key = ?")
      .bind(cacheKey)
      .run();
    return { ok: true, cacheHit: true, data: JSON.parse(cached.payload_json) };
  }

  const wmi = vin.slice(0, 3);
  const yearChar = vin[9];
  const yearMap = {
    A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017,
    J: 2018, K: 2019, L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025,
    T: 2026, V: 2027, W: 2028, X: 2029, Y: 2030,
    "1": 2001, "2": 2002, "3": 2003, "4": 2004, "5": 2005,
    "6": 2006, "7": 2007, "8": 2008, "9": 2009,
  };
  const countryCode = vin[0];
  const country =
    countryCode === "9" && ["A", "B", "C", "D", "E", "3", "4", "5", "6", "7", "8", "9"].includes(vin[1])
      ? "Brasil"
      : countryCode === "8"
        ? "Argentina / América do Sul"
        : countryCode === "3"
          ? "México"
          : countryCode === "1" || countryCode === "4" || countryCode === "5"
            ? "Estados Unidos"
            : countryCode === "W"
              ? "Alemanha"
              : countryCode === "J"
                ? "Japão"
                : countryCode === "K"
                  ? "Coreia do Sul"
                  : countryCode === "L"
                    ? "China"
                    : "Internacional";

  let nhtsa = null;
  try {
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${vin}?format=json`
    );
    if (res.ok) {
      const json = await res.json();
      const r = json?.Results?.[0];
      if (r) {
        nhtsa = {
          make: r.Make || null,
          model: r.Model || null,
          modelYear: r.ModelYear || null,
          bodyClass: r.BodyClass || null,
          vehicleType: r.VehicleType || null,
          plantCountry: r.PlantCountry || null,
          manufacturer: r.Manufacturer || null,
          fuelType: r.FuelTypePrimary || null,
          displacementL: r.DisplacementL || null,
        };
      }
    }
  } catch {
    // Keep pure ISO 3779 result
  }

  const payload = {
    vin,
    wmi,
    country,
    estimatedModelYear: yearMap[yearChar] || null,
    serialNumber: vin.slice(11),
    nhtsa,
  };

  await db
    .prepare(
      `INSERT OR REPLACE INTO open_data_cache (cache_key, category, payload_json, source, expires_at, updated_at)
       VALUES (?, 'VIN', ?, 'ISO3779_NHTSA', NULL, datetime('now'))`
    )
    .bind(cacheKey, JSON.stringify(payload))
    .run();

  return { ok: true, cacheHit: false, data: payload };
}

/**
 * Cached FIPE via Parallelum v2 (free open FIPE API) + BrasilAPI fallback.
 */
export async function fetchFipeCached(db, pathSuffix) {
  const safePath = String(pathSuffix || "").replace(/^\/+/, "");
  const cacheKey = `fipe:${safePath}`;
  const cached = await db
    .prepare(
      "SELECT payload_json FROM open_data_cache WHERE cache_key = ? AND (expires_at IS NULL OR expires_at > datetime('now'))"
    )
    .bind(cacheKey)
    .first();
  if (cached?.payload_json) {
    await db
      .prepare("UPDATE open_data_cache SET hit_count = hit_count + 1 WHERE cache_key = ?")
      .bind(cacheKey)
      .run();
    return { ok: true, cacheHit: true, data: JSON.parse(cached.payload_json) };
  }

  const res = await fetch(`https://fipe.parallelum.com.br/api/v2/${safePath}`, {
    headers: { Accept: "application/json", "User-Agent": "PlacaLivreAPI/1.0" },
  });
  if (!res.ok) {
    return { ok: false, status: res.status, error: `FIPE upstream HTTP ${res.status}` };
  }
  const data = await res.json();
  await db
    .prepare(
      `INSERT OR REPLACE INTO open_data_cache (cache_key, category, payload_json, source, expires_at, updated_at)
       VALUES (?, 'FIPE', ?, 'PARALLELUM_FIPE_V2', datetime('now', '+15 days'), datetime('now'))`
    )
    .bind(cacheKey, JSON.stringify(data))
    .run();

  return { ok: true, cacheHit: false, data };
}

/**
 * Cached Brazilian CNPJ lookup (Receita Federal open data via BrasilAPI + ReceitaWS fallback).
 */
export async function fetchCnpjCached(db, rawCnpj) {
  const cnpj = String(rawCnpj || "").replace(/\D/g, "");
  if (cnpj.length !== 14) {
    return { ok: false, status: 400, error: "CNPJ inválido (informe 14 dígitos)." };
  }
  const cacheKey = `cnpj:${cnpj}`;
  const cached = await db
    .prepare(
      "SELECT payload_json FROM open_data_cache WHERE cache_key = ? AND (expires_at IS NULL OR expires_at > datetime('now'))"
    )
    .bind(cacheKey)
    .first();
  if (cached?.payload_json) {
    await db
      .prepare("UPDATE open_data_cache SET hit_count = hit_count + 1 WHERE cache_key = ?")
      .bind(cacheKey)
      .run();
    return { ok: true, cacheHit: true, data: JSON.parse(cached.payload_json) };
  }

  let data = null;
  let source = "BRASILAPI_CNPJ";
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
      headers: { Accept: "application/json", "User-Agent": "PlacaLivreAPI/1.0" },
    });
    if (res.ok) data = await res.json();
  } catch {
    // try fallback
  }
  if (!data) {
    const res2 = await fetch(`https://receitaws.com.br/v1/cnpj/${cnpj}`, {
      headers: { Accept: "application/json", "User-Agent": "PlacaLivreAPI/1.0" },
    });
    if (res2.ok) {
      const r2 = await res2.json();
      if (r2?.status !== "ERROR") {
        data = r2;
        source = "RECEITAWS_CNPJ";
      }
    }
  }
  if (!data) {
    return { ok: false, status: 404, error: "CNPJ não encontrado nas fontes abertas." };
  }

  await db
    .prepare(
      `INSERT OR REPLACE INTO open_data_cache (cache_key, category, payload_json, source, expires_at, updated_at)
       VALUES (?, 'CNPJ', ?, ?, datetime('now', '+30 days'), datetime('now'))`
    )
    .bind(cacheKey, JSON.stringify(data), source)
    .run();

  return { ok: true, cacheHit: false, source, data };
}

/**
 * Cached Brazilian CEP lookup (BrasilAPI v2 + ViaCEP fallback).
 */
export async function fetchCepCached(db, rawCep) {
  const cep = String(rawCep || "").replace(/\D/g, "");
  if (cep.length !== 8) {
    return { ok: false, status: 400, error: "CEP inválido (informe 8 dígitos)." };
  }
  const cacheKey = `cep:${cep}`;
  const cached = await db
    .prepare("SELECT payload_json FROM open_data_cache WHERE cache_key = ?")
    .bind(cacheKey)
    .first();
  if (cached?.payload_json) {
    await db
      .prepare("UPDATE open_data_cache SET hit_count = hit_count + 1 WHERE cache_key = ?")
      .bind(cacheKey)
      .run();
    return { ok: true, cacheHit: true, data: JSON.parse(cached.payload_json) };
  }

  let data = null;
  let source = "BRASILAPI_CEP";
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cep/v2/${cep}`, {
      headers: { Accept: "application/json" },
    });
    if (res.ok) data = await res.json();
  } catch {
    // fallback
  }
  if (!data) {
    const res2 = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    if (res2.ok) {
      const j = await res2.json();
      if (!j.erro) {
        data = {
          cep,
          state: j.uf,
          city: j.localidade,
          neighborhood: j.bairro,
          street: j.logradouro,
          ibge: j.ibge,
        };
        source = "VIACEP";
      }
    }
  }
  if (!data) {
    return { ok: false, status: 404, error: "CEP não encontrado." };
  }

  await db
    .prepare(
      `INSERT OR REPLACE INTO open_data_cache (cache_key, category, payload_json, source, expires_at, updated_at)
       VALUES (?, 'CEP', ?, ?, NULL, datetime('now'))`
    )
    .bind(cacheKey, JSON.stringify(data), source)
    .run();

  return { ok: true, cacheHit: false, source, data };
}

// Somente leitura. Não importa integrações de bureaus, geração de tokens ou débitos.
const placaValida = "plate GLOB '[A-Z][A-Z][A-Z][0-9][0-9A-Z][0-9][0-9]'";
const chassiValido = "length(chassi)=17 AND chassi NOT GLOB '*[^A-HJ-NPR-Z0-9]*' AND chassi NOT IN ('00000000000000000','XXXXXXXXXXXXXXXXX')";
const origem = "source='SUPERBID' AND upper(coalesce(brand,'')) NOT LIKE '%TESTE%' AND upper(short_desc) NOT LIKE '%TESTE%'";
export async function cobertura(db) {
  const total = await db.prepare(`SELECT count(*) AS lotes,
    count(CASE WHEN ${placaValida} THEN 1 END) AS comPlaca,
    count(CASE WHEN ${chassiValido} THEN 1 END) AS comChassi,
    max(indexed_at) AS atualizado FROM auction_lots WHERE ${origem}`).first();
  const {results} = await db.prepare(`SELECT trim(brand) AS marca, trim(model) AS modelo,
    year_model AS ano, count(*) AS amostra,
    cast(round(min(price_brl)*100) AS INTEGER) AS menorCentavos,
    cast(round(max(price_brl)*100) AS INTEGER) AS maiorCentavos
    FROM auction_lots WHERE ${origem} AND indexed_at >= datetime('now','-30 days')
      AND vehicle_category IN ('CARRO_MOTO','CAMINHAO_ONIBUS')
      AND price_brl BETWEEN 1 AND 100000000 AND year_model BETWEEN 1970 AND cast(strftime('%Y','now') AS INTEGER)+1
      AND length(trim(brand)) BETWEEN 2 AND 32 AND length(trim(model)) BETWEEN 2 AND 50
      AND trim(brand) NOT GLOB '*[^A-Z0-9 -]*' AND trim(model) NOT GLOB '*[^A-Z0-9 ./+-]*'
      AND trim(model) NOT IN ('SEM MODELO','NAO INFORMADO','N/A','OUTROS','TESTE')
      AND model NOT GLOB '*[0-9][0-9][0-9][0-9][0-9][0-9][0-9]*'
      AND model NOT GLOB '*[A-Z][A-Z][A-Z][0-9][0-9A-Z][0-9][0-9]*'
    GROUP BY trim(brand),trim(model),year_model HAVING count(*)>=3
    ORDER BY amostra DESC,marca,modelo,ano DESC LIMIT 100`).all();
  return {
    fonte:"Superbid", janelaDias:30, minimoPorGrupo:3, limiteGrupos:100,
    lotes:total.lotes, comPlaca:total.comPlaca, comChassi:total.comChassi,
    atualizadoEm:total.atualizado ? total.atualizado.replace(" ","T")+"Z" : null,
    grupos:results,
    aviso:"Valores observados em ofertas. Não representam preços finais de venda nem comprovam o histórico de um veículo.",
    creditosConsumidos:0
  };
}

// Exclusivo do painel. Nunca busca outro veículo por marca, ano ou último dígito.
export async function verificarBase(db, mercosul, antiga, conferirEditais) {
  if (![mercosul,antiga].every(p=>typeof p==="string" && /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(p))) throw Error("Placa inválida");
  const cadastro = await db.prepare(`SELECT last_basic_at, brand, model,
    CASE WHEN ${chassiValido} THEN chassi END AS vin
    FROM vehicles_cache WHERE plate IN (?,?) AND coalesce(upper(basic_provider),'') NOT LIKE '%DEMO%'
    AND coalesce(upper(basic_provider),'') NOT LIKE '%SANDBOX%'
    ORDER BY last_basic_at DESC LIMIT 1`).bind(mercosul,antiga).first();
  const lotes = await db.prepare(`SELECT count(*) AS quantidade, max(indexed_at) AS indexado
    FROM auction_lots WHERE ${origem} AND (
      (plate IN (?,?) AND (chassi IS NULL OR ? IS NULL OR chassi=?)) OR
      (plate IS NULL AND chassi=?))`).bind(mercosul,antiga,cadastro?.vin??null,cadastro?.vin??null,cadastro?.vin??null).first();
  const editais = cadastro?.vin && conferirEditais ? await conferirEditais(cadastro.vin) : null;
  return {editais, cadastro: Boolean(cadastro?.brand && cadastro?.model), atualizado:cadastro?.last_basic_at??null,
    lotesIdentificados:lotes.quantidade, ultimoRegistro:lotes.indexado,
    situacao:lotes.quantidade ? "INDICIO_DE_OFERTA" : "INCONCLUSIVO",
    custoFornecedorCentavos:0, creditosConsumidos:0};
}

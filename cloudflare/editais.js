// Somente resumos conjuntos. O índice completo nunca sai na resposta.
export function servicoEditais({fontes, paresDistintos}) {
  if (!Number.isSafeInteger(paresDistintos) || paresDistintos < 1 || !fontes.length ||
      fontes.some(f => !f.referencias || Object.keys(f.indice).length !== f.referencias)) {
    throw Error("Índice de editais incompleto");
  }
  for (const {ata,indice,notas} of fontes) {
    if (ata && (!ata.url.startsWith("https://www.gov.br/prf/") ||
        !Object.keys(ata.pagos).length || Object.entries(ata.pagos).some(([k,p]) =>
          !Object.hasOwn(indice,k) || !Number.isSafeInteger(p) || p < 1 || p > ata.paginas))) {
      throw Error("Ata sem referência válida");
    }
    if (Object.keys(notas || {}).some(k => !Object.hasOwn(indice,k))) throw Error("Nota sem referência");
  }
  const cobertura = {
    registrosVendidosEPagos: fontes.reduce((n,f)=>n+Object.keys(f.ata?.pagos || {}).length,0),
    paresDistintos,
    anexos: fontes.map(({nome, url, referencias, ata}) => ({
      nome, url, referencias, ...(ata && {ata: {url:ata.url, vendidosEPagos:Object.keys(ata.pagos).length}})
    })),
    aviso: "Cobertura parcial. Somente a ata indica venda e pagamento do lote. Os documentos não confirmam transferência, quitação ou situação atual."
  };
  function conferir(chave) {
    if (typeof chave !== "string" || !/^[a-f0-9]{64}$/.test(chave)) throw Error("Chave inválida");
    const mencoes = fontes.flatMap(({nome,url,indice,ata,notas}) =>
      Object.hasOwn(indice,chave) ? [{
        nome,url,pagina:indice[chave],
        ...(ata?.pagos[chave] && {venda:{situacao:"VENDIDO_E_PAGO",url:ata.url,pagina:ata.pagos[chave]}}),
        ...(notas?.[chave] && {observacaoNoEdital:notas[chave]})
      }] : []);
    return {
      situacao: mencoes.length ? "MENCIONADO_EM_EDITAL" : "INCONCLUSIVO",
      mencoes, anexosConsultados:fontes.length, creditosConsumidos:0,
      aviso: cobertura.aviso + " A ausência de correspondência não descarta histórico de leilão."
    };
  }
  async function responder(req) {
    const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Allow":"POST"};
    const erro = (status, error) => Response.json({error},{status,headers});
    if (req.method !== "POST") return erro(405, "Use POST.");
    if (new URL(req.url).search) return erro(400, "Não inclua dados na URL.");
    if (req.headers.get("Content-Type")?.split(";")[0].trim() !== "text/plain")
      return erro(415, "Envie apenas o resumo em texto.");
    if (req.headers.has("Content-Length") && req.headers.get("Content-Length") !== "64")
      return erro(400,"Tamanho inválido.");
    const leitor = req.body?.getReader();
    if (!leitor) return erro(400,"Resumo ausente.");
    let chave = "";
    try {
      for (;;) {
        const {done,value} = await leitor.read();
        if (done) break;
        if (chave.length + value.length > 64 || value.some(b => b > 127)) {
          await leitor.cancel();
          return erro(400,"Resumo inválido.");
        }
        chave += String.fromCharCode(...value);
      }
      return Response.json(conferir(chave),{headers});
    } catch {
      return erro(400,"Resumo inválido.");
    }
  }
  return {cobertura, conferir, responder};
}

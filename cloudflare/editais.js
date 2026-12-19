// Somente resumos conjuntos. O índice completo nunca sai na resposta.
export function servicoEditais({fontes, paresDistintos}) {
  if (!Number.isSafeInteger(paresDistintos) || paresDistintos < 1 || !fontes.length ||
      fontes.some(f => !f.referencias || Object.keys(f.indice).length !== f.referencias)) {
    throw Error("Índice de editais incompleto");
  }
  const cobertura = {
    paresDistintos,
    anexos: fontes.map(({nome, url, referencias}) => ({nome, url, referencias})),
    aviso: "Apenas os anexos listados. Uma menção não comprova arremate, sinistro ou restrição atual."
  };
  function conferir(chave) {
    if (typeof chave !== "string" || !/^[a-f0-9]{64}$/.test(chave)) throw Error("Chave inválida");
    const mencoes = fontes.flatMap(({nome,url,indice}) =>
      Object.hasOwn(indice,chave) ? [{nome,url,pagina:indice[chave]}] : []);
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

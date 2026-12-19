import { z } from "zod";
import type { MediumBureauData, ShortBureauData } from "./types";
import { placaEstrita } from "./placadata";

// https://getbyte.co/openapi.json e /apis/consulta-debitos
const inteiro = z.number().int().nonnegative().safe();
const valor = z.number().finite().nonnegative().max(1e9).refine(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-5);
const registro = z.object({ consta:z.boolean(), total:inteiro })
  .refine(r => r.consta === (r.total > 0));
const grupo = z.object({ consta:z.boolean(), total:valor, ocorrencias:z.array(z.unknown()) })
  .refine(r => r.consta === (r.total > 0) && (r.consta || !r.ocorrencias.length));
const debitos = z.object({
  status:z.literal("done"),total:valor,ipva:grupo,multas:grupo,licenciamento:grupo,outros:grupo,
}).refine(d => [d.ipva,d.multas,d.licenciamento,d.outros].reduce((s,g)=>s+Math.round(g.total*100),0) === Math.round(d.total*100));
const espera = z.object({status:z.literal("processing"),job_id:z.string().min(1).max(128),retry_after:inteiro.min(1).max(60).default(20)});
const brl = (n:number) => n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});

function cliente(plate:string, key:string) {
  if (!key || placaEstrita(plate)!==plate) throw Error("Consulta inválida");
  const limite = AbortSignal.timeout(90000);
  return async (rota:string,job_id?:string) => {
    const res = await fetch("https://gateway.getbyte.co/api/v1/vehicles/"+rota,{
      method:"POST",cache:"no-store",redirect:"error",
      headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify(job_id ? {job_id} : {plate}),
      signal:AbortSignal.any([limite,AbortSignal.timeout(15000)]),
    });
    if (res.status !== 200 && !(rota.startsWith("debts") && res.status===202)) throw Error("Fonte indisponível");
    const raw = await res.json();
    if (raw?.error || raw?.erro || raw?.demo || raw?.success===false || !raw?.data || raw.data.error || raw.data.erro)
      throw Error("Resposta inválida");
    const d = raw.data;
    if (rota.startsWith("debts") && d.status==="processing") {
      if (d.placa!==undefined && placaEstrita(d.placa)!==plate) throw Error("Placa divergente");
      return espera.parse(d);
    }
    if (res.status!==200 || placaEstrita(d.placa)!==plate) throw Error("Resposta divergente");
    return d;
  };
}

// As multas do Renainf podem incluir registros já pagos. Nunca somá-las aos débitos.
const multas = z.object({
  consta:z.boolean(), total:inteiro, valor_total:valor,
  multas:z.array(z.object({
    data:z.string().date(), infracao:z.string().trim().min(1).max(300),
    orgao_autuador:z.string().trim().min(1).max(150), valor,
  })).max(500),
}).refine(d => d.consta === (d.total>0) && d.multas.length===d.total &&
  d.multas.reduce((s,m)=>s+Math.round(m.valor*100),0)===Math.round(d.valor_total*100));

async function consultarDebitos(post:ReturnType<typeof cliente>):Promise<ShortBureauData["debts"]> {
  let dados = await post("debts");
  const job = dados.job_id;
  const fim = Date.now()+80000;
  while (dados.status==="processing") {
    const {job_id,retry_after} = espera.parse(dados);
    if (job_id!==job || Date.now()+retry_after*1000>fim) throw Error("Débitos não confirmados");
    await new Promise(resolve=>setTimeout(resolve,retry_after*1000));
    dados = await post("debts/status",job);
  }
  if (job && dados.job_id && dados.job_id!==job) throw Error("Protocolo divergente");
  const d = debitos.parse(dados);
  const renainf=process.env.GETBYTE_FINES_ENABLED==="true" ? multas.parse(await post("fines")) : null;
  return {
    totalDebtsBrl:d.total,ipvaPendingBrl:d.ipva.total,finesBrl:d.multas.total,
    licensingDebtBrl:d.licenciamento.total,otherDebtsBrl:d.outros.total,
    licensingOk:null,finesCount:renainf?.total??null,
    items:renainf?.multas.map(m=>({type:"RENAINF",description:m.infracao+" · "+m.orgao_autuador,
      amountBrl:m.valor,date:m.data}))??[],
    plainNote:`IPVA ${brl(d.ipva.total)} · Multas ${brl(d.multas.total)} · Taxas de licenciamento ${brl(d.licenciamento.total)} · Outros ${brl(d.outros.total)}. A ausência de débito não comprova emissão do CRLV.`,
  };
}

export async function consultarCurta(plate:string,key:string,incluirDebitos:boolean):Promise<ShortBureauData> {
  const post=cliente(plate,key);
  const roubo=registro.parse(await post("theft"));
  const judicial=z.object({bloqueios_ativos:inteiro,total_ocorrencias:inteiro})
    .refine(r=>r.bloqueios_ativos<=r.total_ocorrencias).parse(await post("renajud"));
  const ativos=judicial.bloqueios_ativos;
  const debts=incluirDebitos ? await consultarDebitos(post) : semDebitosConsultados();
  return {
    source:"GETBYTE_REAL", fetchedAt:new Date().toISOString(),validated:true,
    theft:{activeAlert:null,historicalAlert:roubo.consta,plainNote:roubo.consta
      ? "Há registro de roubo ou furto na fonte. Consulte o Sinesp para verificar se o alerta está ativo."
      : "Sem registro na fonte consultada. Confirme a situação atual no Sinesp."},
    renajud:{hasBlock:ativos>0,blocksCount:ativos,plainNote:ativos
      ? "A fonte indicou bloqueio judicial ativo. Confira a ordem no órgão responsável."
      : "Nenhum bloqueio ativo informado pela fonte."},
    adminRestrictions:{hasRestriction:null,items:[],plainNote:"Restrições administrativas não consultadas."},
    debts,
  };
}

export function semDebitosConsultados():ShortBureauData["debts"] {
  return {totalDebtsBrl:null,ipvaPendingBrl:null,finesBrl:null,finesCount:null,licensingOk:null,items:[],
    plainNote:"Débitos não consultados. Confira no Detran ou na Sefaz."};
}

export async function consultarMedia(plate:string,key:string,historico:boolean):Promise<MediumBureauData> {
  const post=cliente(plate,key);
  const g=z.object({consta:z.boolean(),situacao:z.string().nullish(),financeira:z.object({nome:z.string().max(150).nullish()}).nullish()})
    .parse(await post("gravame"));
  const texto=(g.situacao||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toUpperCase();
  const baixa=/^(BAIXADO|BAIXADA|GRAVAME BAIXADO)$/.test(texto);
  const ativo=/^(ATIVO|ATIVA|ALIENACAO FIDUCIARIA|ARRENDAMENTO MERCANTIL|RESERVA DE DOMINIO|PENHOR)$/.test(texto);
  if (!baixa && (g.consta ? !ativo : !/^(|NADA CONSTA\.?|SEM GRAVAME|LIVRE|INATIVO)$/.test(texto)))
    throw Error("Situação financeira inconclusiva");
  const leilao=historico ? registro.parse(await post("auction")) : null;
  const sinistro=historico ? registro.parse(await post("claim")) : null;
  return {
    source:"GETBYTE_REAL", fetchedAt:new Date().toISOString(),validated:true,
    gravame:{status:baixa?"BAIXADO":ativo?"ATIVO":"LIVRE",institution:ativo?g.financeira?.nome||undefined:undefined,
      plainNote:ativo?"A fonte indica gravame ativo.":baixa?"A fonte registra baixa do gravame. Confirme a quitação com a financeira.":"Sem gravame na fonte. Isso não comprova quitação."},
    auction:{hasAuction:leilao?.consta??null,riskScore:null,plainNote:!leilao?"Leilão não consultado.":leilao.consta
      ?"Há registro de leilão na fonte. O registro isolado não comprova arremate.":"Sem registro na fonte consultada."},
    sinistro:{hasSinistro:sinistro?.consta??null,severity:sinistro?.consta?"INDICIO":undefined,plainNote:!sinistro?"Sinistro não consultado.":sinistro.consta
      ?"Indício de sinistro na fonte. Não confirma perda total.":"Sem registro na fonte. Isso não descarta acidentes."},
    owners:{totalOwners:0,hasCompanyOwner:false,statesHistory:[],plainNote:"Proprietários não consultados."},
    kmHistory:[], kmTamperingAlert:false,recallsBureau:[],
  };
}

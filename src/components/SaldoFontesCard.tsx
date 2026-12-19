"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowClockwise, Warning, Wallet } from "@phosphor-icons/react";

import { BasePropriaCard } from "./BasePropriaCard";
import { TesteRestricoes } from "./TesteRestricoes";
import type { resumo } from "@/lib/margens";
interface Fontes {
  credpro:{vendas:import("@/lib/deliveries").Margins["rows"]|null;catalogo:Record<string,number>|null;pendentes:{state:string;n:number;oldest:number}[]|null;ultimos:{tier:string;issue:string|null;search_id:number|null;basic_cost:number|null;provider_cost:number|null;created:number;state:string;done:number}[]|null};
  placadataConfigurada: boolean;
  periodos: ReturnType<typeof resumo>;
  verificadoEm: string;
  apiPlacas: {
    ligada: boolean;
    respondeu: boolean;
    saldoBrl: number | null;
    consultasDisponiveis: number | null;
    custoPorConsultaBrl: number;
    nivel: "ok" | "baixo" | "critico" | "desconhecido";
    recarregarEm: string;
  };
  custoConsultaGratisBrl: number;
  produtos: Array<{
    code: string;
    nome: string;
    precoBrl: number;
    intervalo: string | null;
    vendido: boolean;
    faltando: string[];
    custoFonteBrl: number | null;
    taxaPixBrl: number;
    taxaCartaoBrl: number;
    lucroPixBrl: number | null;
    lucroCartaoBrl: number | null;
  }>;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Saldo ao vivo da API Placas + custo e lucro de cada produto. Atualiza a cada 2 minutos. */
export function SaldoFontesCard() {
  const [placa, setPlaca] = useState("");
  const [tier, setTier] = useState("FREE_XRAY");
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState("");
  const [pix,setPix]=useState(0);
  const [cartao,setCartao]=useState(0);
  const [gratis,setGratis]=useState(0);
  const [d, setD] = useState<Fontes | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch("/api/dashboard/fontes", { cache: "no-store" });
      const json = (await res.json()) as Fontes & { error?: string };
      if (!res.ok) throw new Error(json.error || "Falha ao ler o saldo.");
      setD(json);
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
    const t = setInterval(() => void carregar(), 60000);
    return () => clearInterval(t);
  }, [carregar]);

  const bin=d?.produtos.find(p=>p.code==="BIN_1");
  const receita=(pix+cartao)*(bin?.precoBrl??0);
  const a = d?.apiPlacas;
  const cor =
    a?.nivel === "critico" || a?.nivel === "desconhecido"
      ? "border-[#FCA5A5] bg-[#FEF2F2]"
      : a?.nivel === "baixo"
        ? "border-[#FDE68A] bg-[#FFFBEB]"
        : "border-[#A7F3D0] bg-[#ECFDF5]";

  return (
    <div className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-[#0D1117]">
          <Wallet size={20} weight="bold" className="text-[#059669]" /> Saldo da API Placas e custo de cada venda
        </h2>
        <button
          type="button"
          onClick={() => void carregar()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1117] px-3 py-1.5 text-xs font-bold hover:bg-[#0D1117] hover:text-white"
        >
          <ArrowClockwise size={14} className={carregando ? "animate-spin" : ""} /> Atualizar
        </button>
      </div>

      {d && <>
        <section className="space-y-3 rounded-xl border p-4">
          <h3 className="font-bold">CredPro · preços por pesquisa em produção</h3>
          {d.credpro?.catalogo?<div className="flex flex-wrap gap-4">{Object.entries(d.credpro.catalogo).map(([k,v])=><span key={k}>{({gravame:"Gravame",renajud:"Renajud e multas",sinistro:"Sinistro",roubo_furto:"Roubo e furto",leilao:"Leilão",bin_estadual:"IPVA e licenciamento"} as Record<string,string>)[k]} <b>{brl(v/100)}</b></span>)}</div>:<p>Catálogo indisponível. Consulte a conta do fornecedor.</p>}
          <p className="text-xs">O cadastro completo da API Placas custa R$ 0,20 por chamada. Renajud já inclui o histórico Renainf. Saldo da CredPro disponível no site do fornecedor.</p>
          <a href="https://cred-pro.com/parceiro-api-painel" target="_blank" rel="noreferrer" className="font-bold underline">Abrir CredPro para recarregar</a>
          {!d.credpro?.pendentes?<p>Fila não verificada</p>:!d.credpro.pendentes.length?<p>Sem pedidos pendentes</p>:d.credpro.pendentes.map(x=><p className="rounded-lg bg-amber-50 p-3 text-amber-900" key={x.state}>{x.n} · {({saldo_placas:"Recarregar API Placas",saldo_credpro:"Recarregar CredPro",revisao:"Confira o extrato antes de intervir",email_pendente:"E-mail aguardando envio"} as Record<string,string>)[x.state]||"Em processamento"} · desde {new Date(x.oldest).toLocaleString("pt-BR")}</p>)}
          <details open><summary className="cursor-pointer font-semibold">Pedidos pagos por produto · desde a ativação da fila</summary>
            {!d.credpro?.vendas?<p>Dados temporariamente indisponíveis.</p>:!d.credpro.vendas.length?<p>Ainda não há vendas registradas.</p>:d.credpro.vendas.map(v=><div key={v.product} className="mt-2 border-t pt-2">
              <strong>{d.produtos.find(p=>p.code===v.product)?.nome||v.product} · {v.sales} venda(s)</strong>
              <p>Recebido {brl(v.received/100)} · Fontes registradas {brl(v.registered/100)} · Comissão {brl(v.commission/100)} · Taxas confirmadas {v.fee==null?"—":brl(v.fee/100)}</p>
              {v.pending?<p>{v.pending} venda(s) a conciliar. Há tarifas pendentes ou {v.unused} consulta(s) ainda sem entrega.</p>:<b>Margem de contribuição {brl((v.received-v.registered-v.commission-(v.fee??0))/100)}</b>}
            </div>)}
          </details>
          <details><summary className="cursor-pointer font-semibold">Últimas consultas · valores registrados por fonte</summary>
            {d.credpro?.ultimos?.map((x,i)=><p key={i}>{new Date(x.created).toLocaleString("pt-BR")} · {x.tier} · {x.state} {x.search_id?" · Protocolo "+x.search_id:""} {x.issue?" · Conferir "+x.issue:""} · Cadastro {x.basic_cost==null?"—":brl(x.basic_cost/100)} · CredPro {x.provider_cost==null?"—":brl(x.provider_cost/100)}</p>)}
          </details>
        </section>
        <BasePropriaCard />
        <TesteRestricoes configurada={d.placadataConfigurada} />
        <form className="flex flex-wrap items-end gap-3" onSubmit={async e=>{
          e.preventDefault(); if(busy)return;
          setBusy(true); setAviso("");
          try{
            const code=({BIN_ONLY:"BIN_1",GRAVAME_ONLY:"GRAVAME_1",ESSENTIAL:"ESSENTIAL_1",AUCTION_ONLY:"AUCTION_1",COMPLETE:"COMPLETE_1"} as Record<string,string>)[tier];
            const valor=d.produtos.find(x=>x.code===(code||"FREE"))?.custoFonteBrl;
            if(valor==null)throw Error("Atualize os preços antes de consultar.");
            if(!window.confirm("Consulta real de "+placa+" com custo previsto de "+brl(valor)+". Confirmar?"))return;
            const res=await fetch("/api/vehicle/consult",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({plate:placa,tier,requestId:crypto.randomUUID(),confirmCost:Math.round(valor*100)})});
            const json=await res.json();
            if(res.status===202&&json.job){window.location.assign("/consultar?checkout=success&orderId="+encodeURIComponent(json.job));return}
            if(!res.ok || !json.id) throw new Error(json.error || "Consulta indisponível");
            window.location.assign("/relatorio/"+encodeURIComponent(json.id));
          }catch(err){setAviso((err as Error).message)}finally{setBusy(false)}
        }}>
          <label>Placa<input className="block rounded border p-2 uppercase" required placeholder="ABC1D23" value={placa} onChange={e=>setPlaca(e.target.value.toUpperCase())}/></label>
          <label>Consulta do administrador<select className="block rounded border p-2" value={tier} onChange={e=>setTier(e.target.value)}>
            <option value="FREE_XRAY">Consulta por placa</option>
            {Object.entries({BIN_1:"BIN_ONLY",ESSENTIAL_1:"ESSENTIAL",COMPLETE_1:"COMPLETE",GRAVAME_1:"GRAVAME_ONLY",AUCTION_1:"AUCTION_ONLY"}).map(([code,t])=>{
              const p=d.produtos.find(x=>x.code===code);
              return <option key={code} disabled={!p?.vendido} value={t}>{p?.nome || code}{!p?.vendido && " · indisponível"}</option>
            })}
          </select></label>
          <button disabled={busy} className="rounded bg-emerald-700 px-4 py-2 text-white">{busy?"Consultando…":"Conferir custo e consultar"}</button>
          <p className="w-full text-xs">Sem débito de créditos pessoais. A fonte pode consumir saldo da empresa.</p>
          {aviso && <p role="alert">{aviso}</p>}
        </form>
        <div className="grid gap-3 md:grid-cols-2">{d.periodos.map((p,i)=><section className="rounded-xl border p-4" key={p.periodo}>
          <h3 className="font-bold">{i?"Ano":"Mês"} até hoje · {p.periodo}</h3>
          <p>{p.vendas} vendas · Receita {brl(p.receita)}</p>
          <p>{p.consultas} consultas · {p.gratis} grátis · {p.internas} internas</p>
          <p>Fontes {brl(p.custo)} · Taxas e comissões {brl(p.taxas)}</p>
          <strong>Margem de contribuição {brl(p.margem)}</strong>
        </section>)}</div>
        <p className="text-xs">Pedidos pagos pela data do pedido e custos registrados nos laudos, sem demonstrações. Não inclui impostos, infraestrutura, análise de textos e fotos ou chamadas sem laudo. Confira o extrato da fonte para conciliar.</p>
      </>}
      {erro && <p className="text-sm text-[#991B1B]">{erro}</p>}

      {a && (
        <div className={`rounded-xl border p-5 ${cor}`}>
          {!a.ligada ? (
            <p className="text-sm font-semibold text-[#92400E]">A chave da API Placas não está configurada no servidor.</p>
          ) : !a.respondeu ? (
            <p className="text-sm font-semibold text-[#991B1B]">
              A API Placas não respondeu com esta chave. Confira a chave no painel do NexaCloud.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <div className="text-xs font-semibold text-[#374151]">Saldo agora</div>
                <div className="font-display text-3xl font-extrabold text-[#0D1117]">{brl(a.saldoBrl ?? 0)}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#374151]">Consultas que ainda cabem</div>
                <div className="font-display text-3xl font-extrabold text-[#0D1117]">
                  {(a.consultasDisponiveis ?? 0).toLocaleString("pt-BR")}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#374151]">Básica estimada</div>
                <div className="font-display text-3xl font-extrabold text-[#0D1117]">{brl(a.custoPorConsultaBrl)}</div>
              </div>
              <div className="flex flex-col justify-center gap-2">
                {a.nivel !== "ok" && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#991B1B]">
                    <Warning size={14} weight="fill" /> {a.nivel === "critico" ? "Saldo crítico" : "Saldo baixo"} — recarregue
                  </span>
                )}
                <a
                  href={a.recarregarEm}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-[#059669] px-3 py-2 text-center text-xs font-bold text-white hover:bg-[#047857]"
                >
                  Adicionar saldo
                </a>
              </div>
            </div>
          )}
          <p className="mt-3 text-[11px] text-[#4B5563]">
            {a.respondeu && <>Tabela pública por chamada sem cache: básica {brl(a.custoPorConsultaBrl)}, completa R$ 0,20. O saldo em consultas considera somente básicas. Confira a fatura para validar os custos históricos. </>} Alerta: amarelo abaixo de R$ 20, vermelho abaixo de R$ 10. Verificado em{" "}
            {new Date(d!.verificadoEm).toLocaleString("pt-BR")}.
          </p>
        </div>
      )}

      {d && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
              <tr>
                <th className="py-2 pr-3">Produto</th>
                <th className="py-2 pr-3">Cliente paga</th>
                <th className="py-2 pr-3">Custo da fonte</th>
                <th className="py-2 pr-3">Taxa Pix / Cartão</th>
                <th className="py-2 pr-3">Sobra estimada antes de impostos (Pix / Cartão)</th>
                <th className="py-2">Situação</th>
              </tr>
            </thead>
            <tbody>
              {d.produtos.map((p) => (
                <tr key={p.code} className="border-b border-[#F3F4F6]">
                  <td className="py-2 pr-3 font-semibold text-[#0D1117]">{p.nome} · {p.precoBrl ? "Paga" : "Grátis"}</td>
                  <td className="py-2 pr-3 font-mono">
                    {brl(p.precoBrl)}
                    {p.intervalo === "month" ? "/mês" : p.intervalo === "year" ? "/ano" : ""}
                  </td>
                  <td className="py-2 pr-3 font-mono">{p.custoFonteBrl === null ? "—" : brl(p.custoFonteBrl)}</td>
                  <td className="py-2 pr-3 font-mono">
                    {brl(p.taxaPixBrl)} / {brl(p.taxaCartaoBrl)}
                  </td>
                  <td className={(p.lucroCartaoBrl??0)<0?"py-2 font-mono font-bold text-red-700":"py-2 font-mono font-bold text-emerald-700"}>
                    {p.lucroPixBrl === null ? "—" : `${brl(p.lucroPixBrl)} / ${brl(p.lucroCartaoBrl ?? 0)}`}
                  </td>
                  <td className="py-2">
                    {p.vendido ? (
                      <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-bold text-[#047857]">{p.precoBrl ? "À venda" : "Grátis"}</span>
                    ) : (
                      <span className="rounded bg-[#F3F4F6] px-2 py-0.5 font-semibold text-[#6B7280]" title={p.faltando.join(", ")}>
                        Indisponível
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              <tr><td>FIPE por modelo e ano · Grátis</td><td>R$ 0,00</td><td>R$ 0,00</td><td>—</td><td>R$ 0,00</td><td>Grátis</td></tr>
              {["Comparador","Decodificação de chassi","Tradutor de laudo","Copiloto de vistoria","Leitura de anúncio e foto"].map(n=><tr key={n}><td>{n} · Grátis</td><td>R$ 0,00</td><td>Não medido</td><td>—</td><td>—</td><td>Grátis</td></tr>)}
            </tbody>
          </table>
          <p className="mt-3 text-xs">Previsão por venda com todos os créditos utilizados, sem cache, cupons ou comissão. Margem antes de impostos e despesas operacionais. Taxas estimadas de Pix e cartão nacional. Traço indica preço não confirmado.</p>
          {bin?.vendido && bin.lucroPixBrl!==null && bin.lucroCartaoBrl!==null && <section className="mt-4 space-y-2 rounded-lg bg-slate-50 p-4">
            <h3 className="font-bold">Projeção por volume mensal de consultas BIN</h3>
            <div className="flex flex-wrap gap-3">{[["Vendas Pix",pix,setPix],["Vendas cartão",cartao,setCartao],["Placas grátis e internas",gratis,setGratis]].map(([label,num,set])=><label key={String(label)}>{String(label)}<input type="number" min="0" value={Number(num)} className="block w-32 rounded border p-2" onChange={e=>(set as typeof setPix)(Math.max(0,Math.floor(Number(e.target.value))))}/></label>)}</div>
            {[1,12].map(m=><p key={m}>{m===1?"Mês":"Ano (12 meses iguais)"} · Receita {brl(m*receita)} · Margem {brl(m*(pix*bin.lucroPixBrl!+cartao*bin.lucroCartaoBrl!-gratis*d.custoConsultaGratisBrl))}</p>)}
          </section>}
        </div>
      )}
    </div>
  );
}

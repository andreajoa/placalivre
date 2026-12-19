"use client";

import {useEffect,useState} from "react";
interface Grupo {marca:string;modelo:string;ano:number;menorCentavos:number;maiorCentavos:number;amostra:number}
interface Dados {editais?:import("@/lib/editais").CoberturaPRF;lotes:number;comPlaca:number;comChassi:number;atualizadoEm:string|null;grupos:Grupo[]}
const brl=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const limpar=(s:string)=>s.toUpperCase().replace(/[^A-Z0-9]/g,"");
export function Mercado(){
  const [dados,setDados]=useState<Dados|null>(null);
  const [erro,setErro]=useState(false);
  const [texto,setTexto]=useState("");
  useEffect(()=>{
    const ctrl=new AbortController();
    Promise.all(["/api/v1/cobertura","/api/v2/editais"].map(async url=>{
      const r=await fetch(url,{signal:ctrl.signal,cache:"no-store"});
      if(!r.ok)throw Error();
      return r.json();
    })).then(([data,editais])=>{
      if(!Array.isArray(editais.anexos))throw Error();
      data.editais=editais;
      if(!Array.isArray(data.grupos))throw Error();
      setDados(data);
    }).catch(()=>{if(!ctrl.signal.aborted)setErro(true);});
    return ()=>ctrl.abort();
  },[]);
  if(erro)return <p role="alert" className="rounded-lg bg-amber-50 p-4">Não foi possível ler a base agora. <button onClick={()=>location.reload()} className="font-bold underline">Tentar de novo</button></p>;
  if(!dados)return <p role="status">Consultando o índice de leilões…</p>;
  const termos=texto.split(/\s+/).map(limpar).filter(Boolean);
  const lista=dados.grupos.filter(g=>termos.every(t=>limpar(g.marca+g.modelo+g.ano).includes(t)));
  return <div className="space-y-5">
    <section className="rounded-2xl bg-[#0D1117] p-5 text-white sm:p-7">
      <h2 className="mb-4 text-sm font-bold text-emerald-300">Ofertas da Superbid</h2>
      <div className="grid grid-cols-3 gap-3">
        {[[dados.lotes,"Lotes no índice"],[dados.comPlaca,"Com placa completa"],[dados.comChassi,"Com chassi completo"]].map(([n,label])=>
          <div key={label}><p className="text-2xl font-bold sm:text-3xl">{n}</p><p className="text-xs text-slate-200 sm:text-sm">{label}</p></div>)}
      </div>
      <p className="mt-4 border-t border-slate-700 pt-3 text-sm">{!dados.comPlaca&&!dados.comChassi?"Essas ofertas não identificam veículos individuais. ":"A cobertura por identificador é parcial. "}
        {dados.atualizadoEm&&"Última indexação em "+new Date(dados.atualizadoEm).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})+" (Brasília)."}
      </p>
    </section>
    {dados.editais && <details className="rounded-xl border bg-white p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Fontes da PRF · {dados.editais.paresDistintos.toLocaleString("pt-BR")} combinações distintas de placa e chassi</summary>
      <p className="mt-2">{dados.editais.registrosVendidosEPagos != null && <strong>{dados.editais.registrosVendidosEPagos.toLocaleString("pt-BR")} registros de venda e pagamento em ata. </strong>}Um veículo pode aparecer em mais de um anexo. Os editais não entram nas faixas de preço.</p>
      {dados.editais.anexos.map(a=><div key={a.url}><a className="mt-2 block text-emerald-800 underline" href={a.url} target="_blank" rel="noreferrer">{a.nome} · {a.referencias} referências (PDF) ↗</a>
        {a.ata && <a className="block text-emerald-800 underline" href={a.ata.url} target="_blank" rel="noreferrer">Ata · {a.ata.vendidosEPagos} lotes vendidos e pagos identificados ↗</a>}
      </div>)}
    </details>}
    <div className="flex flex-wrap items-end justify-between gap-3">
      <label className="grid w-full max-w-md gap-1 text-sm font-semibold">Filtrar por marca, modelo ou ano
        <input type="search" className="rounded-lg border border-slate-300 bg-white p-3 font-normal" placeholder="Ex. Onix 2025" maxLength={70} value={texto} onChange={e=>setTexto(e.target.value)}/>
      </label>
      <p role="status" className="text-sm text-slate-600">{lista.length} {lista.length===1?"grupo encontrado":"grupos encontrados"}</p>
    </div>
    <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {lista.map(g=><li key={JSON.stringify([g.marca,g.modelo,g.ano])} className="flex flex-wrap items-center justify-between gap-2 p-4">
        <div className="min-w-0 break-words"><h3 className="font-bold">{g.marca} {g.modelo}</h3><p className="text-sm text-slate-600">{g.ano} · {g.amostra} lotes</p></div>
        <p className="font-bold text-emerald-800">{brl.format(g.menorCentavos/100)}{g.maiorCentavos!==g.menorCentavos&&" a "+brl.format(g.maiorCentavos/100)}</p>
      </li>)}
    </ul>
    {!lista.length&&<p>Nenhum grupo com amostra suficiente. {texto&&<button className="font-bold underline" onClick={()=>setTexto("")}>Limpar filtro</button>}</p>}
  </div>;
}

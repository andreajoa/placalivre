"use client";

import { useState } from "react";
import { chaveEdital, type ResultadoPRF } from "@/lib/editais";

export function ResultadoEditais({dados}:{dados:ResultadoPRF}){
  return <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-900">
    <p className="font-bold">{dados.mencoes.length ? "Placa e chassi encontrados em edital da PRF" : "Resultado inconclusivo"}</p>
    {!dados.mencoes.length && <p>Nenhuma correspondência nos {dados.anexosConsultados} anexos consultados. O veículo pode ter aparecido em outros leilões ou em linhas sem identificação completa.</p>}
    {dados.anexosConsultados<13 && <p>Consulta feita em uma versão anterior da base. <a className="underline" href="/leiloes#editais">Conferir nas fontes mais recentes</a></p>}
    {dados.mencoes.map(m=><div key={m.url} className="space-y-1 border-t border-slate-200 pt-2">
      <a className="block font-semibold text-emerald-800 underline" href={m.url+"#page="+m.pagina} target="_blank" rel="noreferrer">{m.nome} · PDF, página {m.pagina} ↗</a>
      {m.observacaoNoEdital && <p>Observação à época do edital · {m.observacaoNoEdital}. Confira a situação atual no Detran.</p>}
      {m.venda?.situacao==="VENDIDO_E_PAGO"
        ? <a className="block font-bold text-amber-900 underline" href={m.venda.url+"#page="+m.venda.pagina} target="_blank" rel="noreferrer">Lote vendido e pago segundo a ata · página {m.venda.pagina} ↗</a>
        : <p>Arremate não confirmado nesta consulta.</p>}
    </div>)}
    <p>Uma menção em edital não comprova venda. A ata não confirma transferência, perda total ou restrição atual.</p>
  </div>;
}

export function EditaisPRF({placa="",vin=""}:{placa?:string;vin?:string}){
  const [resultado,definir]=useState<ResultadoPRF|null>(null);
  const [erro,avisar]=useState("");
  const [buscando,buscar]=useState(false);
  return <section id="editais" className="scroll-mt-24 space-y-3 rounded-2xl border border-emerald-200 bg-white p-5 text-sm leading-relaxed sm:p-6">
    <h2 className="text-xl font-bold">O veículo aparece em edital da PRF?</h2>
    <p>Consulte gratuitamente os editais de 2025 e 2026 da Bahia, do Espírito Santo, de Goiás, de Mato Grosso, de Mato Grosso do Sul, de Minas Gerais, do Paraná, de Pernambuco e de Santa Catarina. Duas atas de Santa Catarina também informam quais lotes foram vendidos e pagos. A cobertura é parcial. Use a placa e o chassi do mesmo veículo, como constam no documento.</p>
    <form method="post" autoComplete="off" className="flex flex-wrap items-end gap-3" onChange={()=>{definir(null);avisar("");}} onSubmit={async e=>{
      e.preventDefault();
      if(buscando)return;
      const campos=e.currentTarget.elements;
      const valor=(id:string)=>(campos.namedItem(id) as HTMLInputElement).value;
      buscar(true); definir(null); avisar("");
      try{
        const chave=await chaveEdital(valor("placa-edital"),valor("chassi-edital"));
        const r=await fetch("/api/v2/editais",{method:"POST",body:chave,cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000)});
        if(!r.ok)throw Error();
        const d:ResultadoPRF=await r.json();
        if(!Array.isArray(d.mencoes)||!Number.isInteger(d.anexosConsultados)||d.anexosConsultados<1||
          d.situacao!==(d.mencoes.length?"MENCIONADO_EM_EDITAL":"INCONCLUSIVO"))throw Error();
        definir(d);
      }catch(e){
        avisar(e instanceof Error && /^(Confira os sete|Informe o chassi)/.test(e.message)?e.message:"Não foi possível consultar os editais. Tente novamente.");
      }finally{buscar(false);}
    }}>
      <label className="grid w-full gap-1 font-semibold sm:w-36">Placa
        <input id="placa-edital" required defaultValue={placa} disabled={buscando} placeholder="ABC1D23" autoCapitalize="characters" spellCheck={false} className="min-w-0 rounded-lg border border-slate-300 bg-white p-3 font-mono uppercase"/>
      </label>
      <label className="grid w-full gap-1 font-semibold sm:w-64">Chassi completo
        <input id="chassi-edital" required defaultValue={vin} disabled={buscando} placeholder="17 caracteres" autoCapitalize="characters" spellCheck={false} className="min-w-0 rounded-lg border border-slate-300 bg-white p-3 font-mono uppercase"/>
      </label>
      <button disabled={buscando} className="rounded-lg bg-emerald-800 px-5 py-3 font-bold text-white hover:bg-emerald-900 disabled:opacity-60">{buscando?"Consultando…":"Conferir editais"}</button>
    </form>
    <p className="text-xs text-slate-600">O navegador combina os dois campos e envia à API apenas um código de verificação. Não há consumo de créditos.</p>
    {erro&&<p role="alert" className="font-semibold text-red-800">{erro}</p>}
    <div aria-live="polite">{resultado&&<ResultadoEditais dados={resultado}/>}</div>
  </section>;
}

"use client";

import { ResultadoEditais } from "./EditaisPRF";
import Link from "next/link";
import { useState } from "react";
import type { BasePropria } from "@/lib/commerce";

export function BasePropriaCard(){
  const [resultado, definir]=useState<BasePropria|null>(null);
  const [erro, avisar]=useState("");
  const [buscando, buscar]=useState(false);
  return <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
    <h3 className="font-bold text-emerald-950">Pesquisar apenas na base própria</h3>
    <p>Verifique se já existe cadastro e se há oferta de leilão com a placa completa ou o chassi correspondente. Não consome saldo dos fornecedores nem créditos de clientes.</p>
    <form className="flex flex-wrap gap-2" onSubmit={async e=>{
      e.preventDefault();
      if(buscando)return;
      const placa=new FormData(e.currentTarget).get("placa");
      buscar(true); definir(null); avisar("");
      try {
        const r=await fetch("/api/dashboard/base-propria",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({placa})});
        const dados=await r.json();
        if(!r.ok||!dados.situacao)avisar(dados.error||"Base indisponível.");
        else definir(dados);
      } catch { avisar("Falha de conexão. Tente novamente."); }
      finally {buscar(false);}
    }}>
      <input className="w-40 rounded-lg border bg-white p-2 uppercase" name="placa" required placeholder="ABC1D23" aria-label="Placa para a base própria" autoComplete="off"
        pattern="[A-Za-z]{3}-?[0-9][A-Za-z0-9][0-9]{2}" maxLength={8} disabled={buscando} onChange={()=>{definir(null);avisar("");}} />
      <button disabled={buscando} className="rounded-lg bg-emerald-800 px-4 py-2 font-bold text-white">{buscando?"Buscando…":"Consultar sem custo de fonte"}</button>
    </form>
    {erro&&<p role="alert">{erro}</p>}
    {resultado&&<div role="status" className="space-y-1 rounded-lg bg-white p-3">
      <p className="font-bold">{resultado.cadastro?"Cadastro encontrado":"Cadastro ausente na base própria"}</p>
      {resultado.atualizado&&<p>Data do cadastro na base · {resultado.atualizado}</p>}
      <p>{resultado.situacao==="INDICIO_DE_OFERTA"?
        "Ofertas com identificador correspondente · "+resultado.lotesIdentificados+". Verifique a origem. Uma oferta não comprova arremate.":
        "Nenhuma oferta da Superbid com identificador correspondente foi encontrada nesta base."}</p>
      {resultado.editais?<ResultadoEditais dados={resultado.editais}/>:<p>Editais da PRF não consultados. <Link href="/leiloes#editais" className="underline">Informe a placa e o chassi para conferir</Link>.</p>}
      <p>A consulta não verifica gravames nem restrições oficiais.</p>
    </div>}
    <Link className="inline-block font-bold text-emerald-900 underline" href="/leiloes">Ver cobertura e valores de ofertas</Link>
  </section>;
}

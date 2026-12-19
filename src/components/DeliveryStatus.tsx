"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
const labels:Record<string,string>={BIN_ONLY:"Dados cadastrais",GRAVAME_ONLY:"Gravame",ESSENTIAL:"Checagem jurídica",COMPLETE:"Dossiê completo",AUCTION_ONLY:"Leilão e sinistro"};
type Data={jobs:{id:string;report:string|null;plate:string;created:number;tier:string}[];tickets:{tier:string;n:number}[]};
export function DeliveryStatus({id}:{id?:string}){
 const [data,set]=useState<Data>();
 const [error,fail]=useState("");
 useEffect(()=>{
  let active=true;
  async function load(){
   try{
    const r=await fetch("/api/vehicle/entregas",{cache:"no-store"});
    if(!r.ok)throw Error();
    const d=await r.json();
    if(active){set(d);fail("")}
   }catch{if(active)fail("Entre em Minha conta para acompanhar o pedido.")}
  }
  void load();const timer=setInterval(load,15000);
  return ()=>{active=false;clearInterval(timer)};
 },[id]);
 const jobs=data?.jobs.filter(j=>id?j.id===id:!j.report)??[];
 if(!id&&!jobs.length&&!data?.tickets.length)return null;
 return <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950" aria-live="polite">
  {error||null}
  {id&&!jobs.length&&!error&&<p>Estamos verificando a confirmação do pagamento. Esta página se atualiza automaticamente. Não pague novamente.</p>}
  {jobs.map(j=><div key={j.id} className="mb-2">
    <strong>{labels[j.tier]} · {j.plate}</strong>
    {j.report?<p>Pronto! <Link className="font-bold underline" href={"/relatorio/"+encodeURIComponent(j.report)}>Abrir relatório</Link></p>:
      <><p>Recebemos seu pedido. Você pode fechar esta página. Vamos avisar por e-mail quando a consulta estiver pronta.</p>
      <p>{Date.now()-j.created<600000?"Se a consulta demorar, enviaremos uma atualização por e-mail em até 10 minutos.":"Sua consulta continua em acompanhamento. Não é preciso pagar novamente."}</p></>}
  </div>)}
  {!id&&data?.tickets.map(t=><p key={t.tier}><Link className="underline" href={"/consultar?servico="+t.tier}>{labels[t.tier]} · {t.n} crédito(s) disponível(is)</Link></p>)}
  <Link href="/minha-conta" className="font-bold underline">Minha conta</Link> · <a href="mailto:contato@placalivre.click">Falar com o suporte</a>
 </section>
}

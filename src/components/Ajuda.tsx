"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChatCircleDots, X } from "@phosphor-icons/react";

type Line={text:string;user?:boolean;links?:{url:string;title:string}[]};
const email="contato@placalivre.click";
const starters=["Como consultar uma placa grátis?", "Onde vejo a FIPE do meu carro?", "Quanto custa o BIN?", "O PlacaLivre é confiável?", "Como entrar em contato?"];

export function Ajuda(){
  const path=usePathname();
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [lines,setLines]=useState<Line[]>([]);
  const [value,setValue]=useState("");
  const thread=useRef<HTMLDivElement>(null);
  const toggle=useRef<HTMLButtonElement>(null);
  const input=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    if(open && thread.current)thread.current.scrollTop=thread.current.scrollHeight;
    if(open && !busy) input.current?.focus({preventScroll:true});
  },[lines,open,busy]);
  function close(){setOpen(false);toggle.current?.focus()}
  async function ask(question:string){
    if(!question.trim()||busy)return;
    const previous=[...lines].reverse().find(l=>l.user)?.text;
    setValue("");setBusy(true);
    setLines(l=>[...l.slice(-18),{text:question,user:true}]);
    try{
      const res=await fetch("/api/ajuda",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question,previous}),signal:AbortSignal.timeout(24000)});
      const d=await res.json();
      setLines(l=>[...l,{text:d.answer || d.error || "Não consegui responder agora.",links:d.links}]);
    }catch{setLines(l=>[...l,{text:"Não consegui conectar. Tente novamente ou escreva para "+email+"."}])}
    finally{setBusy(false)}
  }
  if(/^\/(admin|dashboard|api)(\/|$)/.test(path))return null;
  return <aside aria-label="Ajuda PlacaLivre" className={`fixed right-4 z-40 no-print ${path.startsWith("/relatorio/")?"bottom-20":"bottom-5"}`} onKeyDown={e=>{if(e.key==="Escape")close()}}>
    <button ref={toggle} type="button" aria-label="Ajuda do PlacaLivre" aria-expanded={open} onClick={()=>setOpen(!open)} className="flex items-center gap-2 rounded-full bg-[#047857] px-4 py-3 text-sm font-bold text-white shadow-lg hover:bg-[#065f46]">
      <ChatCircleDots size={23} weight="fill"/><span className="hidden sm:inline">Ajuda</span>
    </button>
    {open && <section role="dialog" aria-label="Assistente do PlacaLivre" className="absolute bottom-16 right-0 flex h-[min(530px,calc(100dvh-120px))] w-[min(374px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-sm text-slate-900 shadow-2xl">
      <div className="flex items-center justify-between bg-[#0D1117] px-4 py-3 text-white">
        <div><strong>Ajuda PlacaLivre</strong><p className="text-xs text-emerald-300">Dúvidas sobre consultas e preços</p></div>
        <button type="button" onClick={close} aria-label="Fechar ajuda" className="p-2"><X size={18}/></button>
      </div>
      <div ref={thread} role="log" aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
        <p>O que você quer fazer no PlacaLivre?</p>
        {!lines.length && starters.map(q=><button className="block rounded-xl border border-emerald-200 bg-white px-3 py-2 text-left text-emerald-800 hover:bg-emerald-50" type="button" key={q} onClick={()=>ask(q)}>{q}</button>)}
        {lines.map((l,i)=><div key={i} className={`w-fit max-w-[94%] whitespace-pre-line break-words rounded-2xl px-3 py-2 leading-relaxed ${l.user?"ml-auto bg-emerald-700 text-white":"border border-slate-200 bg-white"}`}>
          {l.text}
          {l.links?.map(x=><Link key={x.url} href={x.url} onClick={close} className="mt-2 block font-semibold text-emerald-800 underline">{x.title}</Link>)}
        </div>)}
        {busy&&<p className="text-xs text-emerald-800">Buscando nas páginas do PlacaLivre…</p>}
      </div>
      <div className="space-y-2 border-t p-3">
        <p className="text-xs text-slate-600">Não envie dados pessoais, senhas ou placas.</p>
        <form onSubmit={e=>{e.preventDefault();void ask(value.trim())}} className="flex gap-2">
          <input ref={input} aria-label="Sua pergunta" maxLength={400} value={value} onChange={e=>setValue(e.target.value)} placeholder="Digite sua pergunta" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-base"/>
          <button type="submit" aria-label="Enviar" disabled={!value.trim()||busy} className="rounded-lg bg-emerald-700 p-3 text-white disabled:bg-slate-400"><ArrowUp size={18} weight="bold"/></button>
        </form>
        <p className="text-center text-xs text-slate-600">Atendimento por e-mail · <a href={"mailto:"+email+"?subject=Ajuda%20com%20o%20PlacaLivre"} className="font-semibold text-emerald-800">{email}</a></p>
      </div>
    </section>}
  </aside>
}

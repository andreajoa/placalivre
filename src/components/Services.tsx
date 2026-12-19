"use client";
import {useCallback,useEffect,useState} from "react";
import Link from "next/link";
import {servicos,type Produto} from "@/data/servicos";
type Status={sales:Produto[];owner?:boolean;logged?:boolean;credits?:Array<{product:Produto;units:number;expires?:number}>;ready?:Record<Produto,boolean>;rows?:Array<{product:Produto;sales:number;cents:number;used:number}>};
const money=(n:number)=>(n/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const button="mt-4 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60";
export function Services({admin=false}:{admin?:boolean}){
 const [s,set]=useState<Status>();
 const [busy,wait]=useState(false);
 const [error,fail]=useState("");
 const [text,edit]=useState("");
 const [key,reveal]=useState("");
 const [answer,show]=useState("");
 const endpoint=admin?"/api/dashboard/servicos":"/api/servicos";
 const load=useCallback(async()=>{
  try{
   const r=await fetch(endpoint,{cache:"no-store"});
   if(!r.ok)throw Error();
   set(await r.json());
  }catch{fail("Não foi possível atualizar os serviços. Recarregue a página.");}
 },[endpoint]);
 useEffect(()=>{void load()},[load]);
 async function run(body:Record<string,unknown>){
  wait(true);fail("");
  if(body.action==="analise")show("");
  try{
   const r=await fetch(endpoint,{method:"POST",body:JSON.stringify(body),headers:{"content-type":"application/json"}});
   const data=await r.json();
   if(!r.ok){fail(data.error||"Não foi possível concluir a operação.");return}
   if(data.url){window.location.assign(data.url);return}
   if(data.key)reveal(data.key);
   if(data.result)show(data.result);
   await load();
  }catch{fail("Conexão interrompida. Verifique o saldo antes de repetir.");}
  finally{wait(false)}
 }
 return <section className="space-y-5 text-slate-900">
 <h2 className="text-2xl font-bold">{admin?"Produtos e autorização de vendas":"Serviços e créditos"}</h2>
 {admin?<p className="text-sm">Ative cada preço somente após conferir o contrato e as fontes. Vendas e uso são acumulados. A receita é bruta, antes de taxas e estornos.</p>:<p>Após o pagamento, aguarde a confirmação da Stripe e <button onClick={load} className="font-bold text-emerald-800 underline">atualize o saldo</button>.</p>}
 {!s&&!error&&<p>Carregando disponibilidade…</p>}
 {s&&<div className="grid gap-4 lg:grid-cols-3">{(Object.keys(servicos) as Produto[]).map(product=>{
 const item=servicos[product],active=s.sales.includes(product),credit=s.credits?.find(c=>c.product===product),row=s.rows?.find(r=>r.product===product);
 return <article key={product} className="flex flex-col rounded-2xl border bg-white p-6">
 <h3 className="text-lg font-bold">{item.nome}</h3>
 <p className="my-3 text-xl font-bold text-emerald-800">{admin||active?money(item.preco)+(product==="revendas"?"/mês":""):"Em breve"}</p>
 <p className="mb-3 grow text-sm leading-6">{item.descricao}</p>
 {admin?<><p className="text-sm">{row?.sales||0} pagamentos · {money(row?.cents||0)} · {row?.used||0} usos</p>
 {!s.ready?.[product]&&<p className="text-sm text-amber-900">Confira o webhook da Stripe e a disponibilidade da fonte.</p>}
 <button className={button} disabled={busy||(!active&&!s.ready?.[product])} onClick={()=>{if(active||confirm("Autorizar a venda de "+item.nome+" por "+money(item.preco)+"?"))void run({product,enabled:!active})}}>{active?"Pausar vendas":"Aprovar preço e ativar"}</button></>:<>
 {s.logged&&<strong>{credit?.units||0} créditos{credit?.expires?" até "+new Date(credit.expires).toLocaleDateString("pt-BR"):""}</strong>}
 {product==="revendas"&&credit?<><Link className="mt-3 underline" href="/consultar?credito=revenda">Usar consulta BIN</Link><button className="mt-3 text-sm underline" disabled={busy} onClick={()=>{if(confirm("Cancelar a próxima renovação?"))void run({action:"cancel"})}}>Cancelar renovação</button></>:active&&!s.owner&&<button disabled={busy} className={button} onClick={()=>s.logged?run({action:"buy",product}):window.location.assign("/minha-conta")}>{s.logged?(product==="revendas"?"Assinar mensalmente":"Comprar créditos"):"Entrar para comprar"}</button>}
 {!active&&<a className="mt-3 font-semibold text-emerald-800 underline" href={"mailto:contato@placalivre.click?subject="+encodeURIComponent("Interesse em "+item.nome)}>Tenho interesse</a>}
 </>}
 </article>})}</div>}
 {error&&<p role="alert" className="text-red-800">{error}</p>}
 {!admin&&s&&<><div className="rounded-2xl bg-emerald-50 p-6">
 <h2 className="text-xl font-bold">Revisar o texto de um anúncio</h2>
 <p className="my-3">Remova nomes, placas e contatos. Confira as observações com um profissional antes de tomar uma decisão.</p>
 {s.owner||s.credits?.some(c=>c.product==="analise"&&c.units>0)?<><textarea className="block w-full rounded-lg border p-4" aria-label="Anúncio sem dados pessoais" rows={5} maxLength={3500} value={text} onChange={e=>edit(e.target.value)}/><button className={button} disabled={busy||text.trim().length<50} onClick={()=>run({action:"analise",text})}>{s.owner?"Analisar como administrador":"Analisar com 1 crédito"}</button></>:<Link className="underline" href="/consultar?aba=anuncio">Usar a leitura básica gratuita</Link>}</div>
 {answer&&<div role="status" className="whitespace-pre-wrap rounded-xl border bg-white p-6">{answer}</div>}
 <details className="rounded-xl border bg-white p-6"><summary className="cursor-pointer font-bold">API para empresas · documentação e token</summary>
 <div className="my-4 space-y-2 text-sm">
 <p><a className="font-bold text-emerald-800 underline" href="/api/v1/cobertura">GET /api/v1/cobertura</a> · Índice de leilões e faixas de ofertas sem cobrança ou token. Consulte sem parâmetros. Os valores estão em centavos e o resultado pode ficar em cache por 15 minutos.</p>
 <p><code>POST /api/v1/editais</code> · Gratuito, sem token. Envie no corpo <code>text/plain</code> os 64 caracteres hexadecimais minúsculos do SHA-256 de <code>placalivre:edital:v1|PLACA|CHASSI</code> em UTF-8, sem quebra de linha. Use placa Mercosul e chassi de 17 caracteres, em maiúsculas e sem separadores. Para placa antiga converta o segundo algarismo de 0 a 9 em A a J. A resposta traz as páginas encontradas em <code>mencoes</code> ou resultado inconclusivo. A cobertura parcial está em <code>editais</code> na rota acima. Nunca envie os identificadores na URL.</p>
 <p><code>GET /api/v1/saldo</code> · Use o mesmo cabeçalho de autorização do exemplo abaixo para ver <code>comparacoesDisponiveis</code> sem consumir créditos.</p>
 </div>
 <p className="my-4">Compare o custo total com a referência informada pela sua empresa. A API não fornece dados de placa ou FIPE. Use valores inteiros em centavos. Um resultado negativo indica custo abaixo da referência.</p>
 <pre className="overflow-auto rounded-xl bg-slate-950 p-4 text-sm text-white">{'POST https://placalivre.click/api/v1/comparar\nAuthorization: Bearer SEU_TOKEN\nContent-Type: application/json\n\n{"precoCentavos":4750000,"referenciaCentavos":5000000,"reparosCentavos":200000}\n\nResposta de exemplo\n{"totalCentavos":4950000,"diferencaCentavos":-50000,"diferencaPercentual":-1}'}</pre>
 {s.logged&&<button disabled={busy} className={button} onClick={()=>{if(confirm("Substituir o token atual? Guarde o novo token em local seguro."))void run({action:"key"})}}>Gerar novo token</button>}
 {key&&<p className="mt-3 break-all">Copie agora. O token é exibido apenas uma vez. <code>{key}</code></p>}</details></>}
 </section>
}

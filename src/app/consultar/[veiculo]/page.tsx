import Link from "next/link";
import {notFound} from "next/navigation";
import {buscas} from "@/data/busca";
import {QuickPlateCta} from "@/components/QuickPlateCta";
import {FipeOficialConsulta} from "@/components/FipeOficialConsulta";

type Props={params:Promise<{veiculo:string}>};
export const generateStaticParams=()=>buscas.map(b=>({veiculo:b.slug}));
async function data({params}:Props){
 const {veiculo}=await params;
 const b=buscas.find(b=>b.slug===veiculo)??notFound();
 return {b,url:"https://placalivre.click/consultar/"+b.slug};
}
export async function generateMetadata(props:Props){
 const {b,url}=await data(props);
 return {title:b.title,description:b.answer,alternates:{canonical:url},openGraph:{title:b.title,description:b.answer,url,locale:"pt_BR",type:"website"}};
}
export default async function Consulta(props:Props){
 const {b,url}=await data(props);
 const crumbs=[["Início","https://placalivre.click/"],["Consultar","https://placalivre.click/consultar"],[b.nome,url]];
 const ld={"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:crumbs.map(([name,item],i)=>({"@type":"ListItem",position:i+1,name,item}))};
 return <main className="mx-auto max-w-6xl space-y-9 px-5 py-12 text-slate-900">
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,"\\u003c")}}/>
 <nav aria-label="Caminho" className="text-sm font-semibold text-emerald-800"><Link href="/">Início</Link> / <Link href="/consultar">Consultar</Link> / {b.nome}</nav>
 <header className="max-w-3xl space-y-4"><h1 className="text-3xl font-black tracking-tight sm:text-5xl">{b.title}</h1><p className="text-lg text-slate-700">{b.answer}</p></header>
 <QuickPlateCta heading="Compare a placa com o anúncio" subtitle="Consulta básica sujeita à cobertura da fonte. Não confirma ausência de leilão, roubo ou restrições." contextLabel={b.slug}/>
 <div className="grid gap-5 md:grid-cols-3">{b.steps.map(([q,a])=><section className="rounded-2xl border bg-white p-6" key={q}><h2 className="mb-3 text-xl font-bold">{q}</h2><p className="leading-7 text-slate-700">{a}</p></section>)}</div>
 <div className="flex flex-wrap gap-5 font-semibold text-emerald-800 underline"><a href={b.related}>{b.label}</a><Link href="/consultar?aba=anuncio">Analisar anúncio</Link><Link href="/blog/verificar-restricoes-carro-usado-antes-do-sinal">Verificar restrições</Link></div>
 {b.tipo&&<FipeOficialConsulta tipoInicial={b.tipo} title={"Tabela FIPE · "+b.nome}/>}
 <nav aria-label="Outras consultas" className="flex flex-wrap gap-4 text-emerald-800">{buscas.filter(x=>x.slug!==b.slug).map(x=><Link className="underline" key={x.slug} href={"/consultar/"+x.slug}>{x.nome}</Link>)}</nav>
 <p className="font-bold">Antes de comprar, PlacaLivre.</p></main>
}

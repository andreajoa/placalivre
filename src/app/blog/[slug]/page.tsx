import Link from "next/link";
import {notFound} from "next/navigation";
import {posts} from "@/data/blog";
type Props={params:Promise<{slug:string}>};
const base="https://placalivre.click/blog";
export const generateStaticParams=()=>posts.map(({slug})=>({slug}));
async function getPost({params}:Props){
 const {slug}=await params;
 return posts.find(p=>p.slug===slug)??notFound();
}
export async function generateMetadata(props:Props){
 const p=await getPost(props);
 const url=base+"/"+p.slug;
 return {title:p.title,description:p.answer,alternates:{canonical:url},openGraph:{title:p.title,description:p.answer,url,type:"article",locale:"pt_BR"}};
}
export default async function Post(props:Props){
 const p=await getPost(props);
 const url=base+"/"+p.slug;
 const data=[{"@context":"https://schema.org","@type":"BlogPosting",headline:p.title,description:p.answer,mainEntityOfPage:url,inLanguage:"pt-BR",author:{"@type":"Organization",name:"PlacaLivre",url:"https://placalivre.click"},datePublished:"2026-12-18",citation:p.source},
 {"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[base,url].map((item,i)=>({"@type":"ListItem",position:i+1,name:i?p.title:"Blog",item}))}];
 return <main className="mx-auto max-w-3xl px-5 py-14 text-slate-900">
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,"\\u003c")}}/>
 <Link href="/blog" className="font-bold text-emerald-800">← Blog PlacaLivre</Link>
 <article className="my-8 leading-7"><h1 className="mb-3 text-4xl font-black">{p.title}</h1>
 <small>Equipe PlacaLivre · 18 de dezembro de 2026</small>
 <p className="my-6 rounded-xl bg-emerald-50 p-5 text-lg font-medium text-emerald-950">{p.answer}</p>
 {p.steps.map(([heading,text],i)=><section className="my-7" key={heading}><h2 className="mb-2 text-xl font-bold">{i+1}. {heading}</h2><p>{text}</p></section>)}
 <a className="underline" href={p.source}>Consultar a fonte oficial da {p.source.includes("fipe")?"FIPE":"Senatran"}</a>
 <div className="my-7 rounded-2xl bg-slate-950 p-6 font-bold text-white">Antes de comprar, PlacaLivre.<br/><Link className="mt-4 inline-block rounded-lg bg-emerald-700 px-5 py-3" href={p.path}>{p.cta} →</Link></div></article>
 <h2 className="text-xl font-bold">Continue lendo</h2>{posts.filter(a=>a!==p).map(a=><Link className="mt-4 block text-emerald-800 underline" href={"/blog/"+a.slug} key={a.slug}>{a.title}</Link>)}</main>
}

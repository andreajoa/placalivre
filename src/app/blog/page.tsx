import Link from "next/link";
import {posts} from "@/data/blog";
export const metadata={title:"Blog PlacaLivre | Como comprar carros e motos usados",description:"Aprenda a conferir placa, versão, preço FIPE, recall e restrições antes de negociar um veículo usado no Brasil.",alternates:{canonical:"https://placalivre.click/blog"}};
export default function Blog(){
 return <main className="mx-auto max-w-5xl px-5 py-16 text-slate-900">
 <p className="font-bold text-emerald-800">Blog · Antes de comprar, PlacaLivre.</p>
 <h1 className="my-6 text-4xl font-black">Carros e motos usados no Brasil</h1>
 <div className="grid gap-5 md:grid-cols-2">{posts.map(p=><Link className="rounded-2xl border border-slate-200 bg-white p-7 hover:border-emerald-700" key={p.slug} href={"/blog/"+p.slug}>
 <h2 className="mb-4 text-xl font-bold text-emerald-800">{p.title}</h2>{p.answer}</Link>)}</div>
 <aside className="mt-10 rounded-2xl bg-slate-950 p-8 text-white">
 <h2 className="text-2xl font-bold">Trabalha com revenda de carros ou motos?</h2>
 <p className="my-4">Receba três e-mails com dicas de avaliação, negociação e ofertas do PlacaLivre. Você pode sair quando quiser.</p>
 <a className="inline-block rounded-lg bg-emerald-700 px-5 py-3 font-bold" href="https://preferencias.placalivre.click/inscrever">Quero receber as dicas →</a>
 </aside></main>
}

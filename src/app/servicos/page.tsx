import Link from "next/link";
import {Services} from "@/components/Services";
export const metadata={title:"Consulta BIN, análise de anúncios e API para revendas",description:"Conheça os serviços do PlacaLivre para compradores e revendas. Compare o preço de veículos, revise anúncios e acompanhe créditos.",alternates:{canonical:"https://placalivre.click/servicos"}};
export default function Page(){
 return <div className="mx-auto max-w-6xl space-y-9 px-5 py-12 text-slate-900">
 <header className="max-w-3xl space-y-4"><p className="font-bold text-emerald-800">Antes de comprar, PlacaLivre.</p>
 <h1 className="text-4xl font-black">Avalie veículos para compra ou revenda</h1>
 <p>Comece pela consulta básica gratuita. Se precisar de mais dados, confira a cobertura do BIN antes de pagar.</p>
 <div className="flex flex-wrap gap-5 font-semibold text-emerald-800 underline"><Link href="/consultar">Consultar grátis</Link><Link href="/planos?destaque=BIN_1">Ver consulta avulsa</Link><Link href="/leiloes">Editais da PRF e ofertas de leilão</Link><Link href="/situacao-e-restricoes">Situação e restrições</Link><Link href="/minha-conta">Minha conta</Link></div></header>
 <Services/>
 <aside className="rounded-2xl bg-slate-950 p-6 text-white"><h2 className="text-xl font-bold">Seguro e financiamento</h2>
 <p className="my-3">Confira condições e custos diretamente com o fornecedor. Podemos receber comissão por indicações contratadas.</p>
 <div className="flex flex-wrap gap-5 font-bold text-emerald-300 underline"><a rel="sponsored noreferrer" href="/api/partners/click?partner=insurance">Consultar seguro</a><a rel="sponsored noreferrer" href="/api/partners/click?partner=financing">Consultar financiamento</a></div></aside></div>
}

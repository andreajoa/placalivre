import { EditaisPRF } from "@/components/EditaisPRF";
import Link from "next/link";
import { Mercado } from "./Mercado";

export const metadata={
  title:"Consultar editais da PRF e ofertas de leilão | PlacaLivre",
  description:"Compare faixas de valores anunciados em leilões de veículos. Veja a amostra, as datas de atualização e os limites da cobertura por placa.",
  alternates:{canonical:"https://placalivre.click/leiloes"},
};

export default function Leiloes(){
  return <div className="mx-auto max-w-5xl space-y-7 px-4 py-10 text-[#0D1117] sm:px-6">
    <header className="space-y-3">
      <Link href="/servicos" className="font-bold text-emerald-800 hover:underline">← Serviços</Link>
      <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Editais, atas da PRF e ofertas de leilão</h1>
    </header>
    <EditaisPRF/>
    <div className="space-y-2">
      <h2 className="text-xl font-bold">Ofertas por modelo e ano</h2>
      <p className="max-w-3xl text-slate-600">Consulte gratuitamente os valores registrados em ofertas da <a href="https://www.superbid.net/" target="_blank" rel="noreferrer" className="font-bold underline">Superbid</a>. São valores anunciados, sujeitos a mudanças, taxas e condições do edital. O preço final de venda pode ser diferente.</p>
    </div>
    <Mercado/>
    <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 text-sm leading-relaxed">
      <h2 className="text-lg font-bold">Como interpretar a amostra</h2>
      <p>A faixa vai do menor ao maior valor observado entre lotes da mesma marca, modelo e ano. Mostramos até 100 grupos com três ou mais lotes indexados nos últimos 30 dias. Ofertas encerradas podem aparecer. A amostra não representa todo o mercado.</p>
      <p>Uma coincidência de modelo ou ano não identifica o veículo. A ausência de registros também não comprova que o veículo nunca passou por leilão.</p>
      <div className="flex flex-wrap gap-4 pt-2 font-bold text-emerald-800 underline">
        <Link href="/situacao-e-restricoes">Conferir restrições na Senatran</Link>
        <a href="/api/v2/editais">Ver fontes e atas da PRF em JSON</a>
      </div>
    </section>
  </div>;
}

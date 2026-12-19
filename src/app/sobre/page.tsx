import Link from "next/link";
import { buscas } from "@/data/busca";

const url = "https://placalivre.click/sobre";
const title = "Sobre o PlacaLivre, fontes de dados e atendimento";
const description = "Entenda o que aparece na consulta grátis por placa, o que o BIN acrescenta, como conferir o preço na FIPE e onde pedir uma correção.";
export const metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { title, description, url, locale: "pt_BR", type: "website" },
};
const link = "font-semibold text-emerald-800 underline underline-offset-4";
const heading = "mb-3 text-xl font-bold tracking-tight";
export default function Sobre() {
  const schema = {
    "@context": "https://schema.org", "@type": "AboutPage", url, name: title, description,
    inLanguage: "pt-BR", mainEntity: { "@id": "https://placalivre.click/#organization" },
    isPartOf: { "@id": "https://placalivre.click/#website" },
  };
  return <article className="mx-auto max-w-4xl space-y-8 px-5 py-12 leading-7 text-slate-800">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    <header className="space-y-4">
      <p className="text-sm font-bold text-emerald-800">Antes de comprar, PlacaLivre.</p>
      <h1 className="text-4xl font-bold tracking-tight text-slate-950">Como funciona o PlacaLivre</h1>
      <p className="text-lg">O PlacaLivre é um serviço privado de consulta veicular no Brasil. Você pode conferir os dados disponíveis pela placa, comparar o preço de um anúncio com a Tabela FIPE e preparar perguntas para a visita.</p>
      <nav aria-label="Consultas por veículo" className="flex flex-wrap gap-x-5 gap-y-2">
        {buscas.map(b => <Link className={link} key={b.slug} href={"/consultar/"+b.slug}>{b.nome}</Link>)}
      </nav>
    </header>
    <div className="grid gap-4 sm:grid-cols-2">
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
        <h2 className={heading}>Consulta gratuita</h2>
        <p>Digite a placa e compare marca, modelo e ano disponíveis com o anúncio. Para pesquisar a FIPE, confirme também a versão e o combustível. Você pode começar sem cadastrar cartão.</p>
        <Link href="/consultar" className={link+" mt-4 inline-block"}>Consultar grátis</Link>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className={heading}>Consulta BIN avulsa</h2>
        <p>Por R$ 9,90, você recebe um crédito para conferir o cadastro do veículo. Chassi e motor dependem da cobertura da fonte. Entre na sua conta antes de pagar e aguarde a confirmação da Stripe.</p>
        <Link href="/planos?destaque=BIN_1" className={link+" mt-4 inline-block"}>Conferir cobertura e disponibilidade</Link>
      </section>
    </div>
    <section className="space-y-3">
      <h2 className={heading}>De onde vêm os dados e como conferir</h2>
      <p><strong>Cadastro do veículo.</strong> O resultado depende das informações retornadas pelos fornecedores de dados veiculares. Compare com o CRLV apresentado pelo vendedor. Um campo em branco significa que a informação está indisponível.</p>
      <p><strong>Preço de referência.</strong> Consulte a <a className={link} href="https://veiculos.fipe.org.br/">Tabela FIPE</a> para o mesmo mês, ano-modelo, combustível e versão. Um anúncio que diz apenas “Onix 1.0”, por exemplo, pode exigir que você confirme o câmbio e a motorização antes da comparação.</p>
      <p><strong>Documentos e restrições.</strong> A consulta BIN não comprova ausência de leilão, sinistro, débitos ou bloqueios. Confira os <Link className={link} href="/crlv-debitos">canais do Detran do seu estado</Link> e faça uma vistoria presencial. Exemplos fictícios no site servem apenas para mostrar o formato do relatório.</p>
    </section>
    <section className="rounded-2xl bg-slate-900 p-6 text-white">
      <h2 className={heading}>Encontrou uma divergência ou precisa de ajuda?</h2>
      <p>Escreva para <a className="break-all font-bold text-emerald-300 underline" href="mailto:contato@placalivre.click">contato@placalivre.click</a>. Informe a página, a data e o campo que deseja revisar. Para dúvidas de pagamento, inclua o número do pedido. Oculte dados pessoais em capturas de tela e nunca envie senha ou dados do cartão.</p>
      <p className="mt-3">A consulta por placa não exibe CPF, telefone ou endereço do proprietário.</p>
    </section>
  </article>;
}

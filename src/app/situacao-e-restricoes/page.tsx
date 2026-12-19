import Link from "next/link";
import { Indicadores } from "./Indicadores";

export const metadata = {
  title: "Situação e restrições do veículo na Senatran",
  description: "Como verificar restrições financeiras, judiciais, administrativas e de circulação na Senatran. Veja também como consultar roubo e furto pela placa.",
  alternates: { canonical: "https://placalivre.click/situacao-e-restricoes" },
};

const guia = "https://www.gov.br/pt-br/servicos/consultar-informacoes-sobre-restricoes-e-indicadores-de-veiculos";
const externo = { target: "_blank", rel: "noopener noreferrer" };

export default function Page() {
  return (
    <div className="mx-auto max-w-5xl space-y-7 px-4 py-9 text-[#0D1117] sm:px-6">
      <header className="space-y-3">
        <Link href="/consultar" className="text-sm font-bold text-emerald-800 hover:underline">← Central de consulta</Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Situação e restrições do veículo</h1>
        <p className="max-w-3xl leading-relaxed text-slate-600">
          A consulta gratuita acontece na Senatran. Abra o portal em outra aba e volte aqui para entender os indicadores. O PlacaLivre não recebe os dados do gov.br.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-5">
        <section className="space-y-4 rounded-2xl bg-[#0D1117] p-6 text-white md:col-span-3">
          <h2 className="text-xl font-bold">Consultar pelo portal</h2>
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-200 marker:font-bold marker:text-emerald-300">
            <li>Entre com sua conta gov.br. Em <strong>Veículo</strong>, escolha <strong>Consultar Veículo</strong>.</li>
            <li>Informe a placa, o Renavam e o CPF ou CNPJ do proprietário somente no portal oficial.</li>
            <li>Avance e abra <strong>Indicadores de Situação do Veículo</strong>.</li>
          </ol>
          <a {...externo} href="https://portalservicos.senatran.serpro.gov.br/" className="inline-flex rounded-lg bg-emerald-300 px-5 py-3 font-bold text-slate-950 hover:bg-emerald-200">Abrir portal da Senatran ↗</a>
          <p className="text-xs text-slate-300">A Senatran informa um limite de cinco consultas por usuário.</p>
        </section>
        <div className="grid gap-4 md:col-span-2">
          <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold">O veículo é seu?</h2>
            <p className="text-sm leading-relaxed text-slate-600">No app de trânsito, abra <strong>Veículos</strong>, selecione o seu e toque em <strong>Restrições e indicadores</strong>.</p>
            <a {...externo} href={guia} className="inline-block text-sm font-bold text-emerald-800 underline">Ver o passo a passo no gov.br ↗</a>
          </section>
          <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold">Só tem a placa?</h2>
            <p className="text-sm leading-relaxed text-slate-600">O aplicativo Sinesp Cidadão permite verificar registros de roubo ou furto pela placa.</p>
            <a {...externo} href="https://www.gov.br/pt-br/servicos/consultar-veiculo" className="inline-block text-sm font-bold text-emerald-800 underline">Ver como consultar no Sinesp ↗</a>
          </section>
        </div>
      </div>
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-relaxed">
        <h2 className="text-xl font-bold">O que cada consulta permite conferir</h2>
        <p><strong>Gravame.</strong> Confira se há restrição financeira no cadastro. Peça à financeira o comprovante de quitação e confira a baixa no Detran.</p>
        <div className="flex flex-wrap gap-4 font-semibold text-emerald-800 underline">
          <a {...externo} href="https://servicos.sp.gov.br/fcarta/896B362B-15CF-44A5-8DCF-55BBE8D40B55">Pesquisar gravame em São Paulo ↗</a>
          <a {...externo} href="https://www.detran.al.gov.br/veiculos/consulta-gravame/">Consultar gravame em Alagoas ↗</a>
        </div>
        <p><strong>Renajud.</strong> Se houver restrição judicial, confirme com o órgão responsável quais operações estão bloqueadas.</p>
        <p><strong>Roubo e furto.</strong> Confira a placa e os dados do veículo no Sinesp. Um registro antigo, por si só, não indica alerta ativo.</p>
        <p><strong>Sinistro.</strong> O PlacaLivre não confirma automaticamente batidas ou perda total. Confira os documentos da seguradora e peça uma vistoria independente. Se já tiver um laudo, <Link className="font-bold text-emerald-800 underline" href="/tradutor-laudo">consulte os termos do laudo</Link>.</p>
        <p><strong>Leilão.</strong> A busca gratuita compara placa e chassi. Quando houver pagamento confirmado, mostramos também a página da ata.</p>
        <p><strong>Multas, IPVA e licenciamento.</strong> Confira o saldo e o exercício no portal do estado. Uma estimativa de imposto não informa o valor em aberto.</p>
      </section>
      <Indicadores />
      <Link href="/leiloes" className="block font-bold text-emerald-800 underline">Conferir placa e chassi em editais da PRF e ver ofertas de leilão →</Link>
      <Link href="/crlv-debitos" className="block rounded-xl bg-emerald-50 px-5 py-4 font-bold text-emerald-900 hover:underline">Ver IPVA, multas e licenciamento no seu estado →</Link>
    </div>
  );
}

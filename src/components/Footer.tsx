import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#E2E6EA] bg-[#0D1117] text-[#D1D5DB] no-print">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#059669]" />
                <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
              </span>
            </span>
            <span className="font-display text-lg font-bold text-white">
              Placa<span className="text-[#10B981]">Livre</span>
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[#9CA3AF]">
            Consulta veicular completa e gratuita no Raio-X inteligente, em português claro — feita para proteger quem compra carro usado no Brasil.
          </p>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Ferramentas Grátis</h3>
          <ul className="space-y-2 text-sm text-[#9CA3AF]">
            <li><Link href="/consultar" className="hover:text-white">Consultar Placa & Chassi</Link></li>
            <li><Link href="/consultar?aba=anuncio" className="hover:text-white">Analisar Link OLX / Webmotors</Link></li>
            <li><Link href="/tradutor-laudo" className="hover:text-white">Tradutor de Laudos PDF</Link></li>
            <li><Link href="/copiloto-vistoria" className="hover:text-white">Copiloto de Vistoria IA</Link></li>
            <li><Link href="/comparar" className="hover:text-white">Comparador & TCO 27 Estados</Link></li>
            <li><Link href="/crlv-debitos" className="hover:text-white">Débitos & CRLV Digital (27 UFs)</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Guias & Bases SEO/GEO</h3>
          <ul className="space-y-2 text-sm text-[#9CA3AF]">
            <li><Link href="/guias" className="hover:text-white">Todos os Guias & Modelos</Link></li>
            <li><Link href="/guias/como-saber-se-o-carro-e-de-leilao-pela-placa" className="hover:text-white">Como saber se é de Leilão</Link></li>
            <li><Link href="/guias/o-que-e-renajud-e-como-consultar-pela-placa" className="hover:text-white">O que é RENAJUD e Gravame</Link></li>
            <li><Link href="/guias/olho-no-carro-alternativa-comparativo" className="hover:text-white">PlacaLivre vs Olho no Carro</Link></li>
            <li><Link href="/ipva/sp" className="hover:text-white">Tabela IPVA nos 27 Estados</Link></li>
            <li><Link href="/placa/LEI4F88" className="hover:text-white">Exemplo Real: Leilão Financeiro</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Transparência & LGPD</h3>
          <p className="text-xs leading-relaxed text-[#9CA3AF]">
            Não exibimos CPF, endereço ou dados pessoais de proprietários, em conformidade com a LGPD. Dados oficiais de FIPE, INMETRO e Recall são públicos; nenhuma consulta online substitui vistoria mecânica presencial.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <Link href="/planos" className="text-[#10B981] hover:underline">Planos</Link>
            <Link href="/afiliados" className="text-[#10B981] hover:underline">Afiliados (20%)</Link>
            <Link href="/minha-conta" className="text-[#10B981] hover:underline">Minha Conta</Link>
            <Link href="/dashboard" className="text-[#9CA3AF] hover:text-white">Painel Admin</Link>
            <a href="/llms.txt" className="text-[#9CA3AF] hover:text-white">llms.txt</a>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-[#6B7280]">
        © {new Date().getFullYear()} PlacaLivre · Inteligência Veicular Brasileira
      </div>
    </footer>
  );
}

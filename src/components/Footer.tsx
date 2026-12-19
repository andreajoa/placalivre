import { buscas } from "@/data/busca";
import Image from "next/image";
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
            Consulte a placa e compare o preço do veículo usado com a Tabela FIPE.
          </p>
          <a className="inline-block text-sm font-semibold text-emerald-300 hover:underline" href="https://preferencias.placalivre.click/inscrever">Receber dicas para revendas →</a>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Ferramentas Grátis</h3>
          <ul className="space-y-2 text-sm text-[#9CA3AF]">
            <li><Link href="/consultar" className="hover:text-white">Consultar Placa & Chassi</Link></li>
            <li><Link href="/consultar?aba=anuncio" className="hover:text-white">Analisar Link OLX / Webmotors</Link></li>
            <li><Link href="/tradutor-laudo" className="hover:text-white">Tradutor de Laudos PDF</Link></li>
            <li><Link href="/copiloto-vistoria" className="hover:text-white">Copiloto de Vistoria</Link></li>
            <li><Link href="/comparar" className="hover:text-white">Comparar veículos</Link></li>
            <li><Link href="/crlv-debitos" className="hover:text-white">Débitos & CRLV Digital (27 UFs)</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Guias de compra</h3>
          <ul className="space-y-2 text-sm text-[#9CA3AF]">
            {buscas.map(b=><li key={b.slug}><Link className="hover:text-white" href={"/consultar/"+b.slug}>{b.tipo?"Consultar placa · ":""}{b.nome}</Link></li>)}
            <li><Link href="/blog" className="hover:text-white">Blog PlacaLivre</Link></li>
            <li><Link href="/guias" className="hover:text-white">Todos os Guias & Modelos</Link></li>
            <li><Link href="/guias/como-saber-se-o-carro-e-de-leilao-pela-placa" className="hover:text-white">Como saber se é de Leilão</Link></li>
            <li><Link href="/guias/o-que-e-renajud-e-como-consultar-pela-placa" className="hover:text-white">O que é RENAJUD e Gravame</Link></li>
            <li><Link href="/guias/olho-no-carro-alternativa-comparativo" className="hover:text-white">Como comparar consultas</Link></li>
            <li><Link href="/ipva/sp" className="hover:text-white">Tabela IPVA nos 27 Estados</Link></li>
            <li><Link href="/placa/LEI4F88" className="hover:text-white">Exemplo fictício de leilão</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Contato e privacidade</h3>
          <p className="text-xs leading-relaxed text-[#9CA3AF]">
            A consulta por placa não exibe CPF, telefone ou endereço do proprietário. Confira o documento e faça uma vistoria antes da compra.
          </p>
          <a href="mailto:contato@placalivre.click?subject=Ajuda%20com%20o%20PlacaLivre" className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-emerald-400 hover:underline">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="2" y="4" width="20" height="16" rx="3" />
              <path d="m3 6 9 7 9-7" />
            </svg>
            contato@placalivre.click
          </a>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <Link href="/sobre" className="text-emerald-400 hover:underline">Sobre o PlacaLivre e fontes</Link>
            <Link href="/servicos" className="text-emerald-400 hover:underline">Serviços e API</Link>
            <Link href="/planos" className="text-[#10B981] hover:underline">Planos</Link>
            <Link href="/afiliados" className="text-[#10B981] hover:underline">Afiliados (20%)</Link>
            <Link href="/minha-conta" className="text-[#10B981] hover:underline">Minha Conta</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 py-5 sm:flex-row sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="text-xs leading-5">
              <p className="font-semibold text-white">Cartões aceitos</p>
              <p className="text-gray-400">Pagamento via Stripe</p>
            </div>
            {["Visa", "Mastercard"].map((brand) => (
              <Image key={brand} src={`/pagamentos/${brand.toLowerCase()}.svg`}
                alt={brand} width={54} height={34} unoptimized
                className="rounded border border-white/20" />
            ))}
          </div>
          <a
            href="https://www.reclameaqui.com.br/busca/?q=PlacaLivre"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Buscar PlacaLivre no Reclame AQUI (abre em nova aba)"
            className="inline-flex items-center gap-2 rounded-md bg-white px-3 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400"
          >
            Buscar no
            <Image src="/reclame-aqui.png" alt="Reclame AQUI" width={105} height={18} unoptimized />
          </a>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-[#6B7280]">
        © {new Date().getFullYear()} PlacaLivre · Antes de comprar, PlacaLivre.
      </div>
    </footer>
  );
}

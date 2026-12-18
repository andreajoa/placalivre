"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CarProfile,
  CaretDown,
  CheckCircle,
  MagnifyingGlass,
  ShieldCheck,
  ShieldWarning,
  Star,
  WarningOctagon,
  Wrench,
} from "@phosphor-icons/react";

type BlockKey = "gerais" | "legal" | "tecnica" | "mercado" | "identificacao";

interface PreviewItem {
  label: string;
  value: string;
  status: "OK" | "WARN" | "RISK";
  note: string;
}

interface PreviewBlock {
  key: BlockKey;
  title: string;
  shortDesc: string;
  statusLabel: string;
  statusType: "OK" | "WARN";
  items: PreviewItem[];
}

const EXAMPLE_CLEAN: PreviewBlock[] = [
  {
    key: "gerais",
    title: "Informações Gerais do Veículo",
    shortDesc: "Cadastro, Tabela FIPE 12m, motor, câmbio e custo mensal (TCO)",
    statusLabel: "Sem problemas: Nenhum risco identificado!",
    statusType: "OK",
    items: [
      { label: "Veículo & Placa", value: "Honda Civic EXL 2.0 CVT 2021 · BRA2E19", status: "OK", note: "São Paulo/SP · Prata · Flex" },
      { label: "Tabela FIPE Atual", value: "R$ 118.400 (-4,2% em 12 meses)", status: "OK", note: "Alta retenção de valor frente à média da categoria" },
      { label: "Custo Mensal Real (SP)", value: "R$ 1.620/mês (IPVA 4% + comb. + seguro)", status: "OK", note: "Calculado automaticamente para os 27 estados" },
    ],
  },
  {
    key: "legal",
    title: "Situação Legal e Restrições",
    shortDesc: "Leilão, sinistro, roubo/furto, Renajud, gravame, multas e donos",
    statusLabel: "Sem problemas: Nada consta nos birôs oficiais!",
    statusType: "OK",
    items: [
      { label: "Histórico de Leilão", value: "Sem passagem por leilão (Score 0)", status: "OK", note: "Verificado em bases de leiloeiros e pátios" },
      { label: "Indício de Sinistro / Batida", value: "Sem sinistro registrado", status: "OK", note: "Sem apontamento de pequena, média ou grande monta" },
      { label: "Roubo/Furto & Renajud", value: "Nada consta · Livre na Justiça", status: "OK", note: "Sem bloqueio judicial ou restrição administrativa" },
      { label: "Gravame (Financiamento)", value: "Gravame Baixado (Falso Positivo)", status: "OK", note: "Financiamento antigo 100% quitado — livre para transferir" },
      { label: "Débitos, Multas & Proprietários", value: "R$ 0,00 em aberto · 2 proprietários PF (SP)", status: "OK", note: "Sem passagem por locadora ou frota PJ" },
    ],
  },
  {
    key: "tecnica",
    title: "Condição Técnica e Segurança",
    shortDesc: "Recalls SENATRAN, problemas crônicos, peças, INMETRO e KM",
    statusLabel: "Atenção preventiva: 1 ponto crônico para checar",
    statusType: "WARN",
    items: [
      { label: "Histórico de Quilometragem (KM)", value: "54.200 km (progressão linear sem fraude)", status: "OK", note: "3 registros consistentes de 2022 a 2026" },
      { label: "Recalls SENATRAN", value: "1 campanha de bomba de combustível — verificar", status: "WARN", note: "Reparo gratuito em concessionária Honda" },
      { label: "Ponto Crônico Conhecido", value: "Bucha da caixa de direção / Coxim hidráulico", status: "WARN", note: "Reparo estimado R$ 1.200–2.400 · Checar ruído em piso irregular" },
      { label: "Consumo Oficial INMETRO", value: "10,6 km/l cidade · 13,0 km/l estrada (Gas.)", status: "OK", note: "Cesta de peças: revisão básica R$ 780 · fluido CVT R$ 950" },
    ],
  },
  {
    key: "mercado",
    title: "Opinião do Mercado e Avaliações",
    shortDesc: "Liquidez de revenda, aceitação em seguro e nota dos donos",
    statusLabel: "Excelente aceitação: Liquidez 95/100",
    statusType: "OK",
    items: [
      { label: "Liquidez de Revenda", value: "95/100 — Venda rápida em todo o Brasil", status: "OK", note: "Um dos sedans médios mais procurados do mercado" },
      { label: "Aceitação em Seguro", value: "90/100 — Sem restrição de seguradoras", status: "OK", note: "Cobertura 100% Tabela FIPE disponível" },
      { label: "Avaliação Real dos Donos", value: "4,8 / 5,0 — 'Mecânica confiável e ótimo revenda'", status: "OK", note: "Principal crítica: frente baixa em lombadas" },
    ],
  },
  {
    key: "identificacao",
    title: "Ferramentas de Identificação",
    shortDesc: "Decodificador de Chassi (VIN), localizador de gravações e vistoria IA",
    statusLabel: "Chassi validado (ISO 3779) + Localizador",
    statusType: "OK",
    items: [
      { label: "Chassi (VIN) & Fábrica", value: "93HFC... · Honda Automóveis (Sumaré/SP)", status: "OK", note: "Ano-modelo validado nos 17 dígitos" },
      { label: "Onde conferir Chassi e Motor", value: "Assoalho sob banco dianteiro + bloco frente", status: "OK", note: "Confira também gravação nos 6 vidros e etiqueta da coluna B" },
      { label: "Carta de Negociação + Vistoria IA", value: "Pronta para copiar no WhatsApp", status: "OK", note: "Checklist presencial exclusivo do Civic incluso grátis" },
    ],
  },
];

const EXAMPLE_AUCTION: PreviewBlock[] = [
  {
    key: "gerais",
    title: "Informações Gerais do Veículo",
    shortDesc: "Cadastro, Tabela FIPE 12m, motor, câmbio e custo mensal (TCO)",
    statusLabel: "Atenção: Preço justo 15% abaixo da FIPE",
    statusType: "WARN",
    items: [
      { label: "Veículo & Placa", value: "Jeep Renegade Longitude 1.8 AT6 2019 · LEI4F88", status: "OK", note: "Curitiba/PR · Branco · Flex" },
      { label: "Tabela FIPE vs Preço Justo", value: "FIPE R$ 82.900 · Preço justo R$ 69.500", status: "WARN", note: "Desconto sugerido por passagem em leilão financeiro + multas" },
    ],
  },
  {
    key: "legal",
    title: "Situação Legal e Restrições",
    shortDesc: "Leilão, sinistro, roubo/furto, Renajud, gravame, multas e donos",
    statusLabel: "Atenção: 3 alertas importantes detectados",
    statusType: "WARN",
    items: [
      { label: "Histórico de Leilão", value: "SIM — Leilão Financeiro (Score 58)", status: "WARN", note: "Retomado por banco (não foi batida), mas desvaloriza ~15% na revenda" },
      { label: "Gravame (Financiamento)", value: "ATIVO — Banco BV Financeira", status: "WARN", note: "Só feche pagando diretamente o boleto oficial de quitação do banco" },
      { label: "Débitos & Multas", value: "R$ 892,40 em aberto (2 multas PR)", status: "WARN", note: "Descontar do valor final ou exigir quitação antes da ATPV-e" },
      { label: "Roubo/Furto & Renajud", value: "Nada consta · Sem bloqueio judicial", status: "OK", note: "Livre de impedimentos criminais ou judiciais" },
    ],
  },
  {
    key: "tecnica",
    title: "Condição Técnica e Segurança",
    shortDesc: "Recalls SENATRAN, problemas crônicos, peças, INMETRO e KM",
    statusLabel: "Atenção: Ponto crítico do trocador de calor",
    statusType: "WARN",
    items: [
      { label: "Ponto Crônico Crítico (1.8 AT6)", value: "Trocador de calor do câmbio automático", status: "RISK", note: "Se vazar água no óleo do câmbio o reparo passa de R$ 12.000 — exigir nota da troca preventiva" },
      { label: "Consumo Oficial INMETRO", value: "9,5 km/l cidade · 10,9 km/l estrada (Gas.)", status: "OK", note: "Revisão preventiva de câmbio estimada em R$ 1.800" },
    ],
  },
  {
    key: "mercado",
    title: "Opinião do Mercado e Avaliações",
    shortDesc: "Liquidez de revenda, aceitação em seguro e nota dos donos",
    statusLabel: "Aceitação reduzida por leilão (cotar seguro antes)",
    statusType: "WARN",
    items: [
      { label: "Impacto de Leilão no Seguro", value: "Cotar na placa antes de dar sinal (80–100% FIPE)", status: "WARN", note: "Leilão financeiro costuma ser aceito, mas com taxa diferenciada" },
      { label: "Avaliação Real dos Donos", value: "4,2 / 5,0 — 'Ótimo acabamento, atenção ao consumo'", status: "OK", note: "Suspensão elogiada; porta-malas pequeno (320 L)" },
    ],
  },
  {
    key: "identificacao",
    title: "Ferramentas de Identificação",
    shortDesc: "Decodificador de Chassi (VIN), localizador de gravações e vistoria IA",
    statusLabel: "Carta de Negociação + Localizador prontos",
    statusType: "OK",
    items: [
      { label: "Onde conferir Chassi e Motor", value: "Assoalho dianteiro direito + etiqueta porta", status: "OK", note: "Verifique alinhamento das longarinas e parafusos do capô" },
      { label: "Mensagem de Negociação Pronta", value: "Proposta automática de R$ 69.500 via WhatsApp", status: "OK", note: "Já justifica leilão financeiro + R$ 892 de multas + preventiva" },
    ],
  },
];

const BLOCK_ICONS: Record<BlockKey, typeof CarProfile> = {
  gerais: CarProfile,
  legal: WarningOctagon,
  tecnica: ShieldCheck,
  mercado: Star,
  identificacao: Wrench,
};

export function InteractiveReportPreview() {
  const [scenario, setScenario] = useState<"clean" | "auction">("clean");
  const [openKey, setOpenKey] = useState<BlockKey>("gerais");
  const [search, setSearch] = useState("");

  const blocks = scenario === "clean" ? EXAMPLE_CLEAN : EXAMPLE_AUCTION;
  const q = search.trim().toLowerCase();

  const filteredBlocks = blocks
    .map((b) => {
      if (!q) return b;
      const matchesTitle = b.title.toLowerCase().includes(q) || b.shortDesc.toLowerCase().includes(q);
      const matchingItems = b.items.filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.value.toLowerCase().includes(q) ||
          it.note.toLowerCase().includes(q)
      );
      if (matchesTitle) return b;
      if (matchingItems.length > 0) return { ...b, items: matchingItems };
      return null;
    })
    .filter((b): b is PreviewBlock => Boolean(b));

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="inline-block rounded bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-xs font-bold text-[#047857]">
            MODELO INTERATIVO · 5 BLOCOS COMPLETOS
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0D1117]">
            Veja por dentro como é a consulta completa do PlacaLivre
          </h2>
          <p className="mt-2 text-base text-[#4B5563]">
            Tudo organizado em 5 blocos claros com busca instantânea dentro do relatório — sem jargão técnico e com tradução automática de falsos positivos.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#D1D5DB] bg-white p-1">
          <button
            type="button"
            onClick={() => {
              setScenario("clean");
              setSearch("");
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
              scenario === "clean"
                ? "bg-[#059669] text-white"
                : "text-[#374151] hover:text-[#0D1117]"
            }`}
          >
            Carro Limpo (BRA2E19)
          </button>
          <button
            type="button"
            onClick={() => {
              setScenario("auction");
              setSearch("");
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition ${
              scenario === "auction"
                ? "bg-[#D97706] text-white"
                : "text-[#374151] hover:text-[#0D1117]"
            }`}
          >
            Leilão & Alertas (LEI4F88)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Esquerda: Prévia do Relatório com Busca Interna + Acordeões */}
        <div className="space-y-4 rounded-xl border border-[#D1D5DB] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F4F6] pb-4">
            <div>
              <div className="font-mono text-[11px] font-bold uppercase text-[#059669]">
                MODELO DA CONSULTA COMPLETA+ PLACALIVRE
              </div>
              <h3 className="mt-0.5 font-display text-lg font-extrabold text-[#0D1117]">
                {scenario === "clean"
                  ? "Honda Civic EXL 2021 · Placa BRA2E19 (Nota 92/100)"
                  : "Jeep Renegade 1.8 2019 · Placa LEI4F88 (Nota 54/100)"}
              </h3>
            </div>
            <Link
              href={scenario === "clean" ? "/placa/BRA2E19" : "/placa/LEI4F88"}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0D1117] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1F2937]"
            >
              Abrir tela cheia <ArrowRight size={13} weight="bold" />
            </Link>
          </div>

          {/* Barra "Pesquisar item na consulta" */}
          <div className="relative">
            <MagnifyingGlass
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar item na consulta (ex.: leilão, gravame, recall, km, chassi, seguro)..."
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#F6F7F8] py-2.5 pl-10 pr-4 text-sm text-[#0D1117] focus:border-[#059669] focus:bg-white focus:outline-none"
            />
          </div>

          {filteredBlocks.length === 0 ? (
            <p className="rounded-lg bg-[#F6F7F8] p-4 text-center text-xs text-[#6B7280]">
              Nenhum item encontrado para &ldquo;{search}&rdquo;. Tente buscar por leilão, gravame, FIPE, recall ou chassi.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredBlocks.map((block) => {
                const isExpanded = Boolean(q) || openKey === block.key;
                return (
                  <div
                    key={block.key}
                    className="overflow-hidden rounded-xl border border-[#E2E6EA] bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenKey(block.key)}
                      className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-left transition hover:bg-[#F9FAFB]"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#0D1117]">
                          {block.title}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            block.statusType === "OK"
                              ? "bg-[#ECFDF5] text-[#047857]"
                              : "bg-[#FFFBEB] text-[#B45309]"
                          }`}
                        >
                          {block.statusType === "OK" ? (
                            <CheckCircle size={12} weight="fill" />
                          ) : (
                            <ShieldWarning size={12} weight="fill" />
                          )}
                          {block.statusLabel}
                        </span>
                      </div>
                      <CaretDown
                        size={16}
                        weight="bold"
                        className={`text-[#6B7280] transition-transform ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {isExpanded && (
                      <div className="divide-y divide-[#F3F4F6] border-t border-[#F3F4F6] bg-[#FAFAFB] px-4 py-2">
                        {block.items.map((it) => (
                          <div key={it.label} className="py-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[#4B5563]">{it.label}</span>
                              <span
                                className={`font-bold ${
                                  it.status === "RISK"
                                    ? "text-[#DC2626]"
                                    : it.status === "WARN"
                                      ? "text-[#B45309]"
                                      : "text-[#047857]"
                                }`}
                              >
                                {it.value}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#6B7280]">{it.note}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Direita: Os 5 Pilares Clicáveis (como no comparativo) */}
        <div className="space-y-3 lg:col-span-5">
          {blocks.map((block) => {
            const Icon = BLOCK_ICONS[block.key];
            const active = openKey === block.key && !q;
            return (
              <button
                key={block.key}
                type="button"
                onClick={() => {
                  setSearch("");
                  setOpenKey(block.key);
                }}
                className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition ${
                  active
                    ? "border-2 border-[#059669] bg-white shadow-sm"
                    : "border-[#E2E6EA] bg-white hover:border-[#0D1117]"
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    active ? "bg-[#059669] text-white" : "bg-[#ECFDF5] text-[#059669]"
                  }`}
                >
                  <Icon size={20} weight="bold" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#0D1117]">
                      {block.title}
                    </span>
                    <CaretDown
                      size={14}
                      weight="bold"
                      className={`shrink-0 text-[#6B7280] ${active ? "rotate-180 text-[#059669]" : ""}`}
                    />
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563]">{block.shortDesc}</p>
                </div>
              </button>
            );
          })}

          <div className="rounded-xl border border-[#0D1117] bg-[#0D1117] p-4 text-white">
            <div className="text-xs font-bold text-[#34D399]">
              + Tudo traduzido pelo Semáforo Humano IA
            </div>
            <p className="mt-1 text-xs text-[#D1D5DB]">
              Em vez de 15 páginas de siglas de despachante, você vê na hora se é compra segura, qual desconto pedir e o texto pronto para negociar no WhatsApp.
            </p>
            <Link
              href="/consultar"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#34D399] hover:underline"
            >
              Testar grátis com uma placa agora <ArrowRight size={14} weight="bold" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

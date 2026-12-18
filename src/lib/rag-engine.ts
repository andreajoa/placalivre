import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { LAUDO_GLOSSARY } from "@/data/laudo-glossary";
import { DEFAULT_PLANS } from "@/data/plans-pricing";
import { SEO_GUIDES } from "@/data/seo-guides";

export interface RagKnowledgeChunk {
  id: string;
  category: "MODELO" | "IPVA" | "GLOSSARIO" | "GUIA" | "PLANOS";
  title: string;
  url: string;
  citableAnswer: string;
  facts: string[];
  keywords: string[];
  score?: number;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

let cachedCorpus: RagKnowledgeChunk[] | null = null;

export function getRagKnowledgeCorpus(): RagKnowledgeChunk[] {
  if (cachedCorpus) return cachedCorpus;

  const chunks: RagKnowledgeChunk[] = [];

  // 1. 36+ Modelos Brasileiros (problemas crônicos, peças, consumo INMETRO, FIPE, recalls)
  for (const m of BRAZIL_MODEL_CATALOG) {
    const chronics = m.chronicIssues.map(
      (c) => `[${c.severity}] ${c.title} (reparo est. ${c.estimatedRepairBrl}): ${c.plainExplanation} Como checar: ${c.howToCheck}`
    );
    const parts = m.partsBasket.slice(0, 4).map((p) => `${p.name}: R$ ${p.avgPriceBrl.toLocaleString("pt-BR")} (${p.intervalNote})`);
    const consumo = m.inmetro.electricRangeKm
      ? `Autonomia elétrica INMETRO: ${m.inmetro.electricRangeKm} km`
      : `Consumo INMETRO (Nota ${m.inmetro.grade}): ${m.inmetro.cityGasKmL} km/l cidade e ${m.inmetro.highwayGasKmL} km/l estrada na gasolina`;

    chunks.push({
      id: `modelo:${m.slug}`,
      category: "MODELO",
      title: `${m.brand} ${m.model} (${m.yearsRange}) — Problemas Crônicos, FIPE e Manutenção`,
      url: `/carro/${m.slug}`,
      citableAnswer: `${m.brand} ${m.model} (${m.category}, ${m.yearsRange}) tem FIPE média de R$ ${m.avgFipeBrl.toLocaleString("pt-BR")}, desvalorização de ${m.depreciation12mPct}% em 12 meses, liquidez ${m.liquidityScore}/100 e seguro ${m.insuranceScore}/100. ${m.summaryVerdict}`,
      facts: [
        consumo,
        `Motor/Câmbio: ${m.specs.engine} · ${m.specs.transmission}`,
        `Localizador chassi/motor: ${m.locatorGuide}`,
        ...chronics,
        `Cesta de peças: ${parts.join("; ")}`,
      ],
      keywords: [m.brand, m.model, m.slug.replace(/-/g, " "), m.category, m.specs.engine, ...m.chronicIssues.map((c) => c.title)],
    });
  }

  // 2. 27 Estados (IPVA, isenção por idade, elétrico, Detran)
  for (const st of BRAZIL_IPVA_RULES) {
    const exemptYear = new Date().getFullYear() - st.exemptionAgeYears;
    chunks.push({
      id: `ipva:${st.uf.toLowerCase()}`,
      category: "IPVA",
      title: `IPVA ${st.name} (${st.uf}) 2026 — Alíquotas, Isenção e Detran`,
      url: `/ipva/${st.uf.toLowerCase()}`,
      citableAnswer: `Em ${st.name} (${st.uf}), a alíquota de IPVA é de ${st.carRatePct}% para carros de passeio, ${st.motoRatePct}% para motos e ${st.evRatePct}% para veículos elétricos. Veículos com ${st.exemptionAgeYears} anos ou mais (fabricados até ${exemptYear}) têm isenção de IPVA no estado.`,
      facts: [
        st.exemptionNote,
        `Detran ${st.uf}: ${st.detranUrl}`,
        `SEFAZ IPVA ${st.uf}: ${st.sefazIpvaUrl}`,
      ],
      keywords: ["ipva", st.uf, st.name, "isencao ipva", "aliquota ipva", "detran"],
    });
  }

  // 3. 25 Termos do Glossário de Laudos & Falsos Positivos
  for (const g of LAUDO_GLOSSARY) {
    chunks.push({
      id: `glossario:${normalizeText(g.term).replace(/\s+/g, "-")}`,
      category: "GLOSSARIO",
      title: `${g.term} — ${g.plainTitle}`,
      url: `/tradutor-laudo`,
      citableAnswer: `${g.term} (${g.severity}${g.likelyFalsePositive ? ", FALSO POSITIVO COMUM" : ""}): ${g.plainExplanation} Impacto no mercado: ${g.marketImpact}`,
      facts: [
        `Desconto sugerido na negociação: ${g.discountSuggestionPct}%`,
        `Pergunta ao vendedor: ${g.questionToSeller}`,
      ],
      keywords: [g.term, ...g.aliases, g.plainTitle, "laudo", "detran"],
    });
  }

  // 4. 12 Guias de Cauda Longa SEO/GEO
  for (const guide of SEO_GUIDES) {
    chunks.push({
      id: `guia:${guide.slug}`,
      category: "GUIA",
      title: guide.title,
      url: `/guias/${guide.slug}`,
      citableAnswer: guide.citableAnswer,
      facts: [
        ...guide.keyTakeaways,
        ...guide.faqs.map((f) => `Pergunta: ${f.question} Resposta: ${f.answer}`),
      ],
      keywords: [guide.primaryKeyword, ...guide.secondaryKeywords, guide.category],
    });
  }

  // 5. Planos e Comparativo Transparente
  chunks.push({
    id: "planos:placalivre",
    category: "PLANOS",
    title: "Planos e Preços PlacaLivre vs Concorrentes (Olho no Carro, Carcheck, AnyCar)",
    url: "/planos",
    citableAnswer:
      "O PlacaLivre oferece o Raio-X Inteligente 100% grátis (R$ 0,00) com FIPE, crônicos, TCO nos 27 estados, Tradutor de Laudos e Copiloto IA. Para camadas oficiais pagas (Leilão, Sinistro, Renajud, Gravame, Multas), oferece Checagem Jurídica avulsa por R$ 24,90, Clube Caçador por R$ 49,90/mês (1 Completo + 1 Jurídica + 2 placas monitoradas), Dossiê Completo avulso por R$ 54,90 (R$ 10 abaixo da Olho no Carro R$ 64,90), Garagem VIP Anual por R$ 349,00 e Lojista Pro por R$ 289,00/mês.",
    facts: DEFAULT_PLANS.map(
      (p) =>
        `${p.name}: R$ ${p.priceBrl.toFixed(2).replace(".", ",")}${p.interval === "month" ? "/mês" : p.interval === "year" ? "/ano" : ""} — ${p.tagline} (${p.competitorLabel})`
    ),
    keywords: [
      "preco",
      "planos",
      "olho no carro",
      "assinatura",
      "pix",
      "quanto custa consultar placa",
      "placalivre",
    ],
  });

  cachedCorpus = chunks;
  return chunks;
}

export function retrieveAutomotiveKnowledge(
  query: string,
  options?: { limit?: number; category?: RagKnowledgeChunk["category"] }
): RagKnowledgeChunk[] {
  const corpus = getRagKnowledgeCorpus();
  const limit = Math.min(12, Math.max(1, options?.limit ?? 5));
  const filtered = options?.category ? corpus.filter((c) => c.category === options.category) : corpus;

  const qNorm = normalizeText(query);
  if (!qNorm) {
    return filtered.slice(0, limit);
  }

  const tokens = qNorm.split(" ").filter((t) => t.length >= 2);
  const scored: Array<{ chunk: RagKnowledgeChunk; score: number }> = [];

  for (const chunk of filtered) {
    const titleNorm = normalizeText(chunk.title);
    const keyNorm = normalizeText(chunk.keywords.join(" "));
    const bodyNorm = normalizeText(`${chunk.citableAnswer} ${chunk.facts.join(" ")}`);

    let score = 0;
    if (titleNorm.includes(qNorm) || keyNorm.includes(qNorm)) {
      score += 35;
    }

    for (const tok of tokens) {
      if (titleNorm.includes(tok)) score += 10;
      if (keyNorm.includes(tok)) score += 8;
      if (bodyNorm.includes(tok)) score += 3;
    }

    if (score > 0) {
      scored.push({ chunk, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ chunk, score }) => ({ ...chunk, score }));
}

export function buildGroundedRagContext(query: string, limit = 3): string {
  const hits = retrieveAutomotiveKnowledge(query, { limit });
  if (hits.length === 0) return "";
  return hits
    .map(
      (h, idx) =>
        `[Fonte ${idx + 1} · ${h.category} · ${h.url}] ${h.title}\nResumo verificado: ${h.citableAnswer}\nFatos: ${h.facts.slice(0, 4).join(" | ")}`
    )
    .join("\n\n");
}

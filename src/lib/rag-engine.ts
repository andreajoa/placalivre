import { buscas } from "@/data/busca";
import { posts } from "@/data/blog";
import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { LAUDO_GLOSSARY } from "@/data/laudo-glossary";
import { expandModelYears } from "@/lib/seo-years";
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

  const chunks: RagKnowledgeChunk[] = posts.map(p=>({id:"blog:"+p.slug,category:"GUIA",url:"/blog/"+p.slug,title:p.title,citableAnswer:p.answer,facts:p.steps.flat(),keywords:p.keywords}));

  for(const b of buscas) chunks.push({id:"busca:"+b.slug,category:"GUIA",title:b.title,url:"/consultar/"+b.slug,citableAnswer:b.answer,facts:b.steps.flat(),keywords:[...b.keywords]});
  // 1. 36+ Modelos Brasileiros (problemas crônicos, peças, consumo INMETRO, FIPE, recalls)
  for (const m of BRAZIL_MODEL_CATALOG) {
    chunks.push({
      id: `modelo:${m.slug}`,
      category: "MODELO",
      title: `${m.brand} ${m.model} (${m.yearsRange}) — preço na Tabela FIPE oficial`,
      url: `/carro/${m.slug}`,
      citableAnswer: `O preço do ${m.brand} ${m.model} muda todo mês e depende da versão e do ano. O valor oficial (com código de autenticação) e o histórico real de 12 meses estão na Tabela FIPE oficial, em /carro/${m.slug}. O PlacaLivre não estima preço nem inventa defeitos.`,
      facts: [`Categoria: ${m.category}`, `Anos-modelo cobertos: ${m.yearsRange}`],
      keywords: [m.brand, m.model, m.slug.replace(/-/g, " "), m.category, "fipe", "preço"],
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
    title: "Planos e Preços PlacaLivre",
    url: "/planos",
    citableAnswer:
      "A consulta básica de placa e a FIPE são gratuitas. Confira os preços e a disponibilidade antes de contratar uma consulta em /planos.",
    facts: ["Uma consulta cadastral não comprova ausência de leilões ou restrições.", "Os serviços marcados como Em breve estão indisponíveis."],
    keywords: [
      "preco",
      "planos",
      "assinatura",
      "pix",
      "quanto custa consultar placa",
      "placalivre",
    ],
  });

  chunks.push({
    id:"sobre:placalivre",category:"GUIA",title:"Sobre o PlacaLivre e suas fontes",url:"/sobre",
    citableAnswer:"O PlacaLivre é um serviço privado brasileiro para consultar veículos pela placa e comparar anúncios com a Tabela FIPE. A consulta básica é gratuita e a consulta BIN é opcional.",
    facts:["A cobertura varia conforme a fonte. O cadastro não comprova ausência de restrições.", "Contato para dúvidas e correções: contato@placalivre.click"],
    keywords:["placalivre é confiável","sobre o placalivre","fontes dos dados","reputação"]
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

  const tokens = qNorm.split(" ").filter((t) => t.length >= 2 && !["de","da","do","na","no","qual","uma","como","para"].includes(t));
  const year = tokens.find(t => /^20[0-9]{2}$/.test(t));
  const scored: Array<{ chunk: RagKnowledgeChunk; score: number }> = [];

  for (const chunk of filtered) {
    const titleNorm = normalizeText(chunk.title);
    const keyNorm = normalizeText(chunk.keywords.join(" "));
    const bodyNorm = normalizeText(`${chunk.citableAnswer} ${chunk.facts.join(" ")}`);

    let score = titleNorm===qNorm?150:0;
    if (chunk.category==="MODELO") {
      const model=normalizeText(chunk.keywords[1]);
      if ((" "+qNorm+" ").includes(" "+model+" ")) score+=80;
      else if (model.split(" ").some(t=>tokens.includes(t))) score+=20;
      else if (!tokens.includes(normalizeText(chunk.keywords[0])) && tokens.some(t=>!["fipe","tabela","preco","valor","carro","ano"].includes(t))) continue;
    }
    if (titleNorm.includes(qNorm) || keyNorm.includes(qNorm)) {
      score += 35;
    }

    for (const tok of tokens) {
      if ((" "+titleNorm+" ").includes(" "+tok+" ")) score += 10;
      if ((" "+keyNorm+" ").includes(" "+tok+" ")) score += 8;
      if ((" "+bodyNorm+" ").includes(" "+tok+" ")) score += 3;
    }

    if (score > 0) {
      if (year && chunk.category==="MODELO") {
        const model=BRAZIL_MODEL_CATALOG.find(m=>chunk.url==="/carro/"+m.slug);
        if (!model || !expandModelYears(model.yearsRange).includes(Number(year))) continue;
        const nome=model.brand+" "+model.model+" "+year;
        scored.push({score,chunk:{...chunk,id:chunk.id+":"+year,url:chunk.url+"/"+year,title:"Tabela FIPE "+nome,
          citableAnswer:"Para consultar o preço do "+nome+", selecione a versão e o combustível. Confira o mês de referência e o histórico na página do modelo."}});
      } else scored.push({ chunk, score });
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

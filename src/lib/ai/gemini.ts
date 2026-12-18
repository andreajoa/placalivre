import { GoogleGenAI } from "@google/genai";
import { LAUDO_GLOSSARY, matchGlossaryTerms } from "@/data/laudo-glossary";
import { buildGroundedRagContext } from "@/lib/rag-engine";
import type {
  BasicVehicleData,
  HumanVerdictAI,
  MediumBureauData,
  RiskSignal,
  ShortBureauData,
} from "../providers/types";
import type { ChronicIssue } from "@/data/brazil-models";

export interface AiProviderStatus {
  cloudflareLlama: boolean;
  groqLlama: boolean;
  gemini: boolean;
  customOpenAi: boolean;
  activeTextProvider: string;
  activeVisionProvider: string;
}

export function getAiProvidersStatus(): AiProviderStatus {
  const cloudflareLlama = Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_API_TOKEN?.trim()
  );
  const groqLlama = Boolean(process.env.GROQ_API_KEY?.trim());
  const gemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const customOpenAi = Boolean(process.env.AI_BASE_URL?.trim() && process.env.AI_API_KEY?.trim());

  const activeTextProvider = cloudflareLlama
    ? `Cloudflare Workers AI (${process.env.CLOUDFLARE_TEXT_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast"})`
    : groqLlama
      ? `Groq (${process.env.GROQ_TEXT_MODEL || "llama-3.3-70b-versatile"})`
      : gemini
        ? `Google Gemini (${process.env.GEMINI_MODEL || "gemini-2.5-flash"})`
        : customOpenAi
          ? `OpenAI-Compatible (${process.env.AI_MODEL || "custom"})`
          : "Motor Determinístico Local (plugue Cloudflare/Groq/Gemini para IA generativa)";

  const activeVisionProvider = gemini
    ? `Google Gemini Vision (${process.env.GEMINI_MODEL || "gemini-2.5-flash"})`
    : cloudflareLlama
      ? `Cloudflare Vision (${process.env.CLOUDFLARE_VISION_MODEL || "@cf/meta/llama-3.2-11b-vision-instruct"})`
      : groqLlama
        ? `Groq Vision (${process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct"})`
        : "Leitura Assistida Local";

  return {
    cloudflareLlama,
    groqLlama,
    gemini,
    customOpenAi,
    activeTextProvider,
    activeVisionProvider,
  };
}

function safeJsonParse<T>(raw: string): T | null {
  try {
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    return JSON.parse(cleaned) as T;
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function callCloudflareWorkersAiText(systemPrompt: string, userPrompt: string, maxTokens = 1400): Promise<string | null> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !token) return null;

  const model = process.env.CLOUDFLARE_TEXT_MODEL?.trim() || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.2,
          max_tokens: maxTokens,
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: { response?: string; choices?: Array<{ message?: { content?: string } }> };
    };
    return json.result?.response || json.result?.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}

async function callCloudflareWorkersAiVision(
  prompt: string,
  imageBase64: string,
  mimeType: string
): Promise<string | null> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !token) return null;

  const model = process.env.CLOUDFLARE_VISION_MODEL?.trim() || "@cf/meta/llama-3.2-11b-vision-instruct";
  const cleanB64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
  const dataUrl = `data:${mimeType};base64,${cleanB64}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: dataUrl } },
              ],
            },
          ],
          max_tokens: 1000,
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: { response?: string; choices?: Array<{ message?: { content?: string } }> };
    };
    return json.result?.response || json.result?.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}

async function callOpenAiCompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  imageDataUrl?: string
): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    const userContent = imageDataUrl
      ? [
          { type: "text", text: userPrompt },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ]
      : userPrompt;

    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: imageDataUrl ? undefined : { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}

async function callGeminiTextOrVision(
  prompt: string,
  imageBase64?: string,
  mimeType?: string
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const ai = new GoogleGenAI({ apiKey });
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: prompt },
    ];
    if (imageBase64 && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: imageBase64.replace(/^data:[^;]+;base64,/, ""),
        },
      });
    }
    const res = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
      contents: [{ role: "user", parts }],
      config: { responseMimeType: "application/json" },
    });
    return res.text || null;
  } catch {
    return null;
  }
}

/**
 * Roteador Multi-IA Unificado (Ordem gratuita na nuvem):
 * Texto: Cloudflare Llama 3.3 70B -> Groq Llama 3.3 -> Google Gemini -> OpenAI-Compatible -> Motor Determinístico
 * Visão: Gemini Vision -> Cloudflare Llama 3.2 Vision -> Groq Llama 4 Scout Vision -> Fallback local
 */
async function runUnifiedAiJson<T>(input: {
  systemPrompt: string;
  userPrompt: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<{ data: T | null; provider: string | null }> {
  const hasImage = Boolean(input.imageBase64 && input.mimeType);

  if (!hasImage) {
    // 1) Cloudflare Workers AI — Llama 3.3 70B Instruct (grátis/nuvem Cloudflare)
    const cf = await callCloudflareWorkersAiText(input.systemPrompt, input.userPrompt);
    if (cf) {
      const parsed = safeJsonParse<T>(cf);
      if (parsed) return { data: parsed, provider: "CLOUDFLARE_LLAMA_3_3" };
    }

    // 2) Groq — Llama 3.3 70B Versatile (free tier ultra rápido)
    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (groqKey) {
      const groq = await callOpenAiCompatible(
        "https://api.groq.com/openai/v1",
        groqKey,
        process.env.GROQ_TEXT_MODEL?.trim() || "llama-3.3-70b-versatile",
        input.systemPrompt,
        input.userPrompt
      );
      if (groq) {
        const parsed = safeJsonParse<T>(groq);
        if (parsed) return { data: parsed, provider: "GROQ_LLAMA_3_3" };
      }
    }

    // 3) Google Gemini Flash
    const gem = await callGeminiTextOrVision(`${input.systemPrompt}\n\n${input.userPrompt}`);
    if (gem) {
      const parsed = safeJsonParse<T>(gem);
      if (parsed) return { data: parsed, provider: "GEMINI_AI" };
    }

    // 4) Custom OpenAI-compatible (ex.: OpenRouter / NexaCloud AI)
    if (process.env.AI_BASE_URL?.trim() && process.env.AI_API_KEY?.trim()) {
      const custom = await callOpenAiCompatible(
        process.env.AI_BASE_URL.trim(),
        process.env.AI_API_KEY.trim(),
        process.env.AI_MODEL?.trim() || "llama-3.3-70b-instruct",
        input.systemPrompt,
        input.userPrompt
      );
      if (custom) {
        const parsed = safeJsonParse<T>(custom);
        if (parsed) return { data: parsed, provider: "CUSTOM_AI" };
      }
    }

    return { data: null, provider: null };
  }

  // Modo Visão Multimodal (OCR placa, fotos de vistoria, imagem/PDF de laudo)
  const gemVision = await callGeminiTextOrVision(
    `${input.systemPrompt}\n\n${input.userPrompt}`,
    input.imageBase64,
    input.mimeType
  );
  if (gemVision) {
    const parsed = safeJsonParse<T>(gemVision);
    if (parsed) return { data: parsed, provider: "GEMINI_VISION" };
  }

  const cfVision = await callCloudflareWorkersAiVision(
    `${input.systemPrompt}\n\n${input.userPrompt}`,
    input.imageBase64!,
    input.mimeType!
  );
  if (cfVision) {
    const parsed = safeJsonParse<T>(cfVision);
    if (parsed) return { data: parsed, provider: "CLOUDFLARE_LLAMA_VISION" };
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    const cleanB64 = input.imageBase64!.replace(/^data:[^;]+;base64,/, "");
    const groqVision = await callOpenAiCompatible(
      "https://api.groq.com/openai/v1",
      groqKey,
      process.env.GROQ_VISION_MODEL?.trim() || "meta-llama/llama-4-scout-17b-16e-instruct",
      input.systemPrompt,
      input.userPrompt,
      `data:${input.mimeType};base64,${cleanB64}`
    );
    if (groqVision) {
      const parsed = safeJsonParse<T>(groqVision);
      if (parsed) return { data: parsed, provider: "GROQ_VISION" };
    }
  }

  return { data: null, provider: null };
}

export function buildDeterministicVerdict(input: {
  basic: BasicVehicleData;
  askingPriceBrl?: number;
  askingKm?: number;
  chronicIssues: ChronicIssue[];
  medium?: MediumBureauData;
  short?: ShortBureauData;
}): HumanVerdictAI {
  let score = 92;
  let discountPct = 0;
  const topRisks: HumanVerdictAI["topRisks"] = [];
  const falsePositiveWarnings: string[] = [];
  const questions: string[] = [];

  if (input.short?.theft.activeAlert) {
    score = 0;
    discountPct = 100;
    topRisks.push({
      title: "Alerta ativo de Roubo ou Furto",
      severity: "VERMELHO",
      explanation: "Nunca compre ou dê sinal — risco criminal e apreensão imediata.",
    });
  }

  if (input.short?.renajud.hasBlock) {
    score = Math.min(score, 18);
    discountPct = Math.max(discountPct, 40);
    topRisks.push({
      title: "Bloqueio Judicial Ativo (RENAJUD)",
      severity: "VERMELHO",
      explanation: input.short.renajud.plainNote,
    });
    questions.push("Qual o número do processo do Renajud e quando sai a ordem judicial de desbloqueio?");
  }

  if (input.medium?.kmTamperingAlert) {
    score = Math.min(score, 22);
    discountPct = Math.max(discountPct, 30);
    topRisks.push({
      title: "Forte indício de KM voltada (adulterada)",
      severity: "VERMELHO",
      explanation: "Há registro histórico com quilometragem maior do que a anunciada hoje.",
    });
    questions.push("Por que esse carro já registrou quilometragem mais alta em vistorias anteriores?");
  }

  if (input.medium?.sinistro.hasSinistro) {
    score = Math.min(score, 28);
    discountPct = Math.max(discountPct, 28);
    topRisks.push({
      title: `Sinistro registrado (${input.medium.sinistro.severity || "Seguradora"})`,
      severity: "VERMELHO",
      explanation: input.medium.sinistro.plainNote,
      impactBrl: Math.round(input.basic.fipeValueBrl * 0.28),
    });
    questions.push("Você tem fotos da ocorrência e o laudo CSV do Inmetro? Posso cotar seguro nesta placa antes?");
  }

  if (input.medium?.auction.hasAuction) {
    const isInsurance = input.medium.auction.category === "SEGURADORA";
    score -= isInsurance ? 38 : 22;
    discountPct = Math.max(discountPct, isInsurance ? 28 : 15);
    topRisks.push({
      title: `Passagem por Leilão (${input.medium.auction.category || "Registrado"})`,
      severity: isInsurance ? "VERMELHO" : "AMARELO",
      explanation: input.medium.auction.plainNote,
      impactBrl: Math.round(input.basic.fipeValueBrl * (isInsurance ? 0.25 : 0.15)),
    });
    questions.push("O preço já considera o desconto de leilão? Você tem as fotos originais do pátio?");
  }

  if (input.medium?.gravame.status === "ATIVO") {
    score -= 10;
    topRisks.push({
      title: "Financiamento ativo (Gravame)",
      severity: "AMARELO",
      explanation: input.medium.gravame.plainNote,
    });
    questions.push("Qual o saldo exato de quitação hoje no banco para eu pagar direto o boleto do banco?");
  } else if (input.medium?.gravame.status === "BAIXADO") {
    falsePositiveWarnings.push(
      "Gravame Baixado NÃO é problema: significa apenas que um financiamento antigo já foi 100% quitado."
    );
  }

  if (input.short && input.short.debts.totalDebtsBrl > 0) {
    score -= 8;
    topRisks.push({
      title: `Débitos e multas em aberto (R$ ${input.short.debts.totalDebtsBrl.toFixed(2).replace(".", ",")})`,
      severity: "AMARELO",
      explanation: input.short.debts.plainNote,
      impactBrl: Math.round(input.short.debts.totalDebtsBrl),
    });
    questions.push("As multas e débitos serão quitados antes da transferência ou descontados do preço?");
  }

  const highChronics = input.chronicIssues.filter((c) => c.severity === "ALTO");
  if (highChronics.length > 0) {
    score -= Math.min(12, highChronics.length * 6);
    topRisks.push({
      title: `Ponto crítico conhecido do modelo: ${highChronics[0].title}`,
      severity: "AMARELO",
      explanation: highChronics[0].plainExplanation,
    });
    questions.push(`Sobre o ponto crônico "${highChronics[0].title}": você tem nota fiscal da manutenção preventiva?`);
  }

  if (input.askingPriceBrl && input.basic.fipeValueBrl > 0) {
    const diffPct = ((input.askingPriceBrl - input.basic.fipeValueBrl) / input.basic.fipeValueBrl) * 100;
    if (diffPct > 8) {
      score -= 8;
      topRisks.push({
        title: `Preço pedido ${diffPct.toFixed(0)}% acima da FIPE`,
        severity: "AMARELO",
        explanation: `O vendedor pede R$ ${input.askingPriceBrl.toLocaleString("pt-BR")} contra FIPE de R$ ${input.basic.fipeValueBrl.toLocaleString("pt-BR")}.`,
        impactBrl: Math.round(input.askingPriceBrl - input.basic.fipeValueBrl),
      });
    } else if (diffPct < -22 && !input.medium?.auction.hasAuction) {
      score -= 12;
      topRisks.push({
        title: `Preço suspeitamente baixo (${Math.abs(diffPct).toFixed(0)}% abaixo da FIPE)`,
        severity: "AMARELO",
        explanation: "Preços muito abaixo da tabela costumam esconder leilão, sinistro, financiamento atrasado ou golpe do intermediário.",
      });
    }
  }

  if (questions.length < 3) {
    questions.push(
      "Você aceita levar o carro para uma vistoria cautelar presencial e passar scanner no mecânico antes do pagamento?",
      "As revisões têm nota fiscal e o veículo está no seu nome para emissão imediata da ATPV-e?"
    );
  }

  score = Math.max(0, Math.min(98, Math.round(score)));
  const signal: RiskSignal = score >= 75 ? "VERDE" : score >= 48 ? "AMARELO" : "VERMELHO";
  const fairPrice = Math.max(
    5000,
    Math.round(
      (input.basic.fipeValueBrl * (1 - discountPct / 100) - (input.short?.debts.totalDebtsBrl || 0)) / 100
    ) * 100
  );

  const headline =
    signal === "VERDE"
      ? "Sinal Verde: Histórico saudável e compra segura seguindo a vistoria física"
      : signal === "AMARELO"
        ? "Sinal Amarelo: Pontos importantes para checar e negociar desconto antes de fechar"
        : "Sinal Vermelho: Riscos graves detectados — não pague sinal antes de resolver";

  const plainSummary =
    signal === "VERDE"
      ? `O ${input.basic.brand} ${input.basic.model} ${input.basic.yearModel} não apresentou impedimentos graves nas camadas verificadas. Confira os pontos crônicos do modelo na vistoria presencial e confirme o alinhamento de preço frente à FIPE (R$ ${input.basic.fipeValueBrl.toLocaleString("pt-BR")}).`
      : signal === "AMARELO"
        ? `Encontramos alertas relevantes neste ${input.basic.brand} ${input.basic.model}. Ele não está automaticamente descartado, mas só vale a pena se você exigir comprovação documental e negociar o preço perto de R$ ${fairPrice.toLocaleString("pt-BR")}.`
        : `Atenção máxima: este veículo reúne alertas severos (bloqueio, sinistro, leilão de seguradora ou inconsistência grave). O risco financeiro e de revenda é muito alto.`;

  const negotiationScript =
    signal === "VERMELHO"
      ? `Olá! Fiz uma consulta completa da placa ${input.basic.plateMercosul} e apareceram pendências graves (${topRisks
          .slice(0, 2)
          .map((r) => r.title)
          .join(", ")}). Sem a regularização oficial e documentação completa comprovando a procedência, prefiro não avançar nesta negociação.`
      : `Olá! Gostei bastante do ${input.basic.brand} ${input.basic.model} ${input.basic.yearModel}. Puxei o histórico completo e comparei com a FIPE atual (R$ ${input.basic.fipeValueBrl.toLocaleString("pt-BR")})${
          topRisks.length > 0 ? ` considerando ${topRisks[0].title.toLowerCase()}` : ""
        }. Se a vistoria presencial e o mecânico confirmarem tudo certinho, consigo fechar à vista por R$ ${fairPrice.toLocaleString("pt-BR")}. Faz sentido para você?`;

  return {
    signal,
    score,
    headline,
    plainSummary,
    topRisks,
    falsePositiveWarnings,
    recommendedDiscountPct: discountPct,
    recommendedFairPriceBrl: fairPrice,
    questionsForSeller: questions.slice(0, 5),
    negotiationScript,
    generatedBy: "RULE_ENGINE",
  };
}

export async function generateHumanVerdict(input: {
  basic: BasicVehicleData;
  askingPriceBrl?: number;
  askingKm?: number;
  chronicIssues: ChronicIssue[];
  medium?: MediumBureauData;
  short?: ShortBureauData;
}): Promise<HumanVerdictAI> {
  const baseline = buildDeterministicVerdict(input);
  const ragContext = buildGroundedRagContext(
    `${input.basic.brand} ${input.basic.model} ${input.basic.uf} ${baseline.topRisks.map((r) => r.title).join(" ")}`,
    3
  );

  const aiOut = await runUnifiedAiJson<Partial<HumanVerdictAI>>({
    systemPrompt:
      "Você é um consultor automotivo brasileiro direto, honesto e acessível (zero jargão técnico). Use apenas fatos verificados do contexto RAG quando aplicável. Responda APENAS em JSON válido.",
    userPrompt: `Refine o veredito para ${input.basic.brand} ${input.basic.model} ${input.basic.yearModel} (FIPE R$ ${input.basic.fipeValueBrl}), mantendo score=${baseline.score} e signal=${baseline.signal}.
Retorne JSON com chaves: headline, plainSummary, questionsForSeller (array com 4 perguntas práticas), negotiationScript (mensagem pronta de WhatsApp).
Contexto verificado (RAG PlacaLivre):
${ragContext || "Sem contexto adicional"}
Dados da placa: ${JSON.stringify({
      askingPriceBrl: input.askingPriceBrl,
      askingKm: input.askingKm,
      topRisks: baseline.topRisks,
      fairPrice: baseline.recommendedFairPriceBrl,
      chronicIssues: input.chronicIssues.slice(0, 3).map((c) => c.title),
    })}`,
  });

  if (aiOut.data?.headline && aiOut.data?.plainSummary) {
    return {
      ...baseline,
      headline: aiOut.data.headline,
      plainSummary: aiOut.data.plainSummary,
      questionsForSeller:
        Array.isArray(aiOut.data.questionsForSeller) && aiOut.data.questionsForSeller.length > 0
          ? aiOut.data.questionsForSeller.slice(0, 5)
          : baseline.questionsForSeller,
      negotiationScript: aiOut.data.negotiationScript || baseline.negotiationScript,
      generatedBy: "GEMINI_AI",
    };
  }

  return baseline;
}

export interface TranslatedLaudoResult {
  riskSignal: RiskSignal;
  summary: string;
  items: Array<{
    originalTerm: string;
    plainTitle: string;
    severity: RiskSignal;
    likelyFalsePositive: boolean;
    explanation: string;
    actionStep: string;
    discountSuggestionPct: number;
  }>;
  falsePositivesCount: number;
  questionsToSeller: string[];
  generatedBy: "GEMINI_AI" | "GLOSSARY_ENGINE";
}

export async function translateLaudoContent(input: {
  text?: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<TranslatedLaudoResult> {
  const rawText = (input.text || "").trim();
  const matched = rawText ? matchGlossaryTerms(rawText) : [];

  if (rawText || input.imageBase64) {
    const ragContext = rawText ? buildGroundedRagContext(rawText.slice(0, 300), 4) : "";
    const aiOut = await runUnifiedAiJson<Omit<TranslatedLaudoResult, "falsePositivesCount" | "generatedBy">>({
      systemPrompt:
        "Você é especialista brasileiro em vistoria cautelar, Detran e tradução de laudos. Baseie suas definições no contexto RAG verificado abaixo. Responda APENAS JSON válido.",
      userPrompt: `Traduza TODOS os termos técnicos para português simples. Sinalize FALSOS POSITIVOS comuns (ex: Gravame Baixado, Chassi Construtivo vs Remarcado, Repintura superficial).
Contexto verificado (RAG PlacaLivre):
${ragContext || "Glossário padrão Detran Brasil"}
Formato JSON: {"riskSignal":"VERDE"|"AMARELO"|"VERMELHO","summary":"","items":[{"originalTerm":"","plainTitle":"","severity":"VERDE"|"AMARELO"|"VERMELHO","likelyFalsePositive":false,"explanation":"","actionStep":"","discountSuggestionPct":0}],"questionsToSeller":[""]}
Texto: ${rawText.slice(0, 7500)}`,
      imageBase64: input.imageBase64,
      mimeType: input.mimeType,
    });

    if (aiOut.data?.items && Array.isArray(aiOut.data.items) && aiOut.data.items.length > 0) {
      return {
        ...aiOut.data,
        falsePositivesCount: aiOut.data.items.filter((i) => i.likelyFalsePositive).length,
        generatedBy: "GEMINI_AI",
      };
    }
  }

  const effectiveMatches =
    matched.length > 0
      ? matched
      : LAUDO_GLOSSARY.filter((g) => g.term === "GRAVAME BAIXADO" || g.term === "REPINTURA SUPERFICIAL");

  const hasRed = effectiveMatches.some((m) => m.severity === "VERMELHO" && !m.likelyFalsePositive);
  const hasYellow = effectiveMatches.some((m) => m.severity === "AMARELO");
  const riskSignal: RiskSignal =
    matched.length === 0 ? "VERDE" : hasRed ? "VERMELHO" : hasYellow ? "AMARELO" : "VERDE";

  const items =
    matched.length > 0
      ? matched.map((m) => ({
          originalTerm: m.term,
          plainTitle: m.plainTitle,
          severity: m.severity,
          likelyFalsePositive: Boolean(m.likelyFalsePositive),
          explanation: `${m.plainExplanation} ${m.marketImpact}`,
          actionStep: m.questionToSeller,
          discountSuggestionPct: m.discountSuggestionPct,
        }))
      : [
          {
            originalTerm: "Nenhuma restrição crítica localizada no texto",
            plainTitle: "Texto sem termos de bloqueio grave (Renajud, Leilão, Grande/Média Monta ou Roubo)",
            severity: "VERDE" as RiskSignal,
            likelyFalsePositive: false,
            explanation:
              "Não encontramos palavras de alerta grave no trecho colado. Se você tiver o PDF completo ou print do laudo, cole mais linhas ou confira os itens no Detran.",
            actionStep: "Confirme presencialmente chassi, motor e faça o checklist do Copiloto de Vistoria.",
            discountSuggestionPct: 0,
          },
        ];

  return {
    riskSignal,
    summary:
      matched.length > 0
        ? `Identificamos ${matched.length} termo(s) técnico(s) no seu laudo e traduzimos o impacto real no preço, seguro e transferência.`
        : "Nenhum termo crítico de bloqueio ou sinistro foi detectado no texto enviado.",
    items,
    falsePositivesCount: items.filter((i) => i.likelyFalsePositive).length,
    questionsToSeller: items.map((i) => i.actionStep).slice(0, 5),
    generatedBy: "GLOSSARY_ENGINE",
  };
}

export async function extractPlateFromImage(imageBase64: string, mimeType: string): Promise<{
  plate: string | null;
  confidence: string;
  note: string;
}> {
  const aiOut = await runUnifiedAiJson<{ plate: string | null; confidence: string; note: string }>({
    systemPrompt: "Você lê placas brasileiras (Mercosul ABC1D23 ou antiga ABC1234) em imagens. Responda APENAS JSON.",
    userPrompt: 'Retorne JSON: {"plate": "ABC1D23" ou null, "confidence": "ALTA"|"MEDIA"|"BAIXA", "note": "breve observacao"}',
    imageBase64,
    mimeType,
  });

  if (aiOut.data) return aiOut.data;

  return {
    plate: null,
    confidence: "OFFLINE",
    note: "Configure CLOUDFLARE_API_TOKEN (Llama Vision), GROQ_API_KEY ou GEMINI_API_KEY para leitura automática por câmera, ou digite os 7 caracteres acima.",
  };
}

export async function analyzeInspectionPhoto(input: {
  imageBase64: string;
  mimeType: string;
  areaLabel: string;
  vehicleLabel: string;
}): Promise<{
  status: RiskSignal;
  findings: string[];
  estimatedRepairBrl: number;
  advice: string;
}> {
  const aiOut = await runUnifiedAiJson<{
    status: RiskSignal;
    findings: string[];
    estimatedRepairBrl: number;
    advice: string;
  }>({
    systemPrompt: "Você é vistoriador cautelar brasileiro experiente. Responda APENAS JSON válido.",
    userPrompt: `Analise "${input.areaLabel}" de um ${input.vehicleLabel}. Aponte sinais de risco (luzes painel, desgaste incompatível com KM, repintura, desalinhamento, pneu TWI, ferrugem, vazamento).
Retorne JSON: {"status":"VERDE"|"AMARELO"|"VERMELHO","findings":[""],"estimatedRepairBrl":0,"advice":""}`,
    imageBase64: input.imageBase64,
    mimeType: input.mimeType,
  });

  if (aiOut.data?.status && Array.isArray(aiOut.data.findings)) return aiOut.data;

  return {
    status: "AMARELO",
    findings: [
      `Foto registrada para "${input.areaLabel}" do ${input.vehicleLabel}.`,
      "Inspecione alinhamento de frestas, diferença de cor na pintura sob luz natural e sinais de parafuso mexido.",
    ],
    estimatedRepairBrl: 0,
    advice: "Plugue Cloudflare Workers AI (Llama 3.2 Vision), Groq ou Gemini nas variáveis de ambiente para análise visual automática.",
  };
}

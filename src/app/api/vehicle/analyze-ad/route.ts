import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { findVehicleProfile } from "@/data/brazil-models";
import { isValidPlate, normalizePlate } from "@/lib/plate";

const analyzeSchema = z.object({
  url: z.string().max(1000).optional(),
  pastedText: z.string().max(10000).optional(),
  uf: z.string().length(2).optional(),
});

function extractDetailsFromText(raw: string) {
  const plateMatch = raw.toUpperCase().match(/\b([A-Z]{3}[- ]?[0-9][A-Z0-9][0-9]{2})\b/);
  const plate = plateMatch ? normalizePlate(plateMatch[1]) : undefined;

  const priceMatch = raw.match(/R\$\s*([\d.]{4,10})(?:,\d{2})?/i);
  const askingPriceBrl = priceMatch
    ? Number.parseInt(priceMatch[1].replace(/\./g, ""), 10)
    : undefined;

  const kmMatch = raw.match(/([\d.]{3,7})\s*(?:km|quil[oô]metros)/i);
  const askingKm = kmMatch ? Number.parseInt(kmMatch[1].replace(/\./g, ""), 10) : undefined;

  const yearMatch = raw.match(/\b(20[0-2][0-9]|199[5-9])\b/);
  const yearModel = yearMatch ? Number.parseInt(yearMatch[1], 10) : 2021;

  const profile = findVehicleProfile(raw, raw);

  return {
    plate: plate && isValidPlate(plate) ? plate : undefined,
    askingPriceBrl,
    askingKm,
    yearModel,
    profile,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = analyzeSchema.safeParse(body);
    if (!parsed.success || (!parsed.data.url && !parsed.data.pastedText)) {
      return NextResponse.json(
        { error: "Cole o link do anúncio (OLX, Webmotors, ML, iCarros) ou o texto do anúncio." },
        { status: 400 }
      );
    }

    let combinedText = parsed.data.pastedText || "";
    let fetchedFromUrl = false;
    let portalBlockedNotice: string | undefined;

    if (parsed.data.url) {
      combinedText = `${parsed.data.url}\n${combinedText}`;
      try {
        const parsedUrl = new URL(parsed.data.url);
        if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 4500);
          const res = await fetch(parsedUrl.toString(), {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; PlacaLivreBot/1.0)" },
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (res.ok) {
            const html = await res.text();
            const title = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || "";
            const desc =
              html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
              html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
              "";
            if (title || desc) {
              combinedText = `${title}\n${desc}\n${combinedText}`;
              fetchedFromUrl = true;
            }
          } else {
            portalBlockedNotice =
              "Este portal bloqueou leitura automática por anti-bot; analisamos pela URL e texto colado (você pode colar a descrição completa abaixo para maior precisão).";
          }
        }
      } catch {
        portalBlockedNotice =
          "Não foi possível abrir o link diretamente; extraímos os dados da URL/texto informado.";
      }
    }

    const extracted = extractDetailsFromText(combinedText);
    const profile = extracted.profile;
    // Preço x FIPE só com o valor OFICIAL do mês: o usuário confere na aba Tabela FIPE.
    const askingPrice = extracted.askingPriceBrl;
    const alerts: Array<{ severity: "VERDE" | "AMARELO" | "VERMELHO"; title: string; detail: string }> = [];
    if (askingPrice) {
      alerts.push({
        severity: "AMARELO",
        title: `Preço pedido: R$ ${askingPrice.toLocaleString("pt-BR")}`,
        detail:
          "Compare com o valor oficial da Tabela FIPE do mês (aba Tabela FIPE oficial). Muito abaixo da tabela costuma esconder leilão, sinistro, dívida ou golpe.",
      });
    }

    const expectedMaxKm = Math.max(15000, (new Date().getFullYear() - extracted.yearModel + 1) * 18000);
    if (extracted.askingKm) {
      if (extracted.askingKm > expectedMaxKm * 1.4) {
        alerts.push({
          severity: "AMARELO",
          title: `Quilometragem alta para o ano (${extracted.askingKm.toLocaleString("pt-BR")} km)`,
          detail: "Verifique desgaste de suspensão, embreagem/óleo de câmbio e se rodou em aplicativo ou estrada.",
        });
      } else if (extracted.askingKm < (new Date().getFullYear() - extracted.yearModel) * 4500 && extracted.yearModel <= 2021) {
        alerts.push({
          severity: "AMARELO",
          title: `KM muito baixa para o ano (${extracted.askingKm.toLocaleString("pt-BR")} km) — confira procedência`,
          detail: "Peça manual carimbado e puxe o Dossiê Completo para confirmar que o hodômetro nunca foi voltado.",
        });
      }
    }

    if (/repass|sem garantia|no estado|leil[aã]o|sinistr|recuperad|abaixo da fipe/i.test(combinedText)) {
      alerts.push({
        severity: "VERMELHO",
        title: "Palavras de alto risco detectadas no texto do anúncio",
        detail: "Termos como 'repasse', 'no estado', 'recuperado' ou 'sem garantia' quase sempre indicam leilão, sinistro ou defeito mecânico caro.",
      });
    }

    return NextResponse.json({
      fetchedFromUrl,
      portalBlockedNotice,
      extracted: {
        plate: extracted.plate || null,
        brand: profile?.brand || "Modelo não identificado automaticamente",
        model: profile?.model || "Informe a placa ou modelo",
        slug: profile?.slug || null,
        yearModel: extracted.yearModel,
        askingPriceBrl: askingPrice || null,
        askingKm: extracted.askingKm || null,
      },
      alerts,
    });
  } catch {
    return NextResponse.json({ error: "Erro ao analisar anúncio." }, { status: 500 });
  }
}

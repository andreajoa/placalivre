import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Tradutor de Laudo Cautelar e Detran Grátis — Detector de Falso Positivo",
  description:
    "Cole o texto ou envie print do seu laudo cautelar, Detran ou Olho no Carro e traduza termos como Gravame Baixado, Chassi Remarcado, Renajud e Média Monta para português claro.",
  alternates: { canonical: `${base}/tradutor-laudo` },
  openGraph: {
    title: "Tradutor de Laudos PDF e Cautelar Grátis · PlacaLivre",
    description:
      "Descubra quais apontamentos do laudo são falsos positivos e quanto descontar na negociação.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function TradutorLaudoLayout({ children }: { children: React.ReactNode }) {
  return children;
}

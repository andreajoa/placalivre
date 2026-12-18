import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Consultar Débitos do Veículo e Emitir CRLV Digital (CRLV-e) Grátis — 27 Estados",
  description:
    "Consulte IPVA, multas e licenciamento nos 27 Detrans e SEFAZ do Brasil e emita o CRLV Digital (CRLV-e) oficial grátis pela Carteira Digital de Trânsito (CDT) sem pagar despachante.",
  alternates: { canonical: `${base}/crlv-debitos` },
  openGraph: {
    title: "Débitos do Veículo e Emissão do CRLV Digital Grátis · PlacaLivre",
    description:
      "Atalho direto para os 27 Detrans, SEFAZ, SNE (40% de desconto em multas) e emissão gratuita do CRLV-e.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function CrlvDebitosLayout({ children }: { children: React.ReactNode }) {
  return children;
}

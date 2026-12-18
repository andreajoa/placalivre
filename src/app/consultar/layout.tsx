import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Consultar Placa Grátis, Chassi (VIN), Link OLX/Webmotors e Modelo",
  description:
    "Puxe qualquer placa Mercosul ou antiga grátis: Tabela FIPE, problemas crônicos, consumo INMETRO, IPVA nos 27 estados, análise de link OLX/Webmotors e dossiê de leilão e sinistro.",
  alternates: { canonical: `${base}/consultar` },
  openGraph: {
    title: "Central de Consulta Veicular Grátis · PlacaLivre",
    description:
      "Consulte placa, leia placa por foto (OCR), analise anúncio OLX/Webmotors e decodifique chassi VIN grátis.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function ConsultarLayout({ children }: { children: React.ReactNode }) {
  return children;
}

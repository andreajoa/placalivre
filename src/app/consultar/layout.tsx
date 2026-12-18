import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.click").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Consultar Placa Grátis, Chassi (VIN), Link OLX/Webmotors e Modelo",
  description:
    "Como consultar a placa de um carro grátis? Digite a placa Mercosul ou antiga e confira marca, modelo e ano. Pesquise a FIPE por versão.",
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

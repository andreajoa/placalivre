import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.click").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Vistoria de carro usado grátis com checklist e fotos",
  description:
    "Organize a vistoria de um carro usado com uma lista de verificação e análise de fotos.",
  alternates: { canonical: `${base}/copiloto-vistoria` },
  openGraph: {
    title: "Copiloto de Vistoria Grátis · PlacaLivre",
    description:
      "Leve no celular na hora de ver o carro usado e gere sua proposta de desconto pronta.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function CopilotoLayout({ children }: { children: React.ReactNode }) {
  return children;
}

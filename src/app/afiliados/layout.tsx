import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Programa de Afiliados & Indique e Ganhe (20% Recorrente) · PlacaLivre",
  description:
    "Ganhe 20% recorrente indicando o PlacaLivre com seu link e cupom de 10% OFF. Cadastre sua chave Pix ou conecte a Stripe e acompanhe cada venda e data de depósito ao vivo.",
  alternates: { canonical: "https://placalivre.nexaclouds.online/afiliados" },
};

export default function AfiliadosLayout({ children }: { children: React.ReactNode }) {
  return children;
}

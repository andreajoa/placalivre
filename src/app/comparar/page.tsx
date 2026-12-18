"use client";

import { FipeOficialConsulta } from "@/components/FipeOficialConsulta";

export default function CompararPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Comparar carros pela Tabela FIPE oficial
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          Escolha até 3 carros e veja, lado a lado, o preço oficial do mês e quanto cada um mudou de valor nos últimos 12
          meses — tudo direto da FIPE.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <FipeOficialConsulta title="Carro 1" />
        <FipeOficialConsulta title="Carro 2" />
        <FipeOficialConsulta title="Carro 3" />
      </div>
    </div>
  );
}

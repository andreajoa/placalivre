"use client";

import { useState } from "react";

const tipos = [
  ["Administrativa", "Confira no Detran o motivo do bloqueio e quais documentos são necessários para regularizar o veículo."],
  ["Judicial", "Identifique o órgão que determinou a restrição e confirme com ele quais operações estão bloqueadas."],
  ["Financeira", "Peça ao proprietário que confirme a situação com a instituição financeira e confira se a baixa do gravame já consta no Detran."],
  ["Circulação", "Confirme com o órgão responsável se o veículo pode circular antes de sair com ele."],
] as const;

export function Indicadores() {
  const [marcas, setMarcas] = useState<Record<string, string>>({});
  const conferidos = tipos.filter(([nome]) => marcas[nome]).length;
  const alertas = tipos.filter(([nome]) => marcas[nome] === "sim");
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Entenda o resultado da Senatran</h2>
        <button type="button" className="text-sm font-semibold text-emerald-800 underline disabled:text-slate-500" disabled={!conferidos} onClick={() => setMarcas({})}>Limpar marcações</button>
      </div>
      <p className="mb-3 mt-2 text-sm leading-relaxed text-slate-600">
        Marque apenas o que viu na consulta oficial. Se faltar informação, deixe “Não conferi”. As respostas ficam nesta página e somem ao recarregar.
      </p>
      {tipos.map(([nome]) => (
        <label key={nome} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 py-3 text-sm font-semibold">
          {nome}
          <select value={marcas[nome] || ""} onChange={e => setMarcas({ ...marcas, [nome]: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 sm:w-52">
            <option value="">Não conferi</option>
            <option value="sim">Consta restrição</option>
            <option value="nao">Não consta</option>
          </select>
        </label>
      ))}
      <div aria-live="polite" className={alertas.length ? "space-y-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-950" : "space-y-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-700"}>
        <p className="font-bold">Sua conferência · {conferidos} de {tipos.length} itens preenchidos</p>
        {alertas.map(([nome, orientacao]) => <p key={nome}><strong>{nome}.</strong> {orientacao}</p>)}
        {conferidos < tipos.length && <p>Ainda falta conferir {tipos.filter(([nome]) => !marcas[nome]).map(([nome]) => nome.toLowerCase()).join(", ")}.</p>}
        {conferidos === tipos.length && !alertas.length && <p>Você marcou “Não consta” nos quatro itens. Confirme se a consulta oficial está atualizada antes de fechar negócio.</p>}
        <p className="text-xs">Este resumo reflete suas marcações e não vale como certidão.</p>
      </div>
    </section>
  );
}

"use client";

import { useRef, useState } from "react";

interface Resultado {
  placa: string;
  pendencias: number;
  registros: {tipo: string; status: string}[];
}

export function TesteRestricoes({ configurada }: { configurada: boolean }) {
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const enviando = useRef(false);

  return <section className="space-y-3 rounded-xl border border-slate-200 p-4 text-sm">
    <h3 className="font-bold">Situação e restrições · teste privado</h3>
    <p>O serviço de R$ 0,05 da API Placas ainda está em preparação. A Placadata usa saldo próprio e anuncia R$ 1,90 pela consulta completa. Confirme a tarifa e a autorização de uso da placa antes de testar.</p>
    {!configurada ? <p>Para testar, configure o segredo PLACADATA_API_KEY na Cloudflare. <a className="font-bold underline" target="_blank" rel="noreferrer" href="https://app.placadata.com/cadastro">Cadastro na Placadata ↗</a></p> :
    <form className="flex flex-wrap items-end gap-3" onSubmit={async e => {
      e.preventDefault();
      if (enviando.current) return;
      const placa = String(new FormData(e.currentTarget).get("placa")).trim().toUpperCase();
      if (!window.confirm("Enviar a placa " + placa + " à Placadata para uma consulta com custo anunciado de R$ 1,90?")) return;
      enviando.current = true;
      setOcupado(true);
      setResultado(null);
      setAviso("");
      try {
        const r = await fetch("/api/dashboard/restricoes", {
          method: "POST", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({ placa, confirmarCentavos: 190 }),
        });
        const data = await r.json();
        if (r.ok && Array.isArray(data.registros)) setResultado(data);
        else setAviso(data.error || "Não foi possível confirmar a consulta. Confira o extrato.");
      } catch {
        setAviso("Falha de comunicação. Confira o extrato da Placadata antes de tentar de novo.");
      } finally {
        enviando.current = false;
        setOcupado(false);
      }
    }}>
      <label className="grid gap-1">Placa autorizada
        <input name="placa" required autoComplete="off" maxLength={8} disabled={ocupado} onChange={()=>{setResultado(null);setAviso("");}}
          pattern="[A-Za-z]{3}-?[0-9][A-Za-z0-9][0-9]{2}" className="rounded-lg border p-2 uppercase" />
      </label>
      <button type="submit" disabled={ocupado} className="rounded-lg bg-slate-950 p-2 font-bold text-white disabled:opacity-60">{ocupado ? "Consultando…" : "Testar por R$ 1,90"}</button>
    </form>}
    {aviso && <p role="alert">{aviso}</p>}
    {resultado && <div role="status">
      <p className="font-bold">Placadata · {resultado.placa} · Pendências informadas pela fonte – {resultado.pendencias}</p>
      {resultado.registros.map((i,n) => <p key={n}>{i.tipo} · {i.status}</p>)}
      <p>Os dados podem estar desatualizados. Confirme a situação na Senatran.</p>
    </div>}
  </section>;
}

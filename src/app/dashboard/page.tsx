import { redirect, notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getPanelUser, isOwner } from "@/lib/panel";
import Panel from "./Panel";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index:false, follow:false } };

export default async function Dashboard({searchParams}:{searchParams:Promise<{erro?:string}>}) {
  const user=await getSessionUser();
  if (!user) redirect("/minha-conta");
  if (!isOwner(user)) notFound();
  if (await getPanelUser()) return <Panel/>;
  const {erro}=await searchParams;
  return <main className="mx-auto my-20 max-w-md rounded-2xl border bg-white p-8 text-slate-900 shadow-sm">
    <h1 className="mb-4 text-2xl font-bold">Painel privado</h1>
    <form method="post" action="/api/dashboard/desbloquear">
      <label className="font-medium">Senha do painel
        <input className="my-3 block w-full rounded-lg border p-3" type="password" name="password" autoComplete="current-password" required maxLength={64}/>
      </label>
      {erro && <p role="alert" className="mb-3 text-red-800">{erro==="limite"?"Aguarde 15 minutos antes de tentar novamente.":"Não foi possível desbloquear o painel."}</p>}
      <button className="w-full rounded-lg bg-emerald-700 p-3 font-bold text-white">Desbloquear por 1 hora</button>
    </form>
  </main>;
}

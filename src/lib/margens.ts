import type { StoredOrder, StoredReport } from "./store";
type Consulta = Pick<StoredReport,"isDemoBureau"|"tier"|"createdAt"|"apiCostBrl"|"userId">;
type Venda = Pick<StoredOrder,"status"|"createdAt"|"amountBrl"|"stripeFeeBrl"|"affiliateCommissionBrl">;
const data = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit"});
const cent = (n:number) => Math.round(n*100);
export function resumo(vendas:Venda[], consultas:Consulta[], admin?:string, agora=new Date()){
  const mes=data.format(agora);
  return [mes,mes.slice(0,4)].map(periodo=>{
    const pedidos=vendas.filter(v=>["PAID","FULFILLED"].includes(v.status) && data.format(new Date(v.createdAt)).startsWith(periodo));
    const laudos=consultas.filter(c=>!c.isDemoBureau && data.format(new Date(c.createdAt)).startsWith(periodo));
    const receita=pedidos.reduce((s,v)=>s+cent(v.amountBrl),0);
    const taxas=pedidos.reduce((s,v)=>s+cent(v.stripeFeeBrl||0)+cent(v.affiliateCommissionBrl||0),0);
    const custo=laudos.reduce((s,c)=>s+cent(c.apiCostBrl),0);
    const internos=laudos.filter(c=>admin && c.userId===admin);
    return {periodo,vendas:pedidos.length,consultas:laudos.length,internas:internos.length,
      gratis:laudos.filter(c=>c.tier==="FREE_XRAY" && (!admin || c.userId!==admin)).length,
      receita:receita/100,taxas:taxas/100,custo:custo/100,margem:(receita-taxas-custo)/100};
  });
}

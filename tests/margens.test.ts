import { expect, it } from "vitest";
import { resumo } from "@/lib/margens";
import { retrieveAutomotiveKnowledge } from "@/lib/rag-engine";

it("considera apenas vendas pagas, inclui custo interno e fecha no horário do Brasil",()=>{
 const createdAt="2026-12-18T12:00:00Z";
 const venda={createdAt,status:"FULFILLED",amountBrl:9.9,stripeFeeBrl:0.12};
 const c={createdAt,tier:"FREE_XRAY",isDemoBureau:false,apiCostBrl:0.03};
 const [mes,ano]=resumo([venda,{...venda,status:"PENDING"},{...venda,createdAt:"2026-12-01T01:00:00Z"}],[c,{...c,userId:"a"},{...c,isDemoBureau:true}],"a",new Date(createdAt));
 expect(mes).toMatchObject({receita:9.9,gratis:1,internas:1,margem:9.72});
 expect(ano).toMatchObject({vendas:2,receita:19.8,margem:19.5});
});
it("localiza o ano-modelo pedido",()=>{
 expect(retrieveAutomotiveKnowledge("qual o preço do onix 2024 na tabela fipe")[0].url).toBe("/carro/chevrolet-onix/2024");
});

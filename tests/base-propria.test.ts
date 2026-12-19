import { it, beforeEach, expect, vi } from "vitest";
import { GET } from "@/app/api/v1/saldo/route";
import { POST } from "@/app/api/dashboard/base-propria/route";
const {painel,acao}=vi.hoisted(()=>({painel:vi.fn(),acao:vi.fn()}));
vi.mock("@/lib/panel",()=>({getPanelUser:painel}));
vi.mock("@/lib/commerce",()=>({commercial:acao,digest:()=>"hash"}));
beforeEach(()=>{vi.resetAllMocks();});
const origem="https://placalivre.click";
const consulta=(placa:string)=>POST(new Request(origem,{method:"POST",headers:{origin:origem},body:JSON.stringify({placa})}));
const saldo=()=>GET(new Request(origem,{headers:{Authorization:"Bearer pl_"+"a".repeat(64)}}));
it("protege o painel e valida a placa antes da leitura",async()=>{
  expect((await consulta("ABC1234")).status).toBe(403);
  painel.mockResolvedValue({role:"ADMIN"});
  expect((await consulta("ABC12345")).status).toBe(400);
  expect(acao).not.toHaveBeenCalled();
});
it("uma falha no índice termina sem chamar fonte paga",async()=>{
  painel.mockResolvedValue({role:"ADMIN"});
  acao.mockRejectedValue(new Error());
  expect((await consulta("ABC1234")).status).toBe(503);
  expect(acao).toHaveBeenCalledTimes(1);
  expect(acao).toHaveBeenCalledWith("verificar-base",{mercosul:"ABC1C34",antiga:"ABC1234"});
});
it("mostra só o saldo de comparações do usuário autenticado, sem debitar",async()=>{
  expect((await GET(new Request(origem))).status).toBe(401);
  acao.mockResolvedValueOnce({user:"u"}).mockResolvedValueOnce({credits:[{product:"revendas",units:10},{product:"api",units:998}]});
  const resposta=await saldo();
  expect(await resposta.json()).toEqual({comparacoesDisponiveis:998,creditosConsumidos:0});
  expect(resposta.headers.get("Cache-Control")).toContain("no-store");
  expect(acao.mock.calls).toEqual([["identify",{digest:"hash"}],["status",{user:"u"}]]);
});
it("distingue um token inválido de um saldo indisponível",async()=>{
  acao.mockResolvedValueOnce({user:null}).mockRejectedValueOnce(new Error());
  expect((await saldo()).status).toBe(401);
  expect((await saldo()).status).toBe(503);
});

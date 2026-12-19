import {afterEach,expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {POST as ad} from "@/app/api/vehicle/analyze-ad/route";
import {GET as fipe} from "@/app/api/vehicle/fipe-oficial/route";
import {extractPlateFromImage,translateLaudoContent} from "@/lib/ai/gemini";

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs()});
it("resolve preço e histórico mesmo sem a tabela de referência direta",async()=>{
  vi.stubGlobal("fetch",vi.fn(async (url:string)=>{
    if(url.includes("veiculos.fipe.org.br"))throw Error("indisponível");
    const data={modelYear:2024,codeFipe:"005534-4",fuel:"Flex",brand:"VW",model:"Polo"};
    return Response.json(url.endsWith("/history")?{...data,priceHistory:[
      {reference:"340",month:"dezembro de 2026",price:"R$ 77.585,00"},
      {reference:"338",month:"outubro de 2026",price:"R$ 78.127,00"}
    ]}:{...data,price:"R$ 77.585,00",referenceMonth:"dezembro de 2026"});
  }));
  const r=await fipe(new NextRequest("https://placalivre.click/api/vehicle/fipe-oficial?tipo=carros&marca=59&modelo=10108&ano=2024-5"));
  expect(r.status).toBe(200);
  const data=await r.json();
  expect(data.atual.valueBrl).toBe(77585);
  expect(data.historico.map((x:{valueBrl:number})=>x.valueBrl)).toEqual([78127,77585]);
});
it.each([["TSI 2024",null],["EXL 2020 placa ABC1D23","ABC1D23"],["TSI 2024 placa TSI2024","TSI2024"],["ABC-1234","ABC1234"]])("lê placa sem confundir versão e ano %s",async(text,expected)=>{
 const r=await ad(new NextRequest("https://placalivre.click/api/vehicle/analyze-ad",{method:"POST",body:JSON.stringify({pastedText:"Volkswagen Polo "+text+", R$ 75.000,00 com 42.000 km."})}));
 expect((await r.json()).extracted).toMatchObject({plate:expected,askingKm:42000,askingPriceBrl:75000});
});
it("não atribui monta ou colisão a texto sobre pintura",async()=>{
 const r=await translateLaudoContent({text:"Pintura reparada na porta dianteira esquerda. Não foram observados danos estruturais."});
 expect(r.items.map(i=>i.originalTerm)).toEqual(["PINTURA REPARADA"]);
 expect(JSON.stringify(r)).not.toMatch(/monta|batida|colisão/i);
});
it("não trata negativa como restrição ativa e não dá sinal verde sem dados",async()=>{
 const result=await translateLaudoContent({text:"RENAJUD: nada consta. Sem gravame ativo."});
 expect(result.items).toHaveLength(0);
 expect(result.riskSignal).toBe("AMARELO");
 expect((await translateLaudoContent({text:"GRAVAME ATIVO"})).items.length).toBeGreaterThan(0);
});

it("lê câmera pela integração de visão e aceita resposta em choices",async()=>{
 vi.stubEnv("GEMINI_API_KEY","");
 vi.stubEnv("CLOUDFLARE_ACCOUNT_ID","account");
 vi.stubEnv("CLOUDFLARE_API_TOKEN","mock");
 const request=vi.fn(async()=>Response.json({result:{choices:[{message:{content:JSON.stringify({plate:"BRA2E19",confidence:"ALTA",note:""})}}]}}));
 vi.stubGlobal("fetch",request);
 expect((await extractPlateFromImage("mock","image/png")).plate).toBe("BRA2E19");
 expect(request).toHaveBeenCalledTimes(1);
});

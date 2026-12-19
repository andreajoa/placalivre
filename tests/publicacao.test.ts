import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/ajuda/route";
import { pages } from "@/lib/ajuda";
import { getRagKnowledgeCorpus } from "@/lib/rag-engine";
import { servicos } from "@/data/servicos";
import { DEFAULT_PLANS } from "@/data/plans-pricing";
import sitemap from "@/app/sitemap";

const technical = /\b(?:IA|AI|Gemini|Llama|ChatGPT|OpenAI|inteligência artificial)\b/i;
it("publica fontes, catálogo e materiais de busca com linguagem voltada ao comprador",()=>{
  const urls=sitemap().map(x=>x.url);
  for(const path of ["/sobre","/servicos"])expect(urls).toContain("https://placalivre.click"+path);
  const data=[pages,getRagKnowledgeCorpus(),servicos,DEFAULT_PLANS];
  expect(technical.test(JSON.stringify(data))).toBe(false);
  for(const name of ["llms","llms-full"]){
    const doc=readFileSync("public/"+name+".txt","utf8");
    expect(doc).toContain("https://placalivre.click/sobre");
    expect(doc).not.toMatch(technical);
  }
  for(const name of ["Ajuda","Footer","HomeClient","Navbar","Services"]){
    const component=readFileSync("src/components/"+name+".tsx","utf8");
    expect(component).not.toMatch(technical);
    expect(component).not.toContain("llms.txt");
  }
});
it.each(["O PlacaLivre é confiável?","Qual a reputação do PlacaLivre?","Vocês usam IA?"])("ajuda pública sem metadados internos para %s",async question=>{
  const req=new NextRequest("https://placalivre.click/api/ajuda",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({question})});
  const result=await (await POST(req)).json();
  expect(Object.keys(result).sort()).toEqual(["answer","links"]);
  expect(result.answer).toContain("contato@placalivre.click");
  expect(result.answer).not.toMatch(technical);
  if(!question.includes("IA"))expect(result.links[0].url).toBe("/sobre");
});

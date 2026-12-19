import {expect,it} from "vitest";
import {buscas} from "@/data/busca";
import sitemap from "@/app/sitemap";
import {getRagKnowledgeCorpus} from "@/lib/rag-engine";
it("expõe consultas públicas sem duplicar URLs ou publicar dados privados",()=>{
 const urls=sitemap().map(s=>new URL(s.url).pathname);
 expect(new Set(urls).size).toBe(urls.length);
 expect(urls.some(u=>/^\/(relatorio|dashboard|api|placa)\//.test(u))).toBe(false);
 for(const b of buscas){
  const path="/consultar/"+b.slug;
  expect(urls).toContain(path);
  expect(getRagKnowledgeCorpus().find(h=>h.url===path)?.citableAnswer).toBe(b.answer);
 }
});

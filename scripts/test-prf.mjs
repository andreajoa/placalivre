import assert from "node:assert/strict";
import fs from "node:fs";
import { servicoEditais } from "../cloudflare/editais.js";

const dados = JSON.parse(fs.readFileSync("cloudflare/editais.generated.json","utf8"));
const servico = servicoEditais(dados);
const todas = new Set();
for(const f of dados.fontes){
  assert.ok(f.url.startsWith("https://www.gov.br/prf/"));
  for(const [chave,pagina] of Object.entries(f.indice)){
    assert.match(chave,/^[0-9a-f]{64}$/);
    assert.ok(Number.isInteger(pagina)&&pagina>0);
    todas.add(chave);
    const r=servico.conferir(chave);
    assert.ok(r.mencoes.some(m=>m.url===f.url && m.pagina===pagina));
    assert.equal(r.creditosConsumidos,0);
    assert.ok(!JSON.stringify(r).includes(chave));
  }
}
assert.equal(todas.size,dados.paresDistintos);
assert.ok(!JSON.stringify(servico.cobertura).includes("indice"));
assert.throws(()=>servicoEditais({fontes:[],paresDistintos:0}));
const request=(body,query="",headers={})=>servico.responder(new Request("https://placalivre.click/api/v1/editais"+query,{method:"POST",body,headers}));
const [primeira]=todas;
const resposta=await request(primeira);
assert.equal(resposta.status,200);
assert.match(resposta.headers.get("Cache-Control"),/no-store/);
assert.equal((await resposta.json()).situacao,"MENCIONADO_EM_EDITAL");
const ausente=await (await request("0".repeat(64))).json();
assert.equal(ausente.situacao,"INCONCLUSIVO");
assert.deepEqual(ausente.mencoes,[]);
assert.equal((await request(primeira,"?teste=1")).status,400);
assert.equal((await request("ABC1234")).status,400);
assert.equal((await request("z".repeat(64))).status,400);
assert.equal((await request(primeira+"a")).status,400);
assert.equal((await request(primeira,"",{"Content-Type":"application/json"})).status,415);
assert.equal((await servico.responder(new Request("https://placalivre.click/api/v1/editais"))).status,405);
console.log("Editais verificados",todas.size,"pares distintos.");

assert.equal(dados.fontes.length,13);
assert.ok(dados.paresDistintos>4500);
for (const f of dados.fontes.slice(8)) {
  assert.ok(f.referencias>0 && !f.ata);
  for(const chave of Object.keys(f.indice)){
    const m=servico.conferir(chave).mencoes.find(m=>m.url===f.url);
    assert.equal(m.venda,undefined);
  }
}
let pagos=0;
for (const fonte of dados.fontes) {
  for (const chave of Object.keys(fonte.indice)) {
    const mencao=servico.conferir(chave).mencoes.find(m=>m.url===fonte.url);
    const pagina=fonte.ata?.pagos[chave];
    if (pagina) {
      pagos++;
      assert.deepEqual(mencao.venda,{situacao:"VENDIDO_E_PAGO",url:fonte.ata.url,pagina});
    } else assert.equal(mencao.venda,undefined);
    assert.equal(mencao.observacaoNoEdital,fonte.notas?.[chave]);
  }
}
assert.equal(pagos,servico.cobertura.registrosVendidosEPagos);
assert.ok(pagos>=1000);
assert.ok(!JSON.stringify(servico.cobertura).match(/[a-f0-9]{64}/));
const invalido=structuredClone(dados);
invalido.fontes[2].ata.pagos["0".repeat(64)]=1;
assert.throws(()=>servicoEditais(invalido));
console.log("Registros em ata",pagos);

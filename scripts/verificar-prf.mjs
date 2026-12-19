import fs from 'node:fs';
import assert from 'node:assert/strict';
const {fontes,paresDistintos}=JSON.parse(fs.readFileSync('cloudflare/editais.generated.json'));
const site=process.env.SITE || 'https://placalivre.click';
const cobertura=await (await fetch(site+'/api/v2/editais')).json();
assert.equal(cobertura.paresDistintos,paresDistintos);
const pagos=fontes.filter(f=>f.ata);
for(const f of pagos){
  const chave=Object.keys(f.ata.pagos)[0];
  const r=await fetch(site+'/api/v2/editais',{method:'POST',body:chave});
  assert.equal(r.status,200);
  assert.match(r.headers.get('cache-control'),/no-store/);
  const d=await r.json();
  assert.equal(d.creditosConsumidos,0);
  const m=d.mencoes.find(m=>m.url===f.url);
  assert.equal(m.pagina,f.indice[chave]);
  assert.deepEqual(m.venda,{situacao:'VENDIDO_E_PAGO',url:f.ata.url,pagina:f.ata.pagos[chave]});
}
const ausente=await (await fetch(site+'/api/v2/editais',{method:'POST',body:'0'.repeat(64)})).json();
assert.equal(ausente.situacao,'INCONCLUSIVO');
for(const [url,termo] of [['/leiloes','duas atas'],['/crlv-debitos','Consultar cadastro grátis'],['/situacao-e-restricoes','Renajud']]){
  const r=await fetch(site+url);
  assert.ok(r.ok && (await r.text()).toLowerCase().includes(termo.toLowerCase()),url);
}
console.log('Verificado',site,paresDistintos,'pares',cobertura.registrosVendidosEPagos,'pagamentos');

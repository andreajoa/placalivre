import {expect,it} from "vitest";
import {chaveEdital} from "@/lib/editais";
const vin="9BWZZZ377VT004251";
it("produz a mesma chave do indexador para placas equivalentes",async()=>{
  const esperado="7ace162f346a6db04e12b06dab49fd1d5a7ffad0983c368f3297ae9d1840dda0";
  expect(await chaveEdital(" abc-1234 ",vin.toLowerCase())).toBe(esperado);
  expect(await chaveEdital("ABC1C34",vin)).toBe(esperado);
  expect(await chaveEdital("ABC1C35",vin)).not.toBe(esperado);
  expect(await chaveEdital("ABC1C34",vin.slice(0,-1)+"2")).not.toBe(esperado);
});
it("recusa placa truncada, chassi parcial e caracteres ambíguos",async()=>{
  await expect(chaveEdital("ABC12345",vin)).rejects.toThrow();
  for(const invalido of [vin+"A",vin.slice(1),"0".repeat(17),vin.replace("B","I"),""]) {
    await expect(chaveEdital("ABC1234",invalido)).rejects.toThrow();
  }
});

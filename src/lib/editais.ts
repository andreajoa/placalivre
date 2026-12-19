import {toMercosulPlate} from "./plate";

export type Anexo = {nome:string;url:string;referencias:number;ata?:{url:string;vendidosEPagos:number}};
export type CoberturaPRF = {registrosVendidosEPagos?:number;paresDistintos:number;anexos:Anexo[]};
export type ResultadoPRF = {
  situacao:"MENCIONADO_EM_EDITAL"|"INCONCLUSIVO";
  mencoes:Array<{nome:string;url:string;pagina:number;observacaoNoEdital?:string;venda?:{situacao:"VENDIDO_E_PAGO";url:string;pagina:number}}>;
  anexosConsultados:number;
};

export async function chaveEdital(placa:string, chassi:string) {
  if(!/^[a-zA-Z]{3}-?[0-9][a-zA-Z0-9][0-9]{2}$/.test(placa.trim()))
    throw Error("Confira os sete caracteres da placa.");
  const vin=chassi.trim().toUpperCase();
  if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin) || !/[A-Z]/.test(vin) || !/[0-9]/.test(vin) || new Set(vin).size<5)
    throw Error("Informe o chassi completo de 17 caracteres, sem I, O ou Q.");
  const texto="placalivre:edital:v1|"+toMercosulPlate(placa.trim())+"|"+vin;
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}

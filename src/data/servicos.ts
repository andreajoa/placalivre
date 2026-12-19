export const servicos = {
 revendas:{nome:"Revendas e concessionárias",preco:19900,unidades:50,descricao:"50 consultas cadastrais BIN por ciclo mensal. Créditos válidos até o fim do ciclo, sem acúmulo. Renovação automática até o cancelamento."},
 api:{nome:"API de comparação de preços",preco:4900,unidades:1000,descricao:"1.000 comparações pré-pagas. Envie o preço anunciado, a referência de mercado e os reparos em centavos. Cada resposta bem-sucedida usa um crédito."},
 analise:{nome:"Análise detalhada de anúncio",preco:1990,unidades:1,descricao:"Uma análise do texto do anúncio com pontos a confirmar, perguntas para o vendedor e uma lista para a visita. Não substitui laudo ou vistoria."}
} as const;
export type Produto=keyof typeof servicos;
export function produto(v:unknown):v is Produto{return typeof v==="string"&&Object.hasOwn(servicos,v)}
export function comparar(preco:number,referencia:number,reparos:number){
 const total=preco+reparos;
 return {totalCentavos:total,diferencaCentavos:total-referencia,diferencaPercentual:Math.round((total-referencia)*10000/referencia)/100};
}

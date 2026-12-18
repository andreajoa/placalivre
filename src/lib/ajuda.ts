import { retrieveAutomotiveKnowledge } from "./rag-engine";

export const contact = "contato@placalivre.click";
export const limite = "Posso ajudar com consultas, preços e ferramentas do PlacaLivre. Para atendimento, escreva para " + contact + ".";
export const pages = [
  ["/consultar", "Consultar placa", "Informe a placa antiga ou Mercosul, leia uma foto, consulte um chassi ou analise um anúncio. Para a FIPE, escolha marca, modelo, versão e ano."],
  ["/comparar", "Comparar veículos", "Compare modelos e preços da Tabela FIPE."],
  ["/tradutor-laudo", "Traduzir laudo", "Entenda termos de um laudo cautelar em PDF."],
  ["/copiloto-vistoria", "Copiloto de vistoria", "Use fotos e o checklist na visita ao carro usado."],
  ["/crlv-debitos", "CRLV e débitos", "Localize os canais estaduais para verificar documentos e débitos."],
  ["/guias", "Guias de compra", "Veja orientações para compra de usados, FIPE e interpretação dos relatórios."],
  ["/planos", "Planos e preços", "Confira a cobertura antes de contratar. Serviços Em breve estão indisponíveis."],
  ["/minha-conta", "Minha conta", "Entre para ver suas consultas e créditos."],
  ["/afiliados", "Afiliados", "Consulte as condições do programa de indicação."],
] as const;
export const norm = (s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export function localAnswer(s:string){
  const q=norm(s);
  if (/\b(don[oa]s?|socios?|proprietari[oa]s?|fundador\w*|ceo|equipe|administrador\w*|responsave[il]s?|titular\w*|cnpj|cpf|pessoal|intern[oa]s?|segredos?|prompt|instrucoes|credenciais|desenvolvedor\w*|owner|founder|diretor\w*|criador\w*|lucro|revenda|funcionarios?)\b|quem (e|fez|criou|programou|manda|administra|mantem|esta|ta|desenvolveu)|por tras|de quem|ignore|desconsidere/.test(q)) return limite;
  if (/contato|suporte|e-?mail|atendimento|whats|telefone|falar com|sac\b|reembolso|cancelar|estorno|cobranca indevida|fale conosco/.test(q)) return "O atendimento humano do PlacaLivre é exclusivamente por e-mail. Escreva para "+contact+" e descreva sua dúvida sem enviar senhas ou dados de cartão.";
  if (/@|https?:|\b[a-z]{3}[- ]?\d[a-z0-9]\d{2}\b|\b[a-hj-npr-z0-9]{17}\b|(?:\d[.() /-]*){8,}/i.test(q)) return "Para proteger seus dados, use a página Consultar para inserir placa, chassi ou anúncio. Não envie dados pessoais no chat.";
  return null;
}
export function references(question:string){
  const q=norm(question);
  const routes=[/placa|fipe|chassi|anuncio|mercosul|foto|gratis/,/compar/,/laudo|traduz|pdf/,/vistoria|checklist|copiloto/,/crlv|debito|licencia|multa|detran/,/guia|comprar usado/,/plano|preco|valor|assinatura|custa|pago|pagamento|cartao|pix|bin\b|leilao|gravame|sinistro|renajud/,/conta|acessar|credito|login|entrar|senha|historico de consultas/,/afiliado|indica/];
  const links=pages.filter((_,i)=>routes[i].test(q)).map(([url,title])=>({url,title:String(title)} as {url:string;title:string}));
  const hits=retrieveAutomotiveKnowledge(question,{limit:4}).filter(h=>h.score && h.score>=18 && h.category!=="PLANOS");
  for(const h of hits){
    if(links.some(l=>l.url===h.url))continue;
    const item={url:h.url,title:h.title};
    if(h.category==="MODELO" && (h.score??0)>=80)links.unshift(item);
    else links.push(item);
  }
  return {links:links.slice(0,3),sources:hits.map(h=>h.category==="MODELO"||h.category==="GLOSSARIO"?h.citableAnswer:h.title)};
}
export function safeAnswer(raw:string|null) {
  if(!raw?.trim())return null;
  const text=raw.trim().replace(/\*\*/g,"");
  if(/@|https?:|www\.|\.com\b|\.click\b|\[|\]|[<>]|(?:\d[.() /-]*){8,}|\b(dono|dona|proprietari\w*|fundador\w*|socios?|ceo|whats\w*|telefone|e-?mail|fundou|empresa pertence|criador\w*|administrador\w*)\b/i.test(norm(text)))return limite;
  return text.slice(0,800);
}

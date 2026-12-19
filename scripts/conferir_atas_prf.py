"""Auditoria offline das atas PRF/SC. Requer pypdf==7.4.1 em ambiente isolado.
Os PDFs são lidos em memória. A saída padrão contém apenas contagens e fontes.
"""
import time
import hashlib
import io
import json
import logging
from collections import Counter
from pathlib import Path
import re
import runpy
import urllib.request

leitor = runpy.run_path(str(Path(__file__).with_name("indexar-editais.py")))
BASE = leitor["BASE"] + "santa-catarina/"
FONTES = {
    2: (
        ("anexo_i_leilao_ii_2025.pdf", "20e96a6066f6584979a58159a8a6935b0224d98abfc4dc693ac8f02542a13ef8", 45),
        ("ata__anexoi_leilao02_2025.pdf", "c9b04a4271e14a5d8bf9a2bebe58f7c3589dbd65880cc0e2fe7711247aad2e6b", 30),
        ("sei_prf-67802792-informacao.pdf", "db0c6e6db2555946d184870a0141bc063dd7a8584102d6e3a51d4cd5a14d36c7", 1),
        ("sei_70023169_oficio_2102.pdf", "5e31472dbe4e7ce0a2512e93468dfa57bfe96f59071c29988705005f170e8789", 2),
    ),
    3: (
        ("anexo-i-03-2025.pdf", "23e6bfff3e90e08408b56802d29825e182bbb1c74aca7d9670e7ab1bf2891d07", 48),
        ("ata.pdf", "e03008941c77ec5ad294fc4a04303ecb8eab2795856e8e5bf5e4cce9ae1ef234", 39),
        ("sei_prf-69907747-informacao.pdf", "b6d44692c766ee3ec4fde1ffc042dc76f73e4b9f207581dfd299e8cdc3124f8c", 2),
    )
}
PLACA = r"[A-Z]{3}[0-9][0-9A-Z][0-9]{2}"
PRECO = r"R\$\s*[1-9][0-9.]*,[0-9]{2}\b"
FIM = {2: "LOTES VENDIDOS E NÃO PAGOS", 3: "LOTES INADIMPLENTES"}


def fonte(edicao):
    return f"{BASE}sc-leilao-0{edicao}-2025-prf-sc"


def paginas(origem, documento, modo="display-file"):
    from pypdf import PdfReader
    nome, esperado, tamanho = documento
    url = f"{origem}/{nome}/@@{modo}/file"
    for tentativa in range(3):
        try:
            with urllib.request.urlopen(url, timeout=45) as resposta:
                pdf = resposta.read(25_000_000)
            break
        except OSError:
            if tentativa == 2:
                raise
            time.sleep(3)
    if hashlib.sha256(pdf).hexdigest() != esperado:
        raise ValueError(f"Documento alterado, revalidar {nome}")
    doc = PdfReader(io.BytesIO(pdf))
    if len(doc.pages) != tamanho:
        raise ValueError("Paginação inesperada")
    for pagina in doc.pages:
        texto = pagina.extract_text(extraction_mode="layout").upper()
        yield [" ".join(l.split()) for l in texto.splitlines() if l.strip()]


def avaliar_linha(edicao, linha):
    if edicao == 2:
        m = re.fullmatch(rf"(\d{{1,4}}) ({PLACA}) .+? {PRECO} ARREMATADO\b.*", linha)
        if m:
            return int(m[1]), m[2], None
    else:
        m = re.fullmatch(rf"\d{{5,6}} 2[567]/11/2025 (\d{{1,4}}) ({PLACA}) .+? (\d{{9,11}}) "
                         rf"(?:CIRCULAÇÃO|SUCATA) [^$]*?{PRECO}.*", linha)
        if m:
            return int(m[1]), m[2], m[3]


def ata(edicao, folhas):
    # Não inferir pagamento pela presença de valor ou pela palavra arrematado.
    ativos, rejeitados = [], set()
    estado = "inicio"
    for pagina, linhas in enumerate(folhas, 1):
        for linha in linhas:
            if linha == "LOTES VENDIDOS E PAGOS" and estado == "inicio":
                estado = "pagos"
            elif linha.startswith("LOTES ") and estado == "pagos":
                if linha != FIM[edicao]:
                    raise ValueError("Transição de seção inesperada")
                estado = "outros"
            elif estado == "pagos":
                dados = avaliar_linha(edicao, linha)
                if dados:
                    ativos.append((*dados, pagina))
            elif estado == "outros":
                rejeitados.update(re.findall(rf"\b{PLACA}\b", linha.replace("-", "")))
    if estado != "outros":
        raise ValueError("Não foi possível isolar a seção de pagamentos")
    return ativos, rejeitados


def cruzar(edicao, anexo, pagos, rejeitados):
    candidatos = []
    for numero, linhas in enumerate(anexo, 1):
        for linha in linhas:
            lote = re.match(r"^(\d{1,4}) ", linha)
            par = leitor["par"](linha)
            if not lote or not par:
                continue
            placa, vin = par
            renavam = re.search(r"\b(\d{9,11}) "+vin+r"\b", linha)
            if renavam:
                candidatos.append((int(lote[1]), placa.replace("-", ""), vin, renavam[1], numero))
    # Rejeita lotes agrupados ou ambíguos e qualquer placa retirada, mesmo se constar como paga.
    lote_a = Counter(r[0] for r in candidatos)
    lote_b = Counter(r[0] for r in pagos)
    placa_a = Counter(r[1] for r in candidatos)
    placa_b = Counter(r[1] for r in pagos)
    vin_a = Counter(r[2] for r in candidatos)
    por_lote = {r[0]: r for r in pagos}
    achados = {}
    for lote, placa, vin, renavam, pag_anexo in candidatos:
        if placa in rejeitados or lote_a[lote] != 1 or lote_b[lote] != 1:
            continue
        if placa_a[placa] != 1 or placa_b[placa] != 1 or vin_a[vin] != 1:
            continue
        _, outra, numero, pag_ata = por_lote[lote]
        if placa != outra or (edicao == 3 and renavam != numero):
            continue
        achados[leitor["referencia"](placa, vin)] = (pag_anexo, pag_ata)
    return achados


def auditar(edicao):
    anexo, resultado, *avisos = FONTES[edicao]
    pagos, rejeitados = ata(edicao, paginas(fonte(edicao), resultado))
    for aviso in avisos:
        removidos = {p for pg in paginas(fonte(edicao), aviso) for linha in pg
                     for p in re.findall(rf"\b{PLACA}\b", linha.replace("-", ""))}
        if not removidos:
            raise ValueError("Aviso sem placa reconhecida")
        rejeitados.update(removidos)
    folhas = list(paginas(fonte(edicao), anexo))
    achados = cruzar(edicao, folhas, pagos, rejeitados)
    return folhas, achados


def incorporar(dados):
    for edicao in FONTES:
        anexo, resultado, *_ = FONTES[edicao]
        folhas, pagos = auditar(edicao)
        url = f"{fonte(edicao)}/{anexo[0]}/@@display-file/file"
        if edicao == 2:
            item = next(f for f in dados["fontes"] if f["url"] == url)
        else:
            indice = leitor["extrair"](["\n".join(pg) for pg in folhas])
            if len(indice) < 530:
                raise ValueError("Anexo 03/SC incompleto")
            item = dict(nome="PRF · Santa Catarina · 03/2025", url=url,
                        referencias=len(indice), indice=indice)
            dados["fontes"].append(item)
        # A referência no anexo deve identificar o mesmo par e a mesma página.
        confirmados = {chave: ata for chave, (pagina, ata) in pagos.items()
                       if item["indice"].get(chave) == pagina}
        if len(confirmados) < 500:
            raise ValueError("Poucos pares confirmados, revisar ata e erratas")
        item["ata"] = dict(url=f"{fonte(edicao)}/{resultado[0]}/@@display-file/file",
                           paginas=resultado[2], pagos=confirmados)
        print(item["nome"], item["referencias"], "pares,", len(confirmados), "vendidos e pagos", flush=True)


if __name__ == "__main__":
    logging.getLogger("pypdf").setLevel(logging.ERROR)
    arquivo = Path("cloudflare/editais.generated.json")
    dados = json.loads(arquivo.read_text())
    dados["fontes"] = dados["fontes"][:3]
    incorporar(dados)
    dados["paresDistintos"] = len({k for f in dados["fontes"] for k in f["indice"]})
    print("Pares distintos", dados["paresDistintos"])
    arquivo.write_text(json.dumps(dados, separators=(",", ":")) + "\n")

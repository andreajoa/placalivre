"""Índice de referências. Não grava o PDF nem os identificadores em texto."""
import hashlib, json, re, subprocess, urllib.request
from pathlib import Path

FONTES = [
    ("PRF-PR-2026-06", "https://www.gov.br/prf/pt-br/assuntos/leiloes-prf/parana/leilao-3-sc-e-leilao-6-pr/anexo-ii-pr-do-edital-03-sc-1.pdf/@@display-file/file"),
    ("PRF-PR-2026-01","https://www.gov.br/prf/pt-br/assuntos/leiloes-prf/parana/copy19_of_pr-edital-de-leilao-no-08-2024/anexo-i-planilha-de-avaliacao.pdf/@@download/file"),
    ("PRF-SC-2025-02","https://www.gov.br/prf/pt-br/assuntos/leiloes-prf/santa-catarina/sc-leilao-02-2025-prf-sc/anexo_i_leilao_ii_2025.pdf/@@display-file/file"),
]
PLACA = re.compile(r"(?<![A-Z0-9])[A-Z]{3}-?[0-9][A-Z0-9][0-9]{2}(?![A-Z0-9])")
CHASSI = re.compile(r"(?<![A-Z0-9])[A-HJ-NPR-Z0-9]{17}(?![A-Z0-9])")

def referencia(placa, vin):
    placa = placa.replace("-", "")
    if placa[4].isdigit():
        placa = placa[:4] + "ABCDEFGHIJ"[int(placa[4])] + placa[5:]
    return hashlib.sha256(("placalivre:edital:v1|" + placa + "|" + vin).encode()).hexdigest()

def paginas(pdf):
    assert pdf.startswith(b"%PDF") and len(pdf)<25000000
    texto = subprocess.run(["pdftotext","-layout","-","-"],input=pdf,timeout=45,
                           capture_output=True,check=True).stdout.decode()
    return texto.upper().split("\f")

def extrair(pdf):
    indice = {}
    paginas_pdf = paginas(pdf)
    assert "PLACA" in paginas_pdf[0] and "CHASSI" in paginas_pdf[0]
    for numero, pagina in enumerate(paginas_pdf, 1):
        for linha in pagina.splitlines():
            placas, vins = PLACA.findall(linha), CHASSI.findall(linha)
            if len(placas)!=1 or len(vins)!=1 or len(set(vins[0])) < 5:
                continue
            if not re.match(r"^\s*\d{1,5}\s+",linha) or linha.index(placas[0])>=linha.index(vins[0]):
                continue
            if not re.search(r"\b\d{9,11}\s+" + vins[0] + r"\b",linha):
                continue
            if not re.search(placas[0] + r"\s+[A-Z]{2}\s+",linha):
                continue
            indice.setdefault(referencia(placas[0],vins[0]), numero)
    return indice

if __name__=="__main__":
    dados = {}
    for fonte, url in FONTES:
        with urllib.request.urlopen(url, timeout=35) as response:
            pdf = response.read(25000000)
        assert pdf.startswith(b"%PDF")
        print(fonte, "octetos",len(pdf),"digest",hashlib.sha256(pdf).hexdigest(),flush=True)
        texto = paginas(pdf)
        linhas = [l for pagina in texto for l in pagina.splitlines() if PLACA.search(l)]
        print("linhas com placa",len(linhas),"com par",sum(bool(CHASSI.search(l)) for l in linhas))
        for linha in linhas[:3]:
            print("estrutura",re.sub(r"\S+",lambda m:str(len(m.group())),linha))
        dados[fonte]=extrair(pdf)
        print(fonte,"referências válidas",len(dados[fonte]),flush=True)
    assert sum(map(len,dados.values()))>=300
    Path("cloudflare/editais.generated.json").write_text(json.dumps(dados, separators=(",",":"))+"\n")

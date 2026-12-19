"""Índice PRF. O PDF e os identificadores em texto permanecem em memória."""
from collections import Counter
import hashlib
import json
import re
import subprocess
import time
import urllib.request
from pathlib import Path

BASE = "https://www.gov.br/prf/pt-br/assuntos/leiloes-prf/"
# Verificar o leiaute antes de aceitar uma revisão de um documento.
FONTES = [
    ("PRF · Paraná · novembro de 2026", "parana/leilao-3-sc-e-leilao-6-pr/anexo-ii-pr-do-edital-03-sc-1.pdf/@@display-file/file",
     "20aaf7cd79758fd08df93d69e17fabbf9247b4885de643661314ed57aca2ccb1", 550),
    ("PRF · Paraná · janeiro de 2026", "parana/copy19_of_pr-edital-de-leilao-no-08-2024/anexo-i-planilha-de-avaliacao.pdf/@@download/file",
     "b3cd1b6d65d6d750120623728104e6ba547176a0ea1e07afdabd07a9d0b041fc", 220),
    ("PRF · Santa Catarina · 02/2025", "santa-catarina/sc-leilao-02-2025-prf-sc/anexo_i_leilao_ii_2025.pdf/@@display-file/file",
     "20e96a6066f6584979a58159a8a6935b0224d98abfc4dc693ac8f02542a13ef8", 710),
]
PLACA_UF = re.compile(r"(?<!\S)([A-Z]{3}-?[0-9][A-Z0-9][0-9]{2})\s+(?:AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\s+")
RENAVAM_CHASSI = re.compile(r"(?<!\S)[0-9]{9,11}\s+([A-HJ-NPR-Z0-9]{17})(?!\S)")


def referencia(placa, vin):
    placa = placa.replace("-", "")
    if placa[4].isdigit():
        placa = placa[:4] + "ABCDEFGHIJ"[int(placa[4])] + placa[5:]
    return hashlib.sha256(("placalivre:edital:v1|" + placa + "|" + vin).encode()).hexdigest()


def par(linha):
    placas = list(PLACA_UF.finditer(linha))
    chassis = list(RENAVAM_CHASSI.finditer(linha))
    # O número de recolhimento também pode ter 17 caracteres, antes da placa.
    if len(placas) != 1 or len(chassis) != 1 or placas[0].end() >= chassis[0].start():
        return
    # Em SC o lote pode ficar acima da linha. Exigir recolhimento e data
    # imediatamente antes da placa nesse caso. Nunca juntar linhas distintas.
    prefixo = linha[:placas[0].start()]
    if not re.match(r"^\s*[0-9]{1,5}\s+", prefixo) and not re.search(
            r"(?<!\S)[A-Z0-9]{17}\s+[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}\s+$", prefixo):
        return
    vin = chassis[0].group(1)
    if len(set(vin)) >= 5 and not vin.isdigit() and not vin.isalpha():
        return placas[0].group(1), vin


def extrair(paginas):
    if not re.search(r"PLACA\s+UF.*RENAVAM\s+CHASSI", " ".join(paginas[0].split())):
        raise ValueError("Cabeçalho inesperado")
    indice = {}
    for numero, pagina in enumerate(paginas, 1):
        for linha in pagina.splitlines():
            identificadores = par(linha)
            if identificadores:
                indice.setdefault(referencia(*identificadores), numero)
    return indice


def baixar(url, assinatura):
    for tentativa in range(3):
        try:
            with urllib.request.urlopen(url, timeout=40) as resposta:
                pdf = resposta.read(25_000_000)
            break
        except OSError:
            if tentativa == 2:
                raise
            time.sleep(3)
    if hashlib.sha256(pdf).hexdigest() != assinatura:
        raise ValueError("O anexo mudou. Revise as colunas antes de atualizar a assinatura.")
    texto = subprocess.run(["pdftotext", "-layout", "-", "-"], input=pdf, timeout=45,
                           capture_output=True, check=True).stdout.decode()
    return texto.upper().split("\f")


if __name__ == "__main__":
    dados = []
    unicos = set()
    for nome, caminho, assinatura, minimo in FONTES:
        url = BASE + caminho
        paginas = baixar(url, assinatura)
        indice = extrair(paginas)
        print(nome, "referências válidas", len(indice), flush=True)
        candidatos = [l for pg in paginas for l in pg.splitlines() if PLACA_UF.search(l)]
        print("Linhas com placa e UF", len(candidatos), "descartes", Counter(
            "sem lote na linha" if not re.match(r"^\s*[0-9]{1,5}\s+", l) else
            "sem Renavam e chassi válidos" if not RENAVAM_CHASSI.search(l) else
            "ambiguidade ou formato inválido" for l in candidatos if not par(l)))
        if len(indice) < minimo:
            raise ValueError("Cobertura abaixo do limite em " + nome)
        unicos.update(indice)
        dados.append(dict(nome=nome, url=url, referencias=len(indice), indice=indice))
    print("Pares distintos entre anexos", len(unicos))
    Path("cloudflare/editais.generated.json").write_text(
        json.dumps(dict(fontes=dados, paresDistintos=len(unicos)), separators=(",", ":")) + "\n")

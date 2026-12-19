"""Layouts adicionais dos editais da PRF. Não inferir a situação atual da coluna de restrições."""
import json
import logging
import re
from pathlib import Path
from conferir_atas_prf import leitor, paginas, PLACA

ANEXOS = [
    ("Mato Grosso do Sul · 03/2025", "mato-grosso-do-sul/ms-edital-no-3-2025",
     ("anexo-i.pdf", "c206f8f66db0bc5f460ea310d87f4245b7294ef87a2fe9ac9ca43363d3440e2f", 44), "MS", 340),
    ("Goiás · 01/2025", "goias/go-edital-3-leilao-1-2025",
     ("anexo-i-relacao-de-veiculos.pdf", "96d9ab167eb21d3050acf40586ba8d95c25c9486a6e83f6bc363d0e273809ada", 12), "GO", 760),
    ("Minas Gerais · 03/2025 · Anexo II", "minas-gerais/mg-edital-de-leilao-de-veiculos-n-03-2025",
     ("anexo-ii-veiculos-documentaveis-de-mg.pdf", "c5c6626dfe36a69af692e9fb3e71a7ff3a92f705170ec0386ee63d67567f947d", 6), "MG", 170),
    ("Minas Gerais · 01/2026 · Anexo I", "minas-gerais/mg-leilao-01-2026-prf-mg",
     ("anexo-i-veiculo-com-restricao-ou-fora-de-mg-26.pdf", "0ff5e50f84fce2cd2600709262bf4265aece6d33445051054f6bbf9d42bd3114", 2), "MG26", 80),
]
VIN = r"[A-HJ-NPR-Z0-9]{17}"


def identificar(layout, linha):
    if layout == "MS":
        return leitor["par"](linha)
    if layout == "MG":
        lote = re.match(r"^\d{1,5}\.\d{1,3} ", linha)
        return leitor["par"](linha.replace(".", " ", 1)) if lote else None
    if layout == "MG26":
        m = re.match(rf"^\d{{1,5}} \d{{9,11}} ({PLACA}) ({VIN}) ", linha)
        if not m or len(re.findall(rf"\b{PLACA}\b", linha)) != 1:
            return
        placa, vin = m.groups()
    elif layout == "GO":
        placas = list(leitor["PLACA_UF"].finditer(linha))
        if len(placas) != 1 or not re.match(r"^\d{1,5} ", linha):
            return
        placa = placas[0][1]
        m = re.match(rf".+? (?:19|20)\d\d ({VIN}) ", linha[placas[0].end():])
        if not m:
            return
        vin = m[1]
    else:
        raise ValueError("Layout não validado")
    if len(set(vin)) >= 5 and not vin.isdigit() and not vin.isalpha():
        return placa, vin


def extras():
    for nome, caminho, doc, layout, minimo in ANEXOS:
        origem = leitor["BASE"] + caminho
        modo = "download" if layout.startswith("MG") else "display-file"
        url = f"{origem}/{doc[0]}/@@{modo}/file"
        indice, notas = {}, {}
        for pg, linhas in enumerate(paginas(origem, doc, modo), 1):
            if pg == 1 and not all(c in " ".join(linhas) for c in ("PLACA", "CHASSI", "RENAVAM")):
                raise ValueError("Colunas inesperadas")
            for linha in linhas:
                par = identificar(layout, linha)
                if not par:
                    continue
                chave = leitor["referencia"](*par)
                indice.setdefault(chave, pg)
                if layout == "MS" and indice[chave] == pg:
                    restricao = re.search(r"\b(MEDIA MONTA|GRANDE MONTA|ALIENACAO|RESTR\. SINISTRO)\b", linha.split(par[1])[1])
                    if restricao:
                        notas[chave] = restricao[1]
        print(layout, len(indice), "pares,", len(notas), "notas históricas", flush=True)
        if len(indice) < minimo:
            raise ValueError("Cobertura insuficiente em " + nome)
        yield dict(nome="PRF · " + nome, url=url, referencias=len(indice), indice=indice, notas=notas)


if __name__ == "__main__":
    logging.getLogger("pypdf").setLevel(logging.ERROR)
    arquivo = Path("cloudflare/editais.generated.json")
    adicionais = list(extras())
    dados = json.loads(arquivo.read_text())
    dados["fontes"] = dados["fontes"][:4] + adicionais
    dados["paresDistintos"] = len({k for f in dados["fontes"] for k in f["indice"]})
    print("Pares distintos", dados["paresDistintos"])
    arquivo.write_text(json.dumps(dados, separators=(",", ":")) + "\n")

"""Valida a edição e a página. Só aproveita pares identificados na mesma linha."""
import json
import logging
import re
from pathlib import Path
from conferir_atas_prf import leitor, paginas
from anexos_prf import VIN

FONTES = [
    ["Mato Grosso · 01/2025","mato-grosso/mt-edital-n-01-2025-patio-mt-leilao-de-veiculos-recolhidos-de-terceiros-conservado-e-sucata/anexo-i-do-edital-n-01-2025.pdf","6c72effbb1173e67a720818b51286e46bda6b2ebf07e18bb5cbfa5447b6b7b25",14,1,330],
    ["Espírito Santo · 03/2025","espirito-santo/edital-de-leilao-no-3-2025/sei_69275145_anexo_anexo_i___relacao_de_veiculos.pdf","8236f263dc8202ee940b34dce15f4165fcd2e1f6ab4f91b7e89c24d06f918034",3,1,45],
    ["Espírito Santo · 01/2025","espirito-santo/edital-de-leilao-01-2025/edital-1-2025-e-anexo-i-relacao-de-veiculos.pdf","a7c860c4e18468974965c85397aba9e5a6d08ed93e1acaebd6f6bdf485ba6367",28,22,300],
    ["Pernambuco · 01/2025","pernambuco/pe-edital-de-leilao-01-2025-conservados/edital-de-leilao-01-de-2025-conservados.pdf","58efe90f12a175a3869b980f0782a180cd261b263198c2a30d94c8e742abf601",8,3,125],
    ["Bahia · 02/2025","bahia/ba-edital-de-leilao-no-2-2025-sprf-ba/edital-ndeg-02-2025.pdf","647ff5ae667b15b809075dc8ce55991824b1435722472084ea2da4672c88b2a2",9,5,175],
]


def identificar(linha, bahia=False):
    placas = list(leitor["PLACA_UF"].finditer(linha))
    if len(placas) != 1 or not re.match(r"^\d{1,11}[A-Z]? ", linha):
        return
    resto = linha[placas[0].end():]
    if bahia:
        chassis = re.findall(rf"\b(?:19|20)\d\d [A-ZÁ-Ú]+ ({VIN}) \S+ \d{{9,11}} R\$", resto)
    else:
        chassis = leitor["RENAVAM_CHASSI"].findall(resto)
    if len(chassis) != 1:
        return
    vin = chassis[0]
    if len(set(vin)) >= 5 and not vin.isdigit() and not vin.isalpha():
        return leitor["referencia"](placas[0][1], vin)


def extrair():
    for nome, caminho, assinatura, tamanho, inicio, minimo in FONTES:
        diretorio, pdf = caminho.rsplit("/", 1)
        origem = leitor["BASE"] + diretorio
        indice = {}
        for pg, linhas in enumerate(paginas(origem, (pdf, assinatura, tamanho)), 1):
            if pg < inicio:
                continue
            for linha in linhas:
                chave = identificar(linha, caminho.startswith("bahia/"))
                if chave:
                    indice.setdefault(chave, pg)
        print(nome, len(indice), "pares", flush=True)
        if len(indice) < minimo:
            raise ValueError("Revisar linhas em " + nome)
        yield dict(nome="PRF · "+nome, url=f"{origem}/{pdf}/@@display-file/file",
                   referencias=len(indice), indice=indice)


if __name__ == "__main__":
    logging.getLogger("pypdf").setLevel(logging.ERROR)
    arquivo = Path("cloudflare/editais.generated.json")
    adicionais = list(extrair())
    if arquivo.exists():
        dados = json.loads(arquivo.read_text())
        if len(dados["fontes"]) < 8:
            raise ValueError("Base anterior incompleta")
        dados["fontes"] = dados["fontes"][:8] + adicionais
        dados["paresDistintos"] = len({k for f in dados["fontes"] for k in f["indice"]})
        print("Pares distintos", dados["paresDistintos"])
        arquivo.write_text(json.dumps(dados, separators=(",", ":")) + "\n")

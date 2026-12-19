import runpy
import unittest
from pathlib import Path

script = runpy.run_path(str(Path(__file__).with_name("indexar-editais.py")))
extrair, referencia = script["extrair"], script["referencia"]

cabecalho = "LOTE PLACA UF MARCAMODELO TIPOVEICULO RENAVAM CHASSI MOTOR"
linha = "1 CIDADE 12345678901234567 12/3/2024 ABC-1234 PR MODELO AUTO 00123456789 9BWZZZ377VT004251 2001"


class Editais(unittest.TestCase):
    def test_numero_recolhimento_e_duplicata(self):
        self.assertEqual(extrair([cabecalho, linha, linha.replace("ABC-1234", "ABC1C34")]),
                         {referencia("ABC1C34", "9BWZZZ377VT004251"): 2})

    def test_rejeita_ambiguidades(self):
        for caso in [linha.replace(" PR ", " XX "), linha + " DEF1234 SP X",
                     linha.replace("00123456789 ", ""), linha.replace("9BW", "9IW"),
                     linha.replace("9BWZZZ377VT004251", "00000000000000000"),
                     linha.replace("MODELO", "MODELO\n"), linha + " 123456789 9BWZZZ377VT004252"]:
            self.assertEqual(extrair([cabecalho, caso]), {})

    def test_lote_em_outra_linha(self):
        self.assertEqual(extrair([cabecalho, linha[2:]]), {referencia("ABC1234", "9BWZZZ377VT004251"): 2})
        self.assertEqual(extrair([cabecalho, linha[2:].replace("12/3/2024", "")]), {})

    def test_layout(self):
        with self.assertRaises(ValueError):
            extrair(["LOTE CHASSI PLACA", linha])


if __name__ == "__main__":
    unittest.main()

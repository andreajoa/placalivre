import runpy
from conferir_atas_prf import ata, cruzar
from anexos_prf import identificar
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

    def test_ata_pagamento_nao_e_lance(self):
        paga = "1 ABC1234 AUTO R$ 7.000,00 ARREMATADO"
        pagos, recusas = ata(2, [["LOTES VENDIDOS E PAGOS", paga],
                                ["LOTES VENDIDOS E NÃO PAGOS", paga.replace("ABC1234", "XYZ9999")]])
        self.assertEqual(pagos, [(1, "ABC1234", None, 1)])
        self.assertEqual(recusas, {"XYZ9999"})
        self.assertEqual(len(cruzar(2, [[linha]], pagos, recusas)), 1)
        self.assertFalse(cruzar(2, [[linha]], pagos, {"ABC1234"}))
        self.assertFalse(cruzar(2, [[linha]], pagos * 2, set()))
        self.assertFalse(cruzar(2, [[linha, linha]], pagos, set()))
        with self.assertRaises(ValueError):
            ata(2, [["LOTES VENDIDOS E PAGOS", paga]])

    def test_ata_confronta_renavam_placa_e_lote(self):
        paga = "12345 25/11/2025 1 ABC1234 AUTO 00123456789 CIRCULAÇÃO R$ 2.000,00"
        for campo, novo in [("AUTO", "AUTO"), ("00123456789", "00123456788"),
                            ("ABC1234", "ABC1235"), (" 1 ", " 2 ")]:
            pagos, recusas = ata(3, [["LOTES VENDIDOS E PAGOS", paga.replace(campo,novo), "LOTES INADIMPLENTES"]])
            self.assertEqual(bool(cruzar(3, [[linha]], pagos, recusas)), campo == novo)

    def test_layouts(self):
        vin = "9BWZZZ377VT004251"
        self.assertEqual(identificar("MG26", "12345 123456789 ABC1234 "+vin+" AUTO"), ("ABC1234", vin))
        self.assertEqual(identificar("GO", "12 MODELO ABC-1234 GO COR 2008 "+vin+" MOTOR"), ("ABC-1234", vin))
        self.assertIsNone(identificar("GO", "12 MODELO ABC-1234 GO COR 2008 "+vin+" MOTOR XYZ1234 SP X"))

    def test_novos_anexos(self):
        from novos_anexos import identificar as conferir
        esperado = referencia("ABC1234", "9BWZZZ377VT004251")
        self.assertEqual(conferir(linha), esperado)
        self.assertIsNone(conferir(linha + " DEF1234 SP VEICULO"))
        self.assertIsNone(conferir(linha.replace("9BWZZZ377VT004251", "12345678901234567")))
        ba = "1 34567 12345678901234567 ABC1234 BA CARRO 2001 PRETA 9BWZZZ377VT004251 MOTOR 123456789 R$ 300"
        self.assertEqual(conferir(ba, True), esperado)
        self.assertIsNone(conferir(ba.replace("MOTOR ", ""), True))

    def test_layout(self):
        with self.assertRaises(ValueError):
            extrair(["LOTE CHASSI PLACA", linha])


if __name__ == "__main__":
    unittest.main()

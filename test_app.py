import json
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from openpyxl import Workbook

import app as checkin


class CheckinFlowTests(unittest.TestCase):
    def test_add_import_check_in_export_and_reset(self):
        with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as pasta:
            arquivo_dados = Path(pasta) / "convidados.json"
            with patch.object(checkin, "DATA_FILE", arquivo_dados):
                cliente = checkin.app.test_client()
                pagina = cliente.get("/")
                self.assertEqual(pagina.status_code, 200)
                self.assertIn(b"Uma chegada tranquila", pagina.data)
                self.assertNotIn(b"Record Bras\xc3\xadlia", pagina.data)

                resposta = cliente.post("/api/convidados", json={"nome": "Ana Silva", "empresa": "Ateliê Azul"})
                self.assertEqual(resposta.status_code, 201)
                ana = resposta.get_json()

                resposta = cliente.post("/api/verificar", json={"id": ana["id"]})
                self.assertTrue(resposta.get_json()["verificado"])

                workbook = Workbook()
                planilha = workbook.active
                planilha.append(["Nome", "Organização", "Função"])
                planilha.append(["ana silva", "ateliê azul", ""])
                planilha.append(["Caio Luz", "Estúdio Norte", "Convidado"])
                planilha.append([None, None, None])
                conteudo = BytesIO()
                workbook.save(conteudo)
                conteudo.seek(0)

                resposta = cliente.post(
                    "/api/upload",
                    data={"file": (conteudo, "convidados.xlsx")},
                    content_type="multipart/form-data",
                )
                self.assertEqual(resposta.status_code, 200)
                self.assertEqual(resposta.get_json()["adicionados"], 1)
                self.assertEqual(resposta.get_json()["duplicados"], 1)

                convidados = cliente.get("/api/convidados").get_json()
                self.assertEqual(len(convidados), 2)
                self.assertTrue(next(item for item in convidados if item["id"] == ana["id"])["verificado"])
                self.assertTrue(arquivo_dados.exists())
                self.assertEqual(len(json.loads(arquivo_dados.read_text(encoding="utf-8"))), 2)

                pdf = cliente.post("/api/exportar-pdf")
                self.assertEqual(pdf.status_code, 200)
                self.assertTrue(pdf.data.startswith(b"%PDF"))

                resposta = cliente.post("/api/resetar-checkin")
                self.assertEqual(resposta.status_code, 200)
                self.assertFalse(any(item["verificado"] for item in cliente.get("/api/convidados").get_json()))


if __name__ == "__main__":
    unittest.main()

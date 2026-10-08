import html
import json
import os
from datetime import datetime
from io import BytesIO
from pathlib import Path
from uuid import uuid4
from zipfile import BadZipFile

from flask import Flask, jsonify, render_template, request, send_file
from openpyxl import load_workbook
from openpyxl.utils.exceptions import InvalidFileException
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from werkzeug.exceptions import RequestEntityTooLarge


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

DATA_FILE = Path(os.environ.get("CHECKIN_DATA_FILE", "convidados.json"))
EVENT_NAME = os.environ.get("CHECKIN_EVENT_NAME", "Meu evento")


def texto_seguro(valor, limite=160):
    return str(valor or "").strip()[:limite]


def carregar_convidados():
    if not DATA_FILE.exists():
        return []

    registros = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    if not isinstance(registros, list):
        raise ValueError("A lista de convidados precisa ser uma lista JSON.")

    convidados = []
    migrado = False
    for registro in registros:
        if not isinstance(registro, dict):
            continue
        convidado = {
            "id": texto_seguro(registro.get("id"), 64) or uuid4().hex,
            "nome": texto_seguro(registro.get("nome")),
            "empresa": texto_seguro(registro.get("empresa") or registro.get("organizacao")),
            "cargo": texto_seguro(registro.get("cargo") or registro.get("funcao")),
            "verificado": bool(registro.get("verificado", False)),
        }
        migrado |= not registro.get("id") or any(
            registro.get(chave) != valor
            for chave, valor in convidado.items()
            if chave != "id"
        )
        convidados.append(convidado)

    if migrado:
        salvar_convidados(convidados)
    return convidados


def salvar_convidados(convidados):
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    temporario = DATA_FILE.with_name(f"{DATA_FILE.name}.tmp")
    temporario.write_text(
        json.dumps(convidados, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    temporario.replace(DATA_FILE)


def chave_convidado(convidado):
    return tuple(
        texto_seguro(convidado.get(campo)).casefold()
        for campo in ("nome", "empresa", "cargo")
    )


@app.get("/")
def index():
    return render_template("index.html", event_name=EVENT_NAME)


@app.get("/api/convidados")
def listar_convidados():
    try:
        convidados = carregar_convidados()
    except (OSError, json.JSONDecodeError, ValueError):
        app.logger.exception("Não foi possível ler a lista local de convidados")
        return jsonify({"error": "Não foi possível abrir a lista de convidados."}), 500
    return jsonify(sorted(convidados, key=lambda pessoa: pessoa["nome"].casefold()))


@app.post("/api/convidados")
def adicionar_convidado():
    dados = request.get_json(silent=True) or {}
    if not isinstance(dados, dict):
        return jsonify({"error": "Informe os dados do convidado."}), 400

    convidado = {
        "id": uuid4().hex,
        "nome": texto_seguro(dados.get("nome")),
        "empresa": texto_seguro(dados.get("empresa") or dados.get("organizacao")),
        "cargo": texto_seguro(dados.get("cargo") or dados.get("funcao")),
        "verificado": False,
    }
    if not convidado["nome"]:
        return jsonify({"error": "Informe o nome do convidado."}), 400

    try:
        convidados = carregar_convidados()
        if chave_convidado(convidado) in {chave_convidado(item) for item in convidados}:
            return jsonify({"error": "Esse convidado já está na lista."}), 409
        convidados.append(convidado)
        salvar_convidados(convidados)
    except (OSError, json.JSONDecodeError, ValueError):
        app.logger.exception("Não foi possível salvar o convidado")
        return jsonify({"error": "Não foi possível salvar o convidado."}), 500
    return jsonify(convidado), 201


@app.post("/api/upload")
def importar_convidados():
    arquivo = request.files.get("file")
    if not arquivo or not arquivo.filename:
        return jsonify({"error": "Escolha uma planilha .xlsx."}), 400
    if not arquivo.filename.lower().endswith(".xlsx"):
        return jsonify({"error": "Use uma planilha no formato .xlsx."}), 400

    workbook = None
    try:
        workbook = load_workbook(arquivo.stream, read_only=True, data_only=True)
        planilha = workbook.active
        linhas = []
        for linha in planilha.iter_rows(min_row=2, values_only=True):
            nome = texto_seguro(linha[0] if len(linha) > 0 else None)
            if nome:
                linhas.append({
                    "id": uuid4().hex,
                    "nome": nome,
                    "empresa": texto_seguro(linha[1] if len(linha) > 1 else None),
                    "cargo": texto_seguro(linha[2] if len(linha) > 2 else None),
                    "verificado": False,
                })
            if len(linhas) > 5000:
                return jsonify({"error": "A planilha pode ter até 5.000 convidados."}), 400
    except (InvalidFileException, BadZipFile, OSError, ValueError):
        return jsonify({"error": "Não consegui ler a planilha. Confira o arquivo .xlsx."}), 400
    finally:
        if workbook is not None:
            workbook.close()

    if not linhas:
        return jsonify({"error": "A planilha não contém nomes a partir da linha 2."}), 400

    try:
        convidados = carregar_convidados()
        chaves = {chave_convidado(item) for item in convidados}
        adicionados = 0
        duplicados = 0
        for convidado in linhas:
            chave = chave_convidado(convidado)
            if chave in chaves:
                duplicados += 1
                continue
            convidados.append(convidado)
            chaves.add(chave)
            adicionados += 1
        salvar_convidados(convidados)
    except (OSError, json.JSONDecodeError, ValueError):
        app.logger.exception("Não foi possível importar a lista de convidados")
        return jsonify({"error": "Não foi possível atualizar a lista de convidados."}), 500

    return jsonify({
        "adicionados": adicionados,
        "duplicados": duplicados,
        "total": len(convidados),
    })


@app.post("/api/verificar")
def verificar_convidado():
    dados = request.get_json(silent=True) or {}
    identificador = texto_seguro(dados.get("id"), 64) if isinstance(dados, dict) else ""
    if not identificador:
        return jsonify({"error": "Convidado inválido."}), 400

    try:
        convidados = carregar_convidados()
        convidado = next((item for item in convidados if item["id"] == identificador), None)
        if convidado is None:
            return jsonify({"error": "Convidado não encontrado."}), 404
        convidado["verificado"] = not convidado["verificado"]
        salvar_convidados(convidados)
    except (OSError, json.JSONDecodeError, ValueError):
        app.logger.exception("Não foi possível atualizar a presença")
        return jsonify({"error": "Não foi possível atualizar a presença."}), 500
    return jsonify(convidado)


@app.post("/api/resetar-checkin")
def resetar_checkin():
    try:
        convidados = carregar_convidados()
        for convidado in convidados:
            convidado["verificado"] = False
        salvar_convidados(convidados)
    except (OSError, json.JSONDecodeError, ValueError):
        app.logger.exception("Não foi possível reiniciar o check-in")
        return jsonify({"error": "Não foi possível reiniciar o check-in."}), 500
    return jsonify({"total": len(convidados)})


@app.post("/api/exportar-pdf")
def exportar_pdf():
    try:
        presentes = [pessoa for pessoa in carregar_convidados() if pessoa["verificado"]]
    except (OSError, json.JSONDecodeError, ValueError):
        app.logger.exception("Não foi possível ler a lista para exportação")
        return jsonify({"error": "Não foi possível ler a lista de convidados."}), 500
    if not presentes:
        return jsonify({"error": "Marque ao menos uma presença antes de exportar."}), 400

    buffer = BytesIO()
    estilos = getSampleStyleSheet()
    celula = ParagraphStyle("Cell", parent=estilos["BodyText"], fontSize=9, leading=12)
    tabela = [["Nome", "Organização", "Função"]]
    tabela.extend([
        Paragraph(html.escape(pessoa[campo]) or "—", celula)
        for campo in ("nome", "empresa", "cargo")
    ] for pessoa in sorted(presentes, key=lambda item: item["nome"].casefold()))

    documento = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title=f"Lista de presentes — {EVENT_NAME}",
    )
    titulo = Paragraph(html.escape(EVENT_NAME), estilos["Title"])
    subtitulo = Paragraph(
        f"Lista de presentes · {datetime.now().strftime('%d/%m/%Y %H:%M')} · {len(presentes)} pessoas",
        estilos["Normal"],
    )
    lista = Table(tabela, colWidths=[75 * mm, 55 * mm, 44 * mm], repeatRows=1)
    lista.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#15233f")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f2f5f8")]),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#dce3ec")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    documento.build([titulo, Spacer(1, 4 * mm), subtitulo, Spacer(1, 8 * mm), lista])
    buffer.seek(0)
    return send_file(
        buffer,
        as_attachment=True,
        download_name=f"presentes-{datetime.now():%Y%m%d}.pdf",
        mimetype="application/pdf",
    )


@app.errorhandler(RequestEntityTooLarge)
def arquivo_grande(_erro):
    return jsonify({"error": "A planilha excede o limite de 10 MB."}), 413


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "5000")), debug=False)

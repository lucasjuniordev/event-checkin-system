# Check-in de Eventos

Aplicação genérica para organizar convidados, acompanhar o credenciamento e gerar a lista de presentes.

## O que foi desenvolvido

A versão local em Flask oferece cadastro, busca, filtros, check-in, importação de planilhas `.xlsx` e exportação PDF. Os dados locais ficam em `convidados.json`.

## Demonstração privada

- Interface demonstrativa: https://checkin.lucasjrdev.com
- Proteção: Cloudflare Access, liberada somente para o e-mail autorizado, com sessão de 24 horas.
- A demo usa nomes fictícios e guarda alterações no armazenamento local do navegador. Não envia nem persiste dados em servidor.
- A tela permite cadastrar convidados, buscar, filtrar, marcar presença e imprimir/salvar a lista em PDF.
- A importação Excel permanece disponível na aplicação Flask local, não nesta demo.

## Executar localmente

```powershell
py -m venv .venv
.venv\Scripts\python.exe -m pip install -r .requirements.txt
.venv\Scripts\python.exe app.py
```

Abra http://127.0.0.1:5000. O site privado é implantado automaticamente por Workers Builds a partir da branch `main`.

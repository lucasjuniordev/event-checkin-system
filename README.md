# Check-in de Eventos

Aplicação local para organizar uma lista de convidados, confirmar presenças e exportar a relação de participantes presentes em PDF.

## Executar

Requisitos: Python 3.10 ou superior.

```powershell
py -m venv .venv
.venv\Scripts\python.exe -m pip install -r .requirements.txt
.venv\Scripts\python.exe app.py
```

Abra `http://127.0.0.1:5000`. Para trocar o nome exibido no evento, defina `CHECKIN_EVENT_NAME` antes de iniciar o servidor. Os dados ficam em `convidados.json`, na máquina local, e não entram no Git.

## Verificar

```powershell
.venv\Scripts\python.exe -m unittest -v
```

## Lista por planilha

Importe um arquivo `.xlsx` com cabeçalhos na primeira linha e, nas três primeiras colunas, nome, organização e função. A importação acrescenta novas pessoas e ignora duplicatas sem apagar as presenças já registradas. Também é possível adicionar alguém manualmente.

## Limites

O servidor escuta apenas em `127.0.0.1` e foi feito para uso local em um computador. Não exponha a aplicação à internet nem use dados reais em um servidor compartilhado sem adicionar autenticação, proteção da lista e armazenamento apropriado.

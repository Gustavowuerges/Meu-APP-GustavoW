https://www.canva.com/design/DAG1PdUfyyE/RWaL6CQYWKR7E45BC3q5Gg/edit?utm_content=DAG1PdUfyyE&utm_campaign=designshare&utm_medium=link2&utm_source=sharebutton

CRACKCÉL — Gerenciador de Projetos Criativos

App de terminal para cadastrar, acompanhar e concluir projetos artísticos (“criativos”).
Você organiza etapas, registra tempo gasto, anexa inspirações, filtra/lista, gera estatísticas e exporta CSV para a Área de Trabalho.

✨ Funcionalidades

✅ Menu interativo fixo (sem “scroll”) com separadores

✅ Cadastrar criativo (valida nome/tipo/descrição)

✅ Etapas: adicionar e marcar/desmarcar como concluídas (com data)

✅ Status automático: planejando → em_andamento → concluido

✅ Inspirações: adicionar, listar e remover (links/notas)

✅ Tempo gasto: somar minutos ou definir total

✅ Listar / Filtrar: por STATUS ou TIPO (tabela)

✅ Buscar por palavra-chave (nome, tipo, descrição, etapas e inspirações)

✅ Galeria (apenas concluídos) com tabela de etapas

✅ Remover criativos (multi-seleção com confirmação)

✅ Persistência em dados.json + backup automático em /backups

✅ Exportar CSV (2 arquivos) direto na Área de Trabalho

✅ Mensagens coloridas (sucesso, erro, aviso) e título ASCII

🧩 Tecnologias

Node.js (CommonJS)

@inquirer/prompts
 – menus (select, checkbox) e inputs

chalk@4
 – cores no terminal

figlet
 – banner ASCII

cli-table3
 – tabelas bonitas no terminal

fs/promises, os, path – salvar/ler JSON e gerar CSV no Desktop

▶️ Como executar

Node instalado

Windows/Mac/Linux: https://nodejs.org/

Verifique: node -v e npm -v

Instalar dependências

npm init -y
npm i @inquirer/prompts chalk@4 figlet cli-table3


Rodar o app

node index.js


Se o terminal “deixar rastro” do banner, aumente a largura da janela. (O app usa console.clear(); se quiser, troque por sequências ANSI.)

🗂️ Estrutura de dados

Cada criativo segue este formato (salvo em dados.json):

{
  "id": 1,
  "nome": "Pintura Paisagem",
  "tipo": "pintura",
  "descricao": "Pôr do sol na praia",
  "status": "em_andamento",
  "dataInicio": "2024-01-15",
  "dataFim": null,
  "etapas": [
    { "nome": "Esboço", "concluida": true,  "data": "2024-01-15" },
    { "nome": "Pintura base", "concluida": false, "data": null }
  ],
  "inspiracoes": ["https://...", "Anotar paleta quente"],
  "tempoGastoMin": 120
}


Regra de status

Qualquer etapa adicionada ⇒ em_andamento

Todas as etapas concluídas ⇒ concluido e dataFim = hoje

🖥️ Como usar (atalhos & fluxo)

Setas: navega opções

Espaço: marca/desmarca (no checkbox)

Enter: confirma

Fluxo sugerido para apresentação

Cadastrar um criativo

Adicionar 2 etapas

Marcar 1 (status fica em_andamento)

Somar 120 min

Adicionar uma inspiração

Listar/Filtrar (ver tabela)

Marcar a etapa restante (status vira concluido)

Galeria → abrir o concluído e ver a tabela de etapas

Exportar CSV (arquivos vão para a Área de Trabalho)

Fechar e abrir o app (provar persistência)

📤 Exportar CSV

O app gera dois arquivos na Área de Trabalho (tenta Desktop, OneDrive/Desktop e Área de Trabalho):

criativos.csv — visão geral

criativos_detalhado.csv — inclui listas de etapas feitas/pendentes e inspirações

Formato amigável ao Excel (BOM UTF-8 + ; como separador).

🧱 Estrutura do projeto (mínima)
.
├── index.js           # código principal (este app)
├── dados.json         # criado automaticamente (persistência)
└── backups/           # backups automáticos (criados em runtime)

✅ Requisitos atendidos (obrigatórios)

 Menu interativo com ≥ 6 opções

 Cadastrar item com validações

 Listar itens com formatação (tabela)

 Marcar/atualizar status (etapas)

 Filtrar por status ou tipo

 Deletar itens selecionados

 Persistência em arquivo JSON

 Mensagens de feedback coloridas

Extras incluídos

 Estatísticas simples (contagens, médias, barras)

 Busca por palavra-chave

 Exportar CSV (2 formatos)

 Backup automático do JSON

 Interface colorida (chalk)

 Tabelas no terminal (cli-table3)

🧪 Dicas de debug

“Cannot find module 'chalk'” → rode npm i chalk@4

“node: command not found” → instale/adicione Node ao PATH

CSV não aparece → verifique se a Área de Trabalho é do OneDrive; o app tenta múltiplos caminhos

JSON corrompido → apague dados.json e rode de novo (será recriado)

📸 Capturas de tela (sugestões)

Banner “CRACKCÉL”

Menu principal

Tela de etapas (checkbox)

Tabela da Galeria

CSV aberto no Excel

(adicione imagens na pasta docs/ e referencie aqui)

👤 Autor

Gustavo Fellipe Wuerges — contato: gugu.wuerges@gmail.com
Projeto da disciplina (Apps Baseados no Sistema de Metas)

📚 Aprendizados

Promises com fs para persistência/backup

UX no terminal com Inquirer (menus fixos, checkbox, validações)

Boas práticas de formatação no console (chalk, figlet, cli-table3)

Organização de estados e regras automáticas (status por etapas)

Exportação de dados para Excel (BOM, separador, escaping)

🛣️ Melhorias futuras

Edição de criativo/etapa

Etiquetas (tags) e notas por etapa

Importar CSV

Gráficos de tempo por tipo/status

Modo “cronômetro” opcional

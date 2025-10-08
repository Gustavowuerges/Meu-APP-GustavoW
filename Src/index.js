// CRACKCÉL — Gerenciador de Criativos
// Requisitos: @inquirer/prompts, chalk@4, figlet, cli-table3

const { select, input, checkbox } = require('@inquirer/prompts');
const fs = require('fs').promises;
const chalk = require('chalk');
const Table = require('cli-table3');
const os = require('os');
const path = require('path');

let mensagem = chalk.cyan('Bem-vindo ao App CRACKCÉL');
let criativos = [];
const ARQUIVO = 'dados.json';

/* ========================== Menus fixo para cada pagina e separadores ========================== */
async function selectFixo({ message, choices }) {
  const comSeparador = [
    { name: '-----------------------', disabled: true },
    ...choices,
    { name: '-----------------------', disabled: true },
  ];
  return await select({
    message,
    choices: comSeparador,
    pageSize: comSeparador.length,
    loop: false,
  });
}
/* ========================== Checkbox fixo para cada pagina e separadores ========================== */

async function checkboxFixo({ message, choices, instructions = false }) {
  const comSeparador = [
    { name: '-----------------------', disabled: true },
    ...choices,
    { name: '-----------------------', disabled: true },
  ];
  return await checkbox({
    message,
    choices: comSeparador,
    instructions,
    pageSize: comSeparador.length,
    loop: false,
  });
}

/* ========================== Estilo/UI ========================== */
const UI = {
  titulo: (txt) => chalk.bold.cyan(txt),
  ok: (txt) => '✅ ' + chalk.bold.green(txt),
  erro: (txt) => '❌ ' + chalk.bold.red(txt),
  aviso: (txt) => '⚠️  ' + chalk.bold.yellow(txt),
  fraco: (txt) => chalk.dim(txt),
};
const corStatus = (status) =>
  status === 'concluido'
    ? chalk.green('CONCLUÍDO')
    : status === 'em_andamento'
    ? chalk.cyan('EM ANDAMENTO')
    : chalk.yellow('PLANEJANDO');

/* ========================== Utilidades ========================== */

/* ======================= formatação de datas e horas ==========================*/
const dataHojeISO = () => new Date().toISOString().slice(0, 10);

const formatarMinutos = (totalMinutos = 0) => {
  const horas = Math.floor(totalMinutos / 60); 
  const minutosRestantes = totalMinutos % 60; // horas e minutos arrendondados para baixo
  return horas ? `${horas}h ${minutosRestantes}min` : `${minutosRestantes}min`; // exibe horas só se houver
};

const gerarNovoId = () =>
  criativos.reduce((maiorId, criativo) => Math.max(maiorId, criativo.id || 0), 0) + 1; // próximo ID sequencial

/* ========================== Banner ========================== */

function banner() {
  console.clear();
  const ascii = (require('figlet')).textSync('CRACKCÉL', { font: 'Standard' });
  console.log(UI.titulo(ascii));
  console.log(UI.fraco('Gerencie suas obras do CRACKCÉL\n'));
  if (mensagem) {
    console.log(mensagem + '\n');
    mensagem = '';
  }
}

/* ========================== Entradas com validação ========================== */
async function lerTextoObrigatorio(pergunta) {
  while (true) {
    const resposta = (await input({ message: pergunta })).trim();// trim para remover espaços em branco
    if (resposta) return resposta;
    console.log(UI.erro('Valor inválido. Tente de novo.\n')); 
  }
}

async function lerMinutos(pergunta, permitirZero = false) {
  while (true) {
    const valor = parseInt(await input({ message: pergunta }), 10); 
    if (Number.isFinite(valor) && (permitirZero ? valor >= 0 : valor > 0)) return valor;
    console.log(UI.erro('Número inválido.\n'));
  }
}

/* ========================== Manipulação de dados ========================== */
async function carregarCriativos() {
  try {
    const dados = await fs.readFile(ARQUIVO, 'utf-8');// lê o arquivo
    const json = JSON.parse(dados);// tenta interpretar como JSON
    criativos = Array.isArray(json) ? json : []; // garante que seja um array
  } catch {
    criativos = [];// se der erro, começa vazio
  }
}

async function salvarCriativos() {
  await fs.writeFile(ARQUIVO, JSON.stringify(criativos, null, 2)); // salva com indentação de 2 espaços
}

async function backupAutomatico() {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);// marcar precisão o momento em que o evento ocorreu
    await fs.mkdir('backups', { recursive: true });// cria a pasta se não existir
    await fs.writeFile(`backups/backup-${timestamp}.json`, JSON.stringify(criativos, null, 2));// salva o backup
  } catch {}
}

/* ========================== Escolher criativo ========================== */
async function escolherCriativo() {
  if (criativos.length === 0) {
    mensagem = UI.aviso('Não há criativos cadastrados.');
    return null;
  }

  const idSelecionado = await selectFixo({
    message: 'Qual criativo?',
    choices: criativos.map((criativo) => ({
      name: `#${criativo.id} ${chalk.white(criativo.nome)} (${corStatus(criativo.status)})`, //exbição do nome e status colorido
      value: criativo.id,
    })),
  });

  const criativo = criativos.find((item) => item.id === idSelecionado);

  // Garantias de estrutura
  criativo.etapas ||= [];
  criativo.inspiracoes ||= [];
  criativo.tempoGastoMin = Number.isFinite(criativo.tempoGastoMin) ? criativo.tempoGastoMin : 0; 
  criativo.status ||= 'planejando';

  return criativo;
}

/* ========================== Ações ========================== */
async function cadastrarCriativo() {
  const nome = await lerTextoObrigatorio('Nome do criativo:');
  const tipo = await lerTextoObrigatorio('Tipo do criativo:');
  const descricao = await lerTextoObrigatorio('Descrição:');

  criativos.push({
    id: gerarNovoId(),
    nome,
    tipo,
    descricao,
    status: 'planejando',
    dataInicio: dataHojeISO(),
    dataFim: null,
    etapas: [], // { nome, concluida, data }
    inspiracoes: [],
    tempoGastoMin: 0,
  });

  mensagem = UI.ok(`Criativo "${nome}" cadastrado.`);
}

async function gerenciarEtapas() {
  const criativo = await escolherCriativo();
  if (!criativo) return;

  while (true) {
    const acaoEtapas = await selectFixo({
      message: `Etapas — ${criativo.nome}`,
      choices: [
        { name: 'Adicionar etapa', value: 'add' },
        { name: 'Marcar/Desmarcar concluídas', value: 'tick' },
        { name: 'Voltar', value: 'back' },
      ],
    });
    if (acaoEtapas === 'back') return;

    if (acaoEtapas === 'add') {
      const nomeEtapa = await lerTextoObrigatorio('Nome da etapa:');
      criativo.etapas.push({ nome: nomeEtapa, concluida: false, data: null });
      if (criativo.status === 'planejando') criativo.status = 'em_andamento';
      mensagem = UI.ok(`Etapa "${nomeEtapa}" adicionada.`);
      continue;
    }

    if (acaoEtapas === 'tick') {
      if (criativo.etapas.length === 0) {
        mensagem = UI.aviso('Este criativo não tem etapas.');
        continue;
      }

      const indicesConcluidos = await checkboxFixo({
        message: 'Marque as concluídas:',
        choices: criativo.etapas.map((etapa, indice) => ({ 
          name: `${etapa.nome}${etapa.concluida ? ' ✓' : ''}`,
          value: indice,
          checked: etapa.concluida,
        })),
        instructions: false,
      });

      const hoje = dataHojeISO();
      criativo.etapas.forEach((etapa, indice) => {
        etapa.concluida = indicesConcluidos.includes(indice);
        etapa.data = etapa.concluida ? hoje : null;
      });

      const todasConcluidas =
        criativo.etapas.length > 0 && criativo.etapas.every((etapa) => etapa.concluida);
      criativo.status = todasConcluidas ? 'concluido' : 'em_andamento';
      criativo.dataFim = todasConcluidas ? hoje : null; // se todas concluídas, define dataFim

      mensagem = UI.ok('Etapas atualizadas.');
    }
  }
}

async function gerenciarInspiracoes() {
  const criativo = await escolherCriativo();
  if (!criativo) return;

  const acaoInspiracao = await selectFixo({
    message: `Inspirações — ${criativo.nome}`,
    choices: [
      { name: 'Adicionar link/nota', value: 'add' },
      { name: 'Listar', value: 'listar' },
      { name: 'Remover', value: 'remover' },
      { name: 'Voltar', value: 'back' },
    ],
  });
  if (acaoInspiracao === 'back') return;

  if (acaoInspiracao === 'add') {
    const texto = await lerTextoObrigatorio('Cole o link ou escreva a nota:');
    criativo.inspiracoes.push(texto);
    mensagem = UI.ok('Inspiração adicionada.');
    return;
  }

  if (acaoInspiracao === 'listar') {
    console.clear();
    console.log(UI.titulo(`Inspirações — ${criativo.nome}\n`));
    if (criativo.inspiracoes.length === 0) {
      console.log(UI.fraco('Nenhuma inspiração ainda.\n'));
    } else {
      criativo.inspiracoes.forEach((insp, i) => console.log(`${i + 1}. ${insp}`));
      console.log('');
    }
    await input({ message: 'Enter para voltar' });
    return;
  }

  if (acaoInspiracao === 'remover') {
    if (criativo.inspiracoes.length === 0) {
      mensagem = UI.aviso('Nada para remover.');
      return;
    }
    const indice = await selectFixo({
      message: 'Qual remover?',
      choices: [
        ...criativo.inspiracoes.map((insp, i) => ({ name: `${i + 1}. ${insp}`, value: i })),// lista as inspirações com índice
        { name: 'Cancelar', value: -1 },
      ],
    });
    if (indice === -1) return;
    criativo.inspiracoes.splice(indice, 1);
    mensagem = UI.ok('Inspiração removida.');
  }
}

async function registrarTempo() {
  const criativo = await escolherCriativo(); 
  if (!criativo) return;

  const acaoTempo = await selectFixo({
    message: `Tempo — ${criativo.nome} | Total: ${formatarMinutos(criativo.tempoGastoMin)}`,// mostra o total atual
    choices: [
      { name: 'Somar minutos', value: 'add' },
      { name: 'Definir total', value: 'set' },
      { name: 'Voltar', value: 'back' },
    ],
  });
  if (acaoTempo === 'back') return;

  if (acaoTempo === 'add') {
    const minutos = await lerMinutos('Minutos a somar (ex: 120):');
    criativo.tempoGastoMin += minutos;
    mensagem = UI.ok(`+${minutos} min → Total ${formatarMinutos(criativo.tempoGastoMin)}`);// mostra o total atualizado
  } else {
    const minutos = await lerMinutos('Novo total em minutos (ex: 120):', true);
    criativo.tempoGastoMin = minutos; 
    mensagem = UI.ok(`Total ajustado para ${formatarMinutos(criativo.tempoGastoMin)}`);
  }
}

async function verGaleria() {
  const concluidos = criativos.filter((c) => c.status === 'concluido');  
  if (concluidos.length === 0) {
    mensagem = UI.aviso('Nenhum criativo concluído ainda.');
    return;
  }

  const idSelecionado = await selectFixo({// lista apenas os concluídos
    message: 'Galeria — escolha',
    choices: [
      ...concluidos.map((criativo) => ({
        name: `#${criativo.id} ${criativo.nome} • ${formatarMinutos(criativo.tempoGastoMin)}`,// mostra o tempo gasto
        value: criativo.id,
      })),
      { name: 'Voltar', value: -1 },
    ],
  });
  if (idSelecionado === -1) return;

  const criativo = criativos.find((c) => c.id === idSelecionado);

  console.clear();
  console.log(UI.titulo('Resumo do Criativo') + '\n');
  console.log(`Nome:   ${chalk.white(criativo.nome)}`);
  console.log(`Tipo:   ${chalk.white(criativo.tipo)}`);
  console.log(`Status: ${corStatus(criativo.status)}`);
  console.log(`Início: ${criativo.dataInicio}  Fim: ${criativo.dataFim || '-'}`);
  console.log(`Tempo:  ${formatarMinutos(criativo.tempoGastoMin)}\n`);

  const totalEtapas = criativo.etapas.length;
  const concluidas = criativo.etapas.filter((etapa) => etapa.concluida).length;// conta as etapas concluídas
  if (totalEtapas) {
    const tabela = new Table({// tabela para exibir as etapas
      head: ['#', 'Etapa', 'Feita', 'Data'].map((h) => chalk.bold(h)),// cabeçalho em negrito
      style: { head: [], border: [] },
    });
    criativo.etapas.forEach((etapa, i) =>// adiciona cada etapa na tabela
      tabela.push([
        (i + 1).toString().padStart(2, ' '),
        etapa.nome,
        etapa.concluida ? chalk.green('✓') : chalk.gray('—'),
        etapa.data || '-',
      ]),
    );
    console.log(tabela.toString() + '\n');// exibe a tabela
  } else {
    console.log(UI.fraco('Sem etapas ainda.\n'));
  }

  if (criativo.inspiracoes.length) {
    console.log(UI.titulo('Inspirações'));
    criativo.inspiracoes.forEach((insp, i) => console.log(`${i + 1}. ${insp}`));// lista as inspirações
    console.log('');
  }
  await input({ message: 'Enter para voltar' });
}

/* ========================== Listar / Filtrar ========================== */
async function listarOuFiltrarCriativos() {
  if (criativos.length === 0) {
    mensagem = UI.aviso('Nenhum criativo cadastrado.');
    return;
  }

  const modo = await selectFixo({
    message: 'Listar/Filtrar',
    choices: [
      { name: 'Todos', value: 'todos' },
      { name: 'Filtrar por STATUS', value: 'status' },
      { name: 'Filtrar por TIPO', value: 'tipo' },
      { name: 'Voltar', value: 'back' },
    ],
  });
  if (modo === 'back') return;

  let lista = [...criativos];

  if (modo === 'status') {
    const statusEscolhido = await selectFixo({
      message: 'Qual status?',
      choices: [
        { name: 'planejando', value: 'planejando' },
        { name: 'em_andamento', value: 'em_andamento' },
        { name: 'concluido', value: 'concluido' },
        { name: 'Voltar', value: 'back' },
      ],
  });
    if (statusEscolhido === 'back') return;
    lista = lista.filter((criativo) => criativo.status === statusEscolhido);
  }

  if (modo === 'tipo') {
    const tiposUnicos = [...new Set(criativos.map((criativo) => criativo.tipo))].filter(Boolean); // tipos únicos e não vazios
    if (tiposUnicos.length === 0) {
      mensagem = UI.aviso('Nenhum tipo para filtrar.');
      return;
    }
    const tipoEscolhido = await selectFixo({// lista os tipos únicos
      message: 'Qual tipo?',
      choices: [...tiposUnicos.map((t) => ({ name: t, value: t })), { name: 'Voltar', value: 'back' }],// mapeia para o formato esperado
    });
    if (tipoEscolhido === 'back') return;
    lista = lista.filter((criativo) => criativo.tipo === tipoEscolhido);// filtra pelo tipo escolhido
  }

  console.clear();
  console.log(UI.titulo('Lista de Criativos') + '\n');

  if (lista.length === 0) {
    console.log('— Sem resultados —\n');
    await input({ message: 'Enter para voltar' });
    return;
  }

  const tabela = new Table({// tabela para exibir os criativos
    head: ['ID', 'Nome', 'Tipo', 'Status', 'Tempo', 'Etapas'].map((h) => chalk.bold(h)),
    style: { head: [], border: [] },
  });

  lista.forEach((criativo) => {// adiciona cada criativo na tabela
    const feitas = (criativo.etapas || []).filter((etapa) => etapa.concluida).length;
    const total = (criativo.etapas || []).length;
    tabela.push([
      criativo.id,
      criativo.nome,
      criativo.tipo,
      criativo.status,
      formatarMinutos(criativo.tempoGastoMin || 0),
      `${feitas}/${total}`,
    ]);
  });

  console.log(tabela.toString() + '\n');
  await input({ message: 'Enter para voltar' });
}

/* ========================== Buscar ========================== */
async function buscarCriativos() {
  if (criativos.length === 0) {
    mensagem = UI.aviso('Nenhum criativo.');
    return;
  }
  const termoBusca = (await input({ message: 'Buscar (nome, tipo, descrição, etapa, inspiração):' }))
    .toLowerCase()
    .trim();
  if (!termoBusca) {
    mensagem = UI.aviso('Busca vazia.');
    return;
  }

  const corresponde = (criativo) =>// verifica se o termo de busca está em algum campo relevante
    [criativo.nome, criativo.tipo, criativo.descricao, ...(criativo.inspiracoes || []), ...(criativo.etapas || []).map((etapa) => etapa.nome)]// cria um array com os campos a serem buscados
      .some((valor) => (valor || '').toLowerCase().includes(termoBusca));// verifica se algum campo contém o termo de busca

  const resultados = criativos.filter(corresponde);// filtra os criativos que correspondem

  console.clear();
  console.log(UI.titulo(`Resultados para "${termoBusca}" (${resultados.length})\n`));
  if (resultados.length === 0) {
    console.log('— Sem resultados —\n');
    await input({ message: 'Enter para voltar' });
    return;
  }

  resultados.forEach((criativo) => {// exibe cada resultado
    const feitas = (criativo.etapas || []).filter((etapa) => etapa.concluida).length;
    const total = (criativo.etapas || []).length;
    console.log(
      `#${criativo.id} | ${criativo.nome} [${criativo.tipo}] — ${criativo.status} — ${formatarMinutos(
        criativo.tempoGastoMin || 0,
      )} — etapas ${feitas}/${total}`,
    );
  });
  console.log('');
  await input({ message: 'Enter para voltar' });
}

/* ========================== Exportar CSV ========================== */
async function localizarDesktop() {// tenta localizar a pasta Desktop em diferentes cenários
  const home = os.homedir();// diretório home do usuário
  const candidatos = [// possíveis caminhos para a área de trabalho
    path.join(home, 'Desktop'),
    path.join(home, 'OneDrive', 'Desktop'),
    path.join(home, 'OneDrive', 'Área de Trabalho'),
    path.join(home, 'Área de Trabalho'),
  ];
  for (const pasta of candidatos) {// verifica cada caminho
    try {
      await fs.access(pasta);
      return pasta;
    } catch {}
  }
  return process.cwd();// se não encontrar, usa o diretório atual
}

function csvCelula(valor) {
  const seguro = String(valor ?? '').replace(/"/g, '""');
  return `"${seguro}"`;
}

async function exportarCSV() {// exporta dois arquivos CSV: visão geral e detalhado
  if (criativos.length === 0) {
    mensagem = 'Nada para exportar.';
    return;
  }

  const separador = ';';
  const BOM = '\ufeff';
  const pastaDesktop = await localizarDesktop();

  // Visão geral
  const cabecalho1 = [
    'ID',
    'Nome',
    'Tipo',
    'Status',
    'Início',
    'Fim',
    'Tempo (min)',
    'Tempo (fmt)',
    'Etapas feitas',
    'Etapas total',
    'Progresso (%)',
  ];
  const linhas1 = [cabecalho1.join(separador)];

  criativos.forEach((criativo) => {
    const etapas = criativo.etapas || [];
    const feitas = etapas.filter((etapa) => etapa.concluida).length;
    const total = etapas.length;
    const progresso = total ? Math.round((feitas / total) * 100) : 0;
    const tempoFmt = formatarMinutos(criativo.tempoGastoMin || 0);

    linhas1.push(
      [
        criativo.id,
        csvCelula(criativo.nome),
        csvCelula(criativo.tipo),
        criativo.status,
        criativo.dataInicio,
        criativo.dataFim || '',
        criativo.tempoGastoMin || 0,
        csvCelula(tempoFmt),
        feitas,
        total,
        progresso,
      ].join(separador),
    );
  });

  await fs.writeFile(path.join(pastaDesktop, 'criativos.csv'), BOM + linhas1.join('\r\n'), 'utf-8');// salva o arquivo CSV

  // Detalhado
  const cabecalho2 = [
    'ID',
    'Nome',
    'Tipo',
    'Status',
    'Início',
    'Fim',
    'Tempo (min)',
    'Tempo (fmt)',
    'Etapas feitas (✓)',
    'Etapas pendentes',
    'Inspirações',
  ];
  const linhas2 = [cabecalho2.join(separador)];

  criativos.forEach((criativo) => {// para cada criativo, prepara as listas de etapas e inspirações
    const etapas = criativo.etapas || [];
    const feitasLista = etapas.filter((e) => e.concluida).map((e) => e.nome).join(' | ');// nomes das etapas concluídas
    const pendentesLista = etapas.filter((e) => !e.concluida).map((e) => e.nome).join(' | ');// nomes das etapas pendentes
    const inspLista = (criativo.inspiracoes || []).join(' | ');// todas as inspirações
    const tempoFmt = formatarMinutos(criativo.tempoGastoMin || 0);// tempo formatado

    linhas2.push(
      [
        criativo.id,
        csvCelula(criativo.nome),
        csvCelula(criativo.tipo),
        criativo.status,
        criativo.dataInicio,
        criativo.dataFim || '',
        criativo.tempoGastoMin || 0,
        csvCelula(tempoFmt),
        csvCelula(feitasLista),
        csvCelula(pendentesLista),
        csvCelula(inspLista),
      ].join(separador),
    );
  });

  await fs.writeFile(
    path.join(pastaDesktop, 'criativos_detalhado.csv'),
    BOM + linhas2.join('\r\n'),
    'utf-8',
  );

  mensagem = `CSV exportado:\n- ${path.join(pastaDesktop, 'criativos.csv')}\n- ${path.join(
    pastaDesktop,
    'criativos_detalhado.csv',// caminho completo dos arquivos exportados
  )}`;
}

/* ========================== Estatísticas ========================== */
async function verEstatisticas() {// mostra estatísticas gerais dos criativos
  if (criativos.length === 0) {
    mensagem = UI.aviso('Nada para calcular.');
    return;
  }

  const totalCriativos = criativos.length;// total de criativos
  const contagemPorStatus = { planejando: 0, em_andamento: 0, concluido: 0 };// contagem inicial por status
  let somaTempo = 0;
  let totalEtapas = 0;
  let totalEtapasConcluidas = 0;

  criativos.forEach((criativo) => {// acumula dados
    contagemPorStatus[criativo.status] = (contagemPorStatus[criativo.status] || 0) + 1;// incrementa o status
    somaTempo += criativo.tempoGastoMin || 0;// acumula o tempo gasto

    const etapas = criativo.etapas || [];// garante que etapas seja um array
    totalEtapas += etapas.length;// acumula o total de etapas
    totalEtapasConcluidas += etapas.filter((etapa) => etapa.concluida).length;// acumula as etapas concluídas
  });

  const mediaTempo = totalCriativos ? Math.round(somaTempo / totalCriativos) : 0;// média de tempo por criativo
  const progressoGeral = totalEtapas
    ? Math.round((totalEtapasConcluidas / totalEtapas) * 100)
    : 0;
  const barras = (n) => '█'.repeat(n);// função para gerar barras visuais

  console.clear();
  console.log(UI.titulo('Estatísticas') + '\n');
  console.log(`Criativos: ${totalCriativos}`);
  console.log(`Tempo total: ${somaTempo} min (média ${mediaTempo} min/criativo)`);
  console.log(`Progresso geral de etapas: ${progressoGeral}%\n`);
  console.log(`Status:
  planejando   ${contagemPorStatus.planejando} ${chalk.yellow(barras(contagemPorStatus.planejando))}
  em_andamento ${contagemPorStatus.em_andamento} ${chalk.cyan(barras(contagemPorStatus.em_andamento))}
  concluido    ${contagemPorStatus.concluido} ${chalk.green(barras(contagemPorStatus.concluido))}\n`);
  await input({ message: 'Enter para voltar' });
}

/* ========================== Remover (multi) ========================== */
async function removerCriativo() {
  if (criativos.length === 0) {
    mensagem = UI.aviso('Não há criativos para remover.');
    return;
  }

  const idsSelecionados = await checkboxFixo({
    message: 'Selecione criativos para remover (Espaço marca, Enter confirma):',
    choices: criativos.map((criativo) => ({ name: `#${criativo.id} ${criativo.nome}`, value: criativo.id })),
    instructions: false,
  });
  if (!idsSelecionados || idsSelecionados.length === 0) {
    mensagem = UI.aviso('Nada selecionado.');
    return;
  }

  const confirmacao = await selectFixo({
    message: `Confirmar remoção de ${idsSelecionados.length} item(ns)?`,
    choices: [
      { name: 'Não', value: 'n' },
      { name: 'Sim, remover', value: 's' },
    ],
  });
  if (confirmacao !== 's') {
    mensagem = UI.aviso('Remoção cancelada.');
    return;
  }

  criativos = criativos.filter((criativo) => !idsSelecionados.includes(criativo.id));// remove os selecionados
  mensagem = UI.ok('Criativos removidos.');
}

/* ========================== Loop principal ========================== */
async function start() {
  await carregarCriativos();
  await backupAutomatico();

  while (true) {
    banner();
    await salvarCriativos();

    const opcao = await selectFixo({
      message: 'Menu >',
      choices: [
        { name: '🦙--Cadastrar criativo', value: 'cad' },
        { name: '🚩--Etapas', value: 'etp' },
        { name: '✨--Inspirações', value: 'insp' },
        { name: '⏳--Tempo', value: 'tmp' },
        { name: '📃--Listar/Filtrar criativos', value: 'list' },
        { name: '🔎--Buscar', value: 'busca' },
        { name: '📈--Estatísticas', value: 'stats' },
        { name: '📄--Exportar CSV', value: 'csv' },
        { name: '🖼️ --Galeria (concluídos)', value: 'gal' },
        { name: '❌--Remover criativos', value: 'del' },
        { name: 'Sair', value: 'bye' },
      ],
    });

    switch (opcao) {
      case 'cad':
        await cadastrarCriativo();
        break;
      case 'etp':
        await gerenciarEtapas();
        break;
      case 'insp':
        await gerenciarInspiracoes();
        break;
      case 'tmp':
        await registrarTempo();
        break;
      case 'list':
        await listarOuFiltrarCriativos();
        break;
      case 'busca':
        await buscarCriativos();
        break;
      case 'stats':
        await verEstatisticas();
        break;
      case 'csv':
        await exportarCSV();
        break;
      case 'gal':
        await verGaleria();
        break;
      case 'del':
        await removerCriativo();
        break;
      case 'bye':
        console.log('\n-----------------------');
        console.log(chalk.bold('Até a próxima!'));
        console.log('-----------------------\n');
        return;
    }
  }
}

start();

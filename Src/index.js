// CRACKCÉL — Gerenciador de Criativos
// Requisitos: @inquirer/prompts, chalk@4, figlet, cli-table3

const { select, input, checkbox } = require('@inquirer/prompts');
const fs = require('fs').promises;
const chalk = require('chalk');
const Table = require('cli-table3');
const os = require('os');
const path = require('path');

let mensagem = chalk.cyan('Bem-vindo ao App CRACKCÉL');
let listaDeCriativos = [];
const NOME_ARQUIVO_JSON = 'dados.json';

/* ========================== Menu Bonito ========================== */
const LARGURA_COLUNA_LABEL = 26; // largura fixa para alinhar dicas

function criarSeparador(titulo = '') { // linha horizontal com título opcional
  const linha = '─'.repeat(Math.max(4, LARGURA_COLUNA_LABEL - titulo.length));
  const texto = titulo ? ` ${titulo} ` : '';
  return { name: chalk.gray(`┈┈${texto}${linha}`), disabled: true };
}

function criarOpcao({ icone = '•', rotulo, valor, cor = chalk.cyan, dica = '' }) {
  const colunaRotulo = cor.bold(rotulo.padEnd(LARGURA_COLUNA_LABEL));
  const colunaDica = dica ? chalk.gray(dica) : '';
  return { name: `${icone}  ${colunaRotulo}${colunaDica}`, value: valor };
}

async function selectBonito({ message, choices }) {// select com header, footer e instruções
  const opcoesDecoradas = [criarSeparador('MENU'), ...choices, criarSeparador()];
  return select({
    message: chalk.bold.cyan(message) + chalk.dim('  (↑↓ mover • Enter escolher)'),
    choices: opcoesDecoradas,
    pageSize: opcoesDecoradas.length,
    loop: false,
  });
}

// limpa tela (e o histórico/scrollback)
function limparTela(comScrollback = true) {
  if (comScrollback) {
    // limpa buffer + scrollback e move o cursor pro topo
    process.stdout.write('\x1B[2J\x1B[3J\x1B[H');
  } else {
    // só limpa a tela visível
    process.stdout.write('\x1B[2J\x1B[H');
  }
}

async function checkboxBonito({ message, choices, instructions = false }) {
  const opcoesDecoradas = [criarSeparador('SELECIONE'), ...choices, criarSeparador()];
  return checkbox({
    message: chalk.bold.cyan(message) + chalk.dim('  (Espaço marca • Enter confirma)'),
    choices: opcoesDecoradas,
    instructions,
    pageSize: opcoesDecoradas.length,
    loop: false,
  });
}

/* ========================== Estilo/UI ========================== */
const UI = {
  titulo: (texto) => chalk.bold.cyan(texto),
  ok: (texto) => '✅ ' + chalk.bold.green(texto),
  erro: (texto) => '❌ ' + chalk.bold.red(texto),
  aviso: (texto) => '⚠️  ' + chalk.bold.yellow(texto),
  fraco: (texto) => chalk.dim(texto),
};

function colorirStatus(statusDoCriativo) { 
  if (statusDoCriativo === 'concluido') return chalk.green('CONCLUÍDO');
  if (statusDoCriativo === 'em_andamento') return chalk.cyan('EM ANDAMENTO');
  return chalk.yellow('PLANEJANDO');
}

/* ========================== Utilidades ========================== */
const obterDataHojeISO = () => new Date().toISOString().slice(0, 10); // filtro de data

function formatarMinutos(totalDeMinutos = 0) {// formata minutos em "Xh Ymin" ou "Ymin"
  const horasInteiras = Math.floor(totalDeMinutos / 60);// arrendonda para baixo
  const minutosRestantes = totalDeMinutos % 60;
  return horasInteiras ? `${horasInteiras}h ${minutosRestantes}min` : `${minutosRestantes}min`;
}

function gerarProximoId() {// gera próximo ID incremental
  const maiorId = listaDeCriativos.reduce(
    (maiorAteAgora, criativoAtual) => Math.max(maiorAteAgora, criativoAtual.id || 0),
    0
  );
  return maiorId + 1;
}

/* ========================== Banner ========================== */
function exibirBanner() {
  limparTela(true); 
  const textoAscii = (require('figlet')).textSync('CRACKCÉL', { font: 'Standard' }); //aparecer o nome em ASCII
  console.log(UI.titulo(textoAscii)); // título estilizado
  console.log(UI.fraco('Gerencie suas obras do CRACKCÉL\n')); // subtítulo estilizado
  if (mensagem) {// exibe mensagem pendente
    console.log(mensagem + '\n');
    mensagem = '';
  }
}

/* ========================== Entradas com validação ========================== */
async function lerTextoObrigatorio(pergunta) {
  while (true) {
    const resposta = (await input({ message: pergunta })).trim();// remove espaços
    if (resposta) return resposta;
    console.log(UI.erro('Valor inválido. Tente de novo.\n'));
  }
}

async function lerNumeroDeMinutos(pergunta, permitirZero = false) {
  while (true) {
    const valorDigitado = parseInt(await input({ message: pergunta }), 10); // converte para inteiro
    const numeroValido = 
      Number.isFinite(valorDigitado) && (permitirZero ? valorDigitado >= 0 : valorDigitado > 0);// valida número
    if (numeroValido) return valorDigitado;// retorna número válido
    console.log(UI.erro('Número inválido.\n'));
  }
}

/* ========================== Persistência ========================== */
async function carregarCriativosDoArquivo() {
  try {
    const conteudo = await fs.readFile(NOME_ARQUIVO_JSON, 'utf-8');// lê arquivo
    const jsonLido = JSON.parse(conteudo);// converte para JSON
    listaDeCriativos = Array.isArray(jsonLido) ? jsonLido : []; // valida array
  } catch {
    listaDeCriativos = [];// arquivo não existe ou erro de leitura
  }
}

async function salvarCriativosNoArquivo() {
  await fs.writeFile(NOME_ARQUIVO_JSON, JSON.stringify(listaDeCriativos, null, 2));// salva JSON formatado
}

async function criarBackupAutomatico() {
  try {
    const carimbo = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);// formata data
    await fs.mkdir('backups', { recursive: true });// cria pasta se não existir
    await fs.writeFile(`backups/backup-${carimbo}.json`, JSON.stringify(listaDeCriativos, null, 2));// salva backup
  } catch {}
}

/* ========================== Selecionar Criativo ========================== */
async function escolherCriativo() {
  if (listaDeCriativos.length === 0) {
    mensagem = UI.aviso('Não há criativos cadastrados.');
    return null;
  }

  const idSelecionado = await selectBonito({
    message: 'Qual criativo?',
    choices: listaDeCriativos.map((criativoItem) => // opções decoradas
      criarOpcao({
        icone: '🎨',
        cor: chalk.white,
        rotulo: `#${criativoItem.id} ${criativoItem.nome} (${colorirStatus(criativoItem.status)})`,
        valor: criativoItem.id,
      })
    ),
  });

  const criativoSelecionado = listaDeCriativos.find(
    (criativoItem) => criativoItem.id === idSelecionado
  );

  // garantias de campos
  criativoSelecionado.etapas ||= []; // se undefined, inicializa como array vazio
  criativoSelecionado.inspiracoes ||= []; 
  criativoSelecionado.tempoGastoMin = Number.isFinite(criativoSelecionado.tempoGastoMin) 
    ? criativoSelecionado.tempoGastoMin // se for número, mantém, senão inicializa com 0
    : 0;
  criativoSelecionado.status ||= 'planejando';// se undefined, inicializa como 'planejando'

  return criativoSelecionado;// retorna o criativo selecionado
}

/* ========================== Duplicatas (nome+tipo+descrição) ========================== */
const normalizarTexto = (texto) => (texto || '').trim().toLowerCase(); // remove espaços e converte para minúsculas

function existeCriativoIgual(nome, tipo, descricao) { // verifica duplicatas
  const nomeNormalizado = normalizarTexto(nome);
  const tipoNormalizado = normalizarTexto(tipo);
  const descricaoNormalizada = normalizarTexto(descricao);

  return listaDeCriativos.some(
    (criativoItem) =>
      normalizarTexto(criativoItem.nome) === nomeNormalizado &&// compara campos normalizados
      normalizarTexto(criativoItem.tipo) === tipoNormalizado &&
      normalizarTexto(criativoItem.descricao) === descricaoNormalizada // todos devem ser iguais
  );
}

/* ========================== Ações ========================== */
async function cadastrarCriativo() {
  const nomeCriativo = await lerTextoObrigatorio('Nome do criativo:');
  const tipoCriativo = await lerTextoObrigatorio('Tipo do criativo:');
  const descricaoCriativo = await lerTextoObrigatorio('Descrição:');

  if (existeCriativoIgual(nomeCriativo, tipoCriativo, descricaoCriativo)) {// verifica duplicata
    mensagem = UI.erro('Já existe um criativo com o mesmo NOME, TIPO e DESCRIÇÃO.');
    return;
  }

  listaDeCriativos.push({
    id: gerarProximoId(),
    nome: nomeCriativo,
    tipo: tipoCriativo,
    descricao: descricaoCriativo,
    status: 'planejando',
    dataInicio: obterDataHojeISO(),
    dataFim: null,
    etapas: [],
    inspiracoes: [],
    tempoGastoMin: 0,
  });

  mensagem = UI.ok(`Criativo "${nomeCriativo}" cadastrado.`);
}

async function gerenciarEtapas() {
  const criativoSelecionado = await escolherCriativo();
  if (!criativoSelecionado) return;

  while (true) {
    const acaoEtapas = await selectBonito({
      message: `Etapas — ${criativoSelecionado.nome}`,
      choices: [
        criarOpcao({ icone: '➕', cor: chalk.green, rotulo: 'Adicionar etapa', valor: 'add' }),
        criarOpcao({
          icone: '✅',
          cor: chalk.cyan,
          rotulo: 'Marcar/Desmarcar concluídas',
          valor: 'tick',
        }),
        criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Voltar', valor: 'back' }),
      ],
    });
    if (acaoEtapas === 'back') return;

    if (acaoEtapas === 'add') {
      const nomeDaEtapa = await lerTextoObrigatorio('Nome da etapa:');
      criativoSelecionado.etapas.push({ nome: nomeDaEtapa, concluida: false, data: null });
      if (criativoSelecionado.status === 'planejando') {
        criativoSelecionado.status = 'em_andamento';
      }
      mensagem = UI.ok(`Etapa "${nomeDaEtapa}" adicionada.`);
      continue;
    }

    if (acaoEtapas === 'tick') {
      if (criativoSelecionado.etapas.length === 0) {
        mensagem = UI.aviso('Este criativo não tem etapas.');
        continue;
      }

      const indicesConcluidos = await checkboxBonito({
        message: 'Marque as concluídas',
        choices: criativoSelecionado.etapas.map((etapaItem, indiceEtapa) =>
          criarOpcao({
            icone: etapaItem.concluida ? '✓' : '·',// ícone condicional
            cor: etapaItem.concluida ? chalk.green : chalk.white,// cor condicional
            rotulo: etapaItem.nome,// rótulo é o nome da etapa
            valor: indiceEtapa,// valor é o índice da etapa
          })
        ),
        instructions: false,// desativa instruções
      });

      const dataDeHoje = obterDataHojeISO();
      criativoSelecionado.etapas.forEach((etapaItem, indiceEtapa) => {// atualiza cada etapa
        etapaItem.concluida = indicesConcluidos.includes(indiceEtapa);
        etapaItem.data = etapaItem.concluida ? dataDeHoje : null;// define data se concluída
      });

      const todasAsEtapasConcluidas =
        criativoSelecionado.etapas.length > 0 &&
        criativoSelecionado.etapas.every((etapaItem) => etapaItem.concluida);// verifica se todas concluídas
      criativoSelecionado.status = todasAsEtapasConcluidas ? 'concluido' : 'em_andamento';
      criativoSelecionado.dataFim = todasAsEtapasConcluidas ? dataDeHoje : null;

      mensagem = UI.ok('Etapas atualizadas.');
    }
  }
}

async function gerenciarInspiracoes() {
  const criativoSelecionado = await escolherCriativo();
  if (!criativoSelecionado) return;

  const acaoInspiracao = await selectBonito({
    message: `Inspirações — ${criativoSelecionado.nome}`,
    choices: [
      criarOpcao({ icone: '➕', cor: chalk.green, rotulo: 'Adicionar link/nota', valor: 'add' }),
      criarOpcao({ icone: '📝', cor: chalk.white, rotulo: 'Listar', valor: 'listar' }),
      criarOpcao({ icone: '🗑️', cor: chalk.red, rotulo: 'Remover', valor: 'remover' }),
      criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Voltar', valor: 'back' }),
    ],
  });
  if (acaoInspiracao === 'back') return;

  if (acaoInspiracao === 'add') {
    const textoInspiracao = await lerTextoObrigatorio('Cole o link ou escreva a nota:');
    criativoSelecionado.inspiracoes.push(textoInspiracao);
    mensagem = UI.ok('Inspiração adicionada.');
    return;
  }

  if (acaoInspiracao === 'listar') {
    console.clear();
    console.log(UI.titulo(`Inspirações — ${criativoSelecionado.nome}\n`));
    if (criativoSelecionado.inspiracoes.length === 0) {
      console.log(UI.fraco('Nenhuma inspiração ainda.\n'));
    } else {
      criativoSelecionado.inspiracoes.forEach((textoInspiracao, indiceInspiracao) => // exibe cada inspiração
        console.log(`${indiceInspiracao + 1}. ${textoInspiracao}`)
      );
      console.log('');
    }
    await input({ message: 'Enter para voltar' });
    return;
  }

  if (acaoInspiracao === 'remover') {
    if (criativoSelecionado.inspiracoes.length === 0) {
      mensagem = UI.aviso('Nada para remover.');
      return;
    }
    const indiceEscolhido = await selectBonito({// escolhe qual remover
      message: 'Qual remover?',
      choices: [
        ...criativoSelecionado.inspiracoes.map((textoInspiracao, indiceInspiracao) =>
          criarOpcao({
            icone: '•',
            cor: chalk.white,
            rotulo: `${indiceInspiracao + 1}. ${textoInspiracao}`,
            valor: indiceInspiracao,
          })
        ),
        criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Cancelar', valor: -1 }),
      ],
    });
    if (indiceEscolhido === -1) return;
    criativoSelecionado.inspiracoes.splice(indiceEscolhido, 1);
    mensagem = UI.ok('Inspiração removida.');
  }
}

async function registrarTempo() {// adicionar ou definir tempo
  const criativoSelecionado = await escolherCriativo();
  if (!criativoSelecionado) return;

  const acaoTempo = await selectBonito({
    message: `Tempo — ${criativoSelecionado.nome} | Total: ${formatarMinutos(
      criativoSelecionado.tempoGastoMin
    )}`,
    choices: [
      criarOpcao({ icone: '➕', cor: chalk.green, rotulo: 'Somar minutos', valor: 'add' }),
      criarOpcao({ icone: '📝', cor: chalk.white, rotulo: 'Definir total', valor: 'set' }),
      criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Voltar', valor: 'back' }),
    ],
  });
  if (acaoTempo === 'back') return;

  if (acaoTempo === 'add') {
    const minutosParaSomar = await lerNumeroDeMinutos('Minutos a somar (ex: 120):');
    criativoSelecionado.tempoGastoMin += minutosParaSomar;
    mensagem = UI.ok(
      `+${minutosParaSomar} min → Total ${formatarMinutos(criativoSelecionado.tempoGastoMin)}`
    );
  } else {
    const novoTotalMinutos = await lerNumeroDeMinutos('Novo total em minutos (ex: 120):', true);
    criativoSelecionado.tempoGastoMin = novoTotalMinutos;
    mensagem = UI.ok(
      `Total ajustado para ${formatarMinutos(criativoSelecionado.tempoGastoMin)}`
    );
  }
}

async function verGaleria() {
  const criativosConcluidos = listaDeCriativos.filter(
    (criativoItem) => criativoItem.status === 'concluido'
  );
  if (criativosConcluidos.length === 0) {
    mensagem = UI.aviso('Nenhum criativo concluído ainda.');
    return;
  }

  const idSelecionado = await selectBonito({
    message: 'Galeria — escolha',
    choices: [
      ...criativosConcluidos.map((criativoItem) =>
        criarOpcao({// opções decoradas
          icone: '🖼️',
          cor: chalk.white,
          rotulo: `#${criativoItem.id} ${criativoItem.nome} • ${formatarMinutos( // tempo gasto
            criativoItem.tempoGastoMin
          )}`,
          valor: criativoItem.id,
        })
      ),
      criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Voltar', valor: -1 }),
    ],
  });
  if (idSelecionado === -1) return;

  const criativoSelecionado = listaDeCriativos.find(
    (criativoItem) => criativoItem.id === idSelecionado
  );

  console.clear();
  console.log(UI.titulo('Resumo do Criativo') + '\n');// título estilizado
  console.log(`Nome:   ${chalk.white(criativoSelecionado.nome)}`);// detalhes
  console.log(`Tipo:   ${chalk.white(criativoSelecionado.tipo)}`);
  console.log(`Status: ${colorirStatus(criativoSelecionado.status)}`);
  console.log(`Início: ${criativoSelecionado.dataInicio}  Fim: ${criativoSelecionado.dataFim || '-'}`);
  console.log(`Tempo:  ${formatarMinutos(criativoSelecionado.tempoGastoMin)}\n`);

  const totalDeEtapas = criativoSelecionado.etapas.length;// total de etapas
  if (totalDeEtapas) {
    const tabelaDeEtapas = new Table({
      head: ['#', 'Etapa', 'Feita', 'Data'].map((cab) => chalk.bold(cab)),// cabeçalho
      style: { head: [], border: [] },
    });
    criativoSelecionado.etapas.forEach((etapaItem, indiceEtapa) =>// para cada etapa
      tabelaDeEtapas.push([// adiciona linha para cada etapa
        (indiceEtapa + 1).toString().padStart(2, ' '),
        etapaItem.nome,
        etapaItem.concluida ? chalk.green('✓') : chalk.gray('—'),// ícone condicional
        etapaItem.data || '-',
      ])
    );
    console.log(tabelaDeEtapas.toString() + '\n');// exibe tabela
  } else {
    console.log(UI.fraco('Sem etapas ainda.\n'));// mensagem se não houver etapas
  }

  if (criativoSelecionado.inspiracoes.length) {// exibe inspirações se houver
    console.log(UI.titulo('Inspirações'));// título estilizado
    criativoSelecionado.inspiracoes.forEach((textoInspiracao, indiceInspiracao) =>
      console.log(`${indiceInspiracao + 1}. ${textoInspiracao}`)// exibe cada inspiração
    );
    console.log('');
  }
  await input({ message: 'Enter para voltar' });
}

/* ========================== Listar / Filtrar ========================== */
async function listarOuFiltrarCriativos() {
  if (listaDeCriativos.length === 0) {
    mensagem = UI.aviso('Nenhum criativo cadastrado.');
    return;
  }

  const modoDeLista = await selectBonito({ // escolher modo de listagem
    message: 'Listar/Filtrar',
    choices: [
      criarOpcao({ icone: '📃', cor: chalk.white, rotulo: 'Todos', valor: 'todos' }),
      criarOpcao({ icone: '🏷️', cor: chalk.cyan, rotulo: 'Filtrar por STATUS', valor: 'status' }),
      criarOpcao({ icone: '🧩', cor: chalk.yellow, rotulo: 'Filtrar por TIPO', valor: 'tipo' }),
      criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Voltar', valor: 'back' }),
    ],
  });
  if (modoDeLista === 'back') return;

  let listaFiltrada = [...listaDeCriativos];

  if (modoDeLista === 'status') {
    const statusEscolhido = await selectBonito({
      message: 'Qual status?',
      choices: [
        criarOpcao({ icone: '•', rotulo: 'planejando', valor: 'planejando' }),
        criarOpcao({ icone: '•', rotulo: 'em_andamento', valor: 'em_andamento' }),
        criarOpcao({ icone: '•', rotulo: 'concluido', valor: 'concluido' }),
        criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Voltar', valor: 'back' }),
      ],
    });
    if (statusEscolhido === 'back') return;
    listaFiltrada = listaFiltrada.filter(
      (criativoItem) => criativoItem.status === statusEscolhido
    );
  }

  if (modoDeLista === 'tipo') {// filtrar por tipo
    const tiposUnicos = [...new Set(listaDeCriativos.map((criativoItem) => criativoItem.tipo))].filter(Boolean);
    if (tiposUnicos.length === 0) {
      mensagem = UI.aviso('Nenhum tipo para filtrar.');
      return;
    }
    const tipoEscolhido = await selectBonito({
      message: 'Qual tipo?',
      choices: [
        ...tiposUnicos.map((tipoUnico) =>
          criarOpcao({ icone: '•', rotulo: tipoUnico, valor: tipoUnico })
        ),
        criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Voltar', valor: 'back' }),
      ],
    });
    if (tipoEscolhido === 'back') return;
    listaFiltrada = listaFiltrada.filter((criativoItem) => criativoItem.tipo === tipoEscolhido);
  }

  console.clear();
  console.log(UI.titulo('Lista de Criativos') + '\n');

  if (listaFiltrada.length === 0) {
    console.log('— Sem resultados —\n');
    await input({ message: 'Enter para voltar' });
    return;
  }

  const tabelaDeCriativos = new Table({
    head: ['ID', 'Nome', 'Tipo', 'Status', 'Tempo', 'Etapas'].map((cab) => chalk.bold(cab)),
    style: { head: [], border: [] },
  });

  listaFiltrada.forEach((criativoItem) => {
    const etapasConcluidas = (criativoItem.etapas || []).filter((etapaItem) => etapaItem.concluida).length;
    const totalDeEtapas = (criativoItem.etapas || []).length;
    tabelaDeCriativos.push([
      criativoItem.id,
      criativoItem.nome,
      criativoItem.tipo,
      criativoItem.status,
      formatarMinutos(criativoItem.tempoGastoMin || 0),
      `${etapasConcluidas}/${totalDeEtapas}`,
    ]);
  });

  console.log(tabelaDeCriativos.toString() + '\n');
  await input({ message: 'Enter para voltar' });
}

/* ========================== Buscar ========================== */
async function buscarCriativos() {
  if (listaDeCriativos.length === 0) {
    mensagem = UI.aviso('Nenhum criativo.');
    return;
  }
  const termoDeBusca = (await input({ message: 'Buscar (nome, tipo, descrição, etapa, inspiração):' }))
    .toLowerCase()
    .trim();
  if (!termoDeBusca) {
    mensagem = UI.aviso('Busca vazia.');
    return;
  }

  const criativoCorrespondeAoTermo = (criativoItem) =>
    [
      criativoItem.nome,
      criativoItem.tipo,
      criativoItem.descricao,
      ...(criativoItem.inspiracoes || []),
      ...(criativoItem.etapas || []).map((etapaItem) => etapaItem.nome),
    ].some((valorCampo) => (valorCampo || '').toLowerCase().includes(termoDeBusca));

  const resultadosEncontrados = listaDeCriativos.filter(criativoCorrespondeAoTermo);

  console.clear();
  console.log(UI.titulo(`Resultados para "${termoDeBusca}" (${resultadosEncontrados.length})\n`));
  if (resultadosEncontrados.length === 0) {
    console.log('— Sem resultados —\n');
    await input({ message: 'Enter para voltar' });
    return;
  }

  resultadosEncontrados.forEach((criativoItem) => {
    const etapasConcluidas = (criativoItem.etapas || []).filter((etapaItem) => etapaItem.concluida).length;
    const totalDeEtapas = (criativoItem.etapas || []).length;
    console.log(
      `#${criativoItem.id} | ${criativoItem.nome} [${criativoItem.tipo}] — ${criativoItem.status} — ${formatarMinutos(
        criativoItem.tempoGastoMin || 0
      )} — etapas ${etapasConcluidas}/${totalDeEtapas}`
    );
  });
  console.log('');
  await input({ message: 'Enter para voltar' });
}

/* ========================== Exportar CSV ========================== */
async function localizarDiretorioDesktop() {
  const diretorioHome = os.homedir();
  const possiveisPastas = [
    path.join(diretorioHome, 'Desktop'),
    path.join(diretorioHome, 'OneDrive', 'Desktop'),
    path.join(diretorioHome, 'OneDrive', 'Área de Trabalho'),
    path.join(diretorioHome, 'Área de Trabalho'),
  ];
  for (const caminhoPasta of possiveisPastas) {
    try {
      await fs.access(caminhoPasta);
      return caminhoPasta;
    } catch {}
  }
  return process.cwd();
}

function csvCelula(valor) {
  const textoSeguro = String(valor ?? '').replace(/"/g, '""');
  return `"${textoSeguro}"`;
}

async function exportarCSV() {
  if (listaDeCriativos.length === 0) {
    mensagem = 'Nada para exportar.';
    return;
  }

  const SEPARADOR = ';';
  const BOM_UTF8 = '\ufeff';
  const pastaDesktop = await localizarDiretorioDesktop();

  // visão geral
  const cabecalhoGeral = [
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
  const linhasGerais = [cabecalhoGeral.join(SEPARADOR)];

  listaDeCriativos.forEach((criativoItem) => {
    const etapas = criativoItem.etapas || [];
    const quantidadeConcluidas = etapas.filter((etapaItem) => etapaItem.concluida).length;
    const quantidadeTotal = etapas.length;
    const percentualProgresso = quantidadeTotal
      ? Math.round((quantidadeConcluidas / quantidadeTotal) * 100)
      : 0;
    const tempoFormatado = formatarMinutos(criativoItem.tempoGastoMin || 0);

    linhasGerais.push(
      [
        criativoItem.id,
        csvCelula(criativoItem.nome),
        csvCelula(criativoItem.tipo),
        criativoItem.status,
        criativoItem.dataInicio,
        criativoItem.dataFim || '',
        criativoItem.tempoGastoMin || 0,
        csvCelula(tempoFormatado),
        quantidadeConcluidas,
        quantidadeTotal,
        percentualProgresso,
      ].join(SEPARADOR)
    );
  });

  await fs.writeFile(
    path.join(pastaDesktop, 'criativos.csv'),
    BOM_UTF8 + linhasGerais.join('\r\n'),
    'utf-8'
  );

  // detalhado
  const cabecalhoDetalhado = [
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
  const linhasDetalhadas = [cabecalhoDetalhado.join(SEPARADOR)];

  listaDeCriativos.forEach((criativoItem) => {
    const etapas = criativoItem.etapas || [];
    const listaNomesConcluidas = etapas.filter((e) => e.concluida).map((e) => e.nome).join(' | ');
    const listaNomesPendentes = etapas.filter((e) => !e.concluida).map((e) => e.nome).join(' | ');
    const listaInspiracoes = (criativoItem.inspiracoes || []).join(' | ');
    const tempoFormatado = formatarMinutos(criativoItem.tempoGastoMin || 0);

    linhasDetalhadas.push(
      [
        criativoItem.id,
        csvCelula(criativoItem.nome),
        csvCelula(criativoItem.tipo),
        criativoItem.status,
        criativoItem.dataInicio,
        criativoItem.dataFim || '',
        criativoItem.tempoGastoMin || 0,
        csvCelula(tempoFormatado),
        csvCelula(listaNomesConcluidas),
        csvCelula(listaNomesPendentes),
        csvCelula(listaInspiracoes),
      ].join(SEPARADOR)
    );
  });

  await fs.writeFile(
    path.join(pastaDesktop, 'criativos_detalhado.csv'),
    BOM_UTF8 + linhasDetalhadas.join('\r\n'),
    'utf-8'
  );

  mensagem = `CSV exportado:\n- ${path.join(pastaDesktop, 'criativos.csv')}\n- ${path.join(
    pastaDesktop,
    'criativos_detalhado.csv'
  )}`;
}

/* ========================== Estatísticas ========================== */
async function verEstatisticas() {
  if (listaDeCriativos.length === 0) {
    mensagem = UI.aviso('Nada para calcular.');
    return;
  }

  const quantidadeDeCriativos = listaDeCriativos.length;
  const contagemPorStatus = { planejando: 0, em_andamento: 0, concluido: 0 };
  let somaDeMinutos = 0;
  let totalDeEtapas = 0;
  let totalDeEtapasConcluidas = 0;

  listaDeCriativos.forEach((criativoItem) => {
    contagemPorStatus[criativoItem.status] = (contagemPorStatus[criativoItem.status] || 0) + 1;
    somaDeMinutos += criativoItem.tempoGastoMin || 0;

    const etapas = criativoItem.etapas || [];
    totalDeEtapas += etapas.length;
    totalDeEtapasConcluidas += etapas.filter((etapaItem) => etapaItem.concluida).length;
  });

  const mediaDeMinutos = quantidadeDeCriativos
    ? Math.round(somaDeMinutos / quantidadeDeCriativos)
    : 0;
  const progressoGeral =
    totalDeEtapas ? Math.round((totalDeEtapasConcluidas / totalDeEtapas) * 100) : 0;
  const desenharBarra = (numero) => '█'.repeat(numero);

  console.clear();
  console.log(UI.titulo('Estatísticas') + '\n');
  console.log(`Criativos: ${quantidadeDeCriativos}`);
  console.log(`Tempo total: ${somaDeMinutos} min (média ${mediaDeMinutos} min/criativo)`);
  console.log(`Progresso geral de etapas: ${progressoGeral}%\n`);
  console.log(`Status:
  planejando   ${contagemPorStatus.planejando} ${chalk.yellow(desenharBarra(contagemPorStatus.planejando))}
  em_andamento ${contagemPorStatus.em_andamento} ${chalk.cyan(desenharBarra(contagemPorStatus.em_andamento))}
  concluido    ${contagemPorStatus.concluido} ${chalk.green(desenharBarra(contagemPorStatus.concluido))}\n`);
  await input({ message: 'Enter para voltar' });
}

/* ========================== Remover (multi) ========================== */
async function removerCriativo() {
  if (listaDeCriativos.length === 0) {
    mensagem = UI.aviso('Não há criativos para remover.');
    return;
  }

  const idsSelecionadosParaRemocao = await checkboxBonito({
    message: 'Selecione criativos para remover',
    choices: listaDeCriativos.map((criativoItem) =>
      criarOpcao({
        icone: '🗑️',
        cor: chalk.white,
        rotulo: `#${criativoItem.id} ${criativoItem.nome}`,
        valor: criativoItem.id,
      })
    ),
    instructions: false,
  });
  if (!idsSelecionadosParaRemocao || idsSelecionadosParaRemocao.length === 0) {
    mensagem = UI.aviso('Nada selecionado.');
    return;
  }

  const confirmacao = await selectBonito({
    message: `Confirmar remoção de ${idsSelecionadosParaRemocao.length} item(ns)?`,
    choices: [
      criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Não', valor: 'n' }),
      criarOpcao({ icone: '🗑️', cor: chalk.red, rotulo: 'Sim, remover', valor: 's' }),
    ],
  });
  if (confirmacao !== 's') {
    mensagem = UI.aviso('Remoção cancelada.');
    return;
  }

  listaDeCriativos = listaDeCriativos.filter(
    (criativoItem) => !idsSelecionadosParaRemocao.includes(criativoItem.id)
  );
  mensagem = UI.ok('Criativos removidos.');
}

/* ========================== Loop principal ========================== */
async function start() {
  await carregarCriativosDoArquivo();
  await criarBackupAutomatico();

  while (true) {
    exibirBanner();
    await salvarCriativosNoArquivo();

    const opcaoEscolhida = await selectBonito({
      message: 'Menu',
      choices: [
        criarOpcao({ icone: '🦙', cor: chalk.cyan, rotulo: 'Cadastrar criativo', valor: 'cad', dica: '[novo]' }),
        criarOpcao({ icone: '🚩', cor: chalk.red, rotulo: 'Etapas', valor: 'etp' }),
        criarOpcao({ icone: '✨', cor: chalk.yellow, rotulo: 'Inspirações', valor: 'insp' }),
        criarOpcao({ icone: '⏳', cor: chalk.magenta, rotulo: 'Tempo', valor: 'tmp' }),
        criarOpcao({ icone: '📃', cor: chalk.white, rotulo: 'Listar/Filtrar criativos', valor: 'list' }),
        criarOpcao({ icone: '🔎', cor: chalk.green, rotulo: 'Buscar', valor: 'busca' }),
        criarOpcao({ icone: '📈', cor: chalk.blue, rotulo: 'Estatísticas', valor: 'stats' }),
        criarOpcao({ icone: '📄', cor: chalk.cyan, rotulo: 'Exportar CSV', valor: 'csv' }),
        criarOpcao({ icone: '🖼️', cor: chalk.white, rotulo: 'Galeria (concluídos)', valor: 'gal' }),
        criarOpcao({ icone: '❌', cor: chalk.red, rotulo: 'Remover criativos', valor: 'del' }),
        criarOpcao({ icone: '↩︎', cor: chalk.gray, rotulo: 'Sair', valor: 'bye' }),
      ],
    });

    switch (opcaoEscolhida) {
      case 'cad': await cadastrarCriativo(); break;
      case 'etp': await gerenciarEtapas(); break;
      case 'insp': await gerenciarInspiracoes(); break;
      case 'tmp': await registrarTempo(); break;
      case 'list': await listarOuFiltrarCriativos(); break;
      case 'busca': await buscarCriativos(); break;
      case 'stats': await verEstatisticas(); break;
      case 'csv': await exportarCSV(); break;
      case 'gal': await verGaleria(); break;
      case 'del': await removerCriativo(); break;
      case 'bye':
        limparTela(true);
        console.log('\n-----------------------');
        console.log(chalk.bold('Até a próxima!'));
        console.log('-----------------------\n');
        return;
    }
  }
}

start();

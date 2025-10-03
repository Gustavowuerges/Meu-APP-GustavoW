const { select, input } = require('@inquirer/prompts');
const fs = require('fs').promises;

let mensagem = 'Bem-vindo ao (nome do site)';
let arquivos = []; // array principal (projetos)

// ---------- Persistência ----------
async function carregarCriativo() {
  try {
    const dados = await fs.readFile('dados.json', 'utf-8');
    arquivos = JSON.parse(dados);
    if (!Array.isArray(arquivos)) arquivos = [];
  } catch {
    arquivos = [];
  }
}

async function salvarCriativo() {
  await fs.writeFile('dados.json', JSON.stringify(arquivos, null, 2));
}

// ---------- Utilidades ----------
function proximoId() {
  const maximo = arquivos.reduce((m, p) => Math.max(m, p.id || 0), 0);
  return maximo + 1;
}

function mostrarMensagem() {
  console.clear();
  if (mensagem) {
    console.log(mensagem);
    console.log('');
    mensagem = '';
  }
}

// ---------- Ações ----------
async function cadastrarCriativo() {
  const nome = await input({ message: 'Nome do projeto/pintura:' });
  const tipo = await input({ message: 'Tipo (pintura, música, etc.):' });
  const descricao = await input({ message: 'Descrição:' });

  if (!nome.trim() || !tipo.trim() || !descricao.trim()) {
    mensagem = 'Nome, tipo e descrição são obrigatórios.';
    return;
  }

  const criativo = {
    id: proximoId(),
    nome,
    tipo,
    descricao,
    status: 'planejando', // planejando | em_andamento | concluido
    dataInicio: new Date().toISOString().slice(0, 10),
    dataFim: null,
    etapas: [],               // { nome, concluida, data }
    tempoGastoMin: 0,
    timer: { rodando: false, inicioISO: null },
    inspiracoes: [],          // strings (links/notas)
  };

  arquivos.push(criativo);
  mensagem = `Projeto "${nome}" criado!`;
}

// ---------- Loop principal ----------
async function comecarCriativo() {
  await carregarCriativo();
  while (true) {
    mostrarMensagem();
    await salvarCriativo();

    const opcao = await select({
      message: 'Menu >',
      choices: [
        { name: 'Cadastrar projeto', value: 'cadastro' },
        { name: 'Listar/Marcar etapas', value: 'etapas' },
        { name: 'Inspirações', value: 'inspiracao' },
        { name: 'Timer (Começar/Parar)', value: 'timer' },
        { name: 'Galeria (Concluídos)', value: 'galeria' },
        { name: 'Sair', value: 'sair' },
      ],
    });

    switch (opcao) {
      case 'cadastro':
        await cadastrarCriativo();
        break;
      case 'etapas':
        mensagem = 'Etapas ainda não implementado.';
        break;
      case 'inspiracao':
        mensagem = 'Inspirações ainda não implementado.';
        break;
      case 'timer':
        mensagem = 'Timer ainda não implementado.';
        break;
      case 'galeria':
        mensagem = 'Galeria ainda não implementado.';
        break;
      case 'sair':
        console.log('Até mais!');
        return;
    }
  }
}

comecarCriativo();

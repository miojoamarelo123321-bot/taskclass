const API_URL = 'http://localhost:3000/api';
let usuarioAtual = null;
let tarefasCarregadas = [];
let itensConcluidosAluno = [];

const telaLogin = document.getElementById('tela-login');
const sistemaPrincipal = document.getElementById('sistema-principal');
const formLogin = document.getElementById('form-login');
const perfilSelect = document.getElementById('login-perfil');
const labelId = document.getElementById('label-identificacao');
const inputId = document.getElementById('login-id');
const grupoSerie = document.getElementById('grupo-serie');
const seletorSerieTopo = document.getElementById('seletor-serie-topo');

function mudarCampoIdentificacao() {
    if (perfilSelect.value === 'aluno') {
        labelId.textContent = 'E-mail Institucional';
        inputId.placeholder = 'aluno@escola.com';
        grupoSerie.style.display = 'block';
    } else {
        labelId.textContent = 'CPF da Gestão';
        inputId.placeholder = '000.000.000-00';
        grupoSerie.style.display = 'none';
    }
}

formLogin.addEventListener('submit', async function (e) {
    e.preventDefault();
    const identificacao = inputId.value.trim();
    const perfil = perfilSelect.value;
    const serie = perfil === 'aluno' ? document.getElementById('login-serie').value : '3ano';

    usuarioAtual = { identificacao, perfil, serie };
    await iniciarPainel();
});

async function iniciarPainel() {
    telaLogin.classList.add('hidden');
    sistemaPrincipal.classList.remove('hidden');

    const cargoTexto = usuarioAtual.perfil === 'gestao' ? 'Gestão Escolar' : `Aluno (${usuarioAtual.identificacao})`;
    document.getElementById('info-usuario').textContent = cargoTexto;
    seletorSerieTopo.value = usuarioAtual.serie;

    const abaBtnGestao = document.getElementById('aba-btn-gestao');
    if (usuarioAtual.perfil === 'gestao') {
        abaBtnGestao.classList.remove('hidden');
    } else {
        abaBtnGestao.classList.add('hidden');
    }

    await carregarDadosDoServidor();
}

async function carregarDadosDoServidor() {
    try {
        const respTarefas = await fetch(`${API_URL}/tarefas/${usuarioAtual.serie}`);
        tarefasCarregadas = await respTarefas.json();

        if (usuarioAtual.perfil === 'aluno') {
            const respCheck = await fetch(`${API_URL}/checklist/${encodeURIComponent(usuarioAtual.identificacao)}`);
            itensConcluidosAluno = await respCheck.json();
        } else {
            itensConcluidosAluno = [];
        }

        renderizarTudo();
    } catch (erro) {
        console.error('Erro ao conectar com o servidor:', erro);
    }
}

document.getElementById('btn-sair').addEventListener('click', () => {
    usuarioAtual = null;
    sistemaPrincipal.classList.add('hidden');
    telaLogin.classList.remove('hidden');
    formLogin.reset();
    mudarCampoIdentificacao();
});

seletorSerieTopo.addEventListener('change', async (e) => {
    usuarioAtual.serie = e.target.value;
    const filtroDataEl = document.getElementById('filtro-data');
    if (filtroDataEl) filtroDataEl.value = '';
    await carregarDadosDoServidor();
});

const formTarefa = document.getElementById('form-tarefa');
if (formTarefa) {
    formTarefa.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (usuarioAtual.perfil !== 'gestao') return;

        const materia = document.getElementById('tarefa-materia').value;
        const titulo = document.getElementById('tarefa-titulo').value;
        const data = document.getElementById('tarefa-data').value;
        const descricao = document.getElementById('tarefa-desc').value;
        const checklistTexto = document.getElementById('tarefa-checklist').value;

        const checklistModelo = checklistTexto
            ? checklistTexto.split(',').map(item => item.trim()).filter(i => i !== '')
            : [];

        const resposta = await fetch(`${API_URL}/tarefas`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                perfil: usuarioAtual.perfil,
                serie: usuarioAtual.serie,
                materia,
                titulo,
                data,
                descricao,
                checklistModelo
            })
        });

        if (resposta.ok) {
            formTarefa.reset();
            alert('Publicado com sucesso!');
            const ehAviso = materia.toUpperCase().includes('AVISO');
            mudarAba(ehAviso ? 'mural' : 'cronograma');
            await carregarDadosDoServidor();
        } else {
            alert('Erro ao salvar no banco de dados.');
        }
    });
}

const filtroDataEl = document.getElementById('filtro-data');
if (filtroDataEl) {
    filtroDataEl.addEventListener('change', renderizarTudo);
}

const btnLimparFiltro = document.getElementById('btn-limpar-filtro');
if (btnLimparFiltro) {
    btnLimparFiltro.addEventListener('click', () => {
        filtroDataEl.value = '';
        renderizarTudo();
    });
}

function formatarDataBR(dataISO) {
    if (!dataISO) return '';
    const [ano, mes, dia] = dataISO.split('-');
    return `${dia}/${mes}/${ano}`;
}

function renderizarTudo() {
    const dataFiltro = filtroDataEl ? filtroDataEl.value : '';
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const avisosMural = [];
    let atividadesVigentes = [];
    let atividadePassadas = [];

    tarefasCarregadas.forEach(t => {
        const tipoMateria = (t.materia || '').toUpperCase();
        if (tipoMateria.includes('AVISO') || tipoMateria.includes('COMUNICADO')) {
            avisosMural.push(t);
        } else {
            const dataEntrega = new Date(t.data + 'T00:00:00');
            if (dataEntrega >= hoje) {
                atividadesVigentes.push(t);
            } else {
                atividadePassadas.push(t);
            }
        }
    });

    atividadePassadas.sort((a, b) => new Date(b.data) - new Date(a.data));

    const proximas = atividadesVigentes.filter(t => {
        const dataEntrega = new Date(t.data + 'T00:00:00');
        const diffDias = Math.ceil((dataEntrega - hoje) / (1000 * 60 * 60 * 24));
        return diffDias >= 0 && diffDias <= 7;
    });

    document.getElementById('stat-vigentes').textContent = atividadesVigentes.length;
    document.getElementById('stat-proximas').textContent = proximas.length;
    document.getElementById('stat-passadas').textContent = atividadePassadas.length;

    const areaLembretesEl = document.getElementById('area-lembretes');
    if (areaLembretesEl) {
        areaLembretesEl.innerHTML = proximas.length
            ? proximas.map(t => `
                <div class="card-lembrete" style="background:#f8fafc; padding:12px; border-radius:8px; margin-bottom:8px; border-left:3px solid #2563eb; display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <strong style="color:#0f172a; display:block;">${t.materia}: ${t.titulo}</strong>
                        <span style="font-size:0.85rem; color:#64748b;">${t.descricao}</span>
                    </div>
                    <span style="font-size:0.85rem; background:#e0f2fe; color:#0369a1; padding:4px 8px; border-radius:6px; font-weight:600;">📅 ${formatarDataBR(t.data)}</span>
                </div>
            `).join('')
            : '<p style="color:#64748b; font-size:0.9rem;">Nenhum prazo urgente para os próximos 7 dias.</p>';
    }

    const listaMuralEl = document.getElementById('lista-mural-avisos');
    if (listaMuralEl) {
        listaMuralEl.innerHTML = avisosMural.length
            ? avisosMural.map(a => `
                <div class="mural-card">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                        <h4>📢 ${a.titulo}</h4>
                        ${usuarioAtual.perfil === 'gestao' ? `<button class="btn-excluir" onclick="excluirTarefa(${a.id})">Excluir</button>` : ''}
                    </div>
                    <p>${a.descricao}</p>
                    <span>📅 Publicado em: ${formatarDataBR(a.data)}</span>
                </div>
            `).join('')
            : '<p style="color:#64748b; font-size:0.9rem;">Nenhum aviso publicado no mural no momento.</p>';
    }

    if (dataFiltro) {
        atividadesVigentes = atividadesVigentes.filter(t => t.data === dataFiltro);
    }

    const listaTarefasEl = document.getElementById('lista-tarefas');
    if (listaTarefasEl) {
        listaTarefasEl.innerHTML = atividadesVigentes.length
            ? atividadesVigentes.map(t => gerarCardHTML(t, false)).join('')
            : '<p style="color:#64748b; font-size:0.9rem;">Nenhuma atividade ou prova vigente para esta turma.</p>';
    }

    const listaPassadosEl = document.getElementById('lista-passados');
    if (listaPassadosEl) {
        listaPassadosEl.innerHTML = atividadePassadas.length
            ? atividadePassadas.map(t => gerarCardHTML(t, true)).join('')
            : '<p style="color:#64748b; font-size:0.9rem;">Nenhum registro no histórico escolar.</p>';
    }
}

function gerarCardHTML(tarefa, ehPassado) {
    const itensPendentes = (tarefa.checklistModelo || [])
        .map((texto, idx) => ({ texto, idx }))
        .filter(item => !itensConcluidosAluno.some(c => c.tarefa_id === tarefa.id && c.item_index === item.idx));

    const checklistHTML = itensPendentes.length > 0 && !ehPassado && usuarioAtual.perfil === 'aluno'
        ? `<div class="checklist-box">
            <p>📋 Seu Checklist Pendente (Marque para concluir):</p>
            ${itensPendentes.map(item => `
                <label class="check-item">
                    <input type="checkbox" onchange="marcarItem(${tarefa.id}, ${item.idx})">
                    <span>${item.texto}</span>
                </label>
            `).join('')}
           </div>`
        : (tarefa.checklistModelo && tarefa.checklistModelo.length > 0 && usuarioAtual.perfil === 'aluno' && !ehPassado ? '<p style="font-size:0.8rem; color:#16a34a; margin-top:8px;">✔ Todos os itens concluídos!</p>' : '');

    const botaoExcluirHTML = usuarioAtual.perfil === 'gestao'
        ? `<button class="btn-excluir" onclick="excluirTarefa(${tarefa.id})">Excluir</button>`
        : '';

    return `
        <div class="task-card ${ehPassado ? 'passado' : ''}">
            <div class="task-topo">
                <div>
                    <span class="tag-materia">${tarefa.materia}</span>
                    <span class="tag-data">📅 ${formatarDataBR(tarefa.data)}</span>
                    <h3 style="margin-top:5px; color:#0f172a; font-size:1.05rem;">${tarefa.titulo}</h3>
                </div>
                <div>
                    ${botaoExcluirHTML}
                </div>
            </div>
            <p class="task-desc">${tarefa.descricao}</p>
            ${checklistHTML}
        </div>
    `;
}

window.marcarItem = async function (tarefaId, checkIndex) {
    await fetch(`${API_URL}/checklist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            aluno_email: usuarioAtual.identificacao,
            tarefa_id: tarefaId,
            item_index: checkIndex
        })
    });
    await carregarDadosDoServidor();
};

window.excluirTarefa = async function (id) {
    if (usuarioAtual.perfil !== 'gestao') return;
    if (!confirm('Deseja realmente excluir esta publicação?')) return;
    
    await fetch(`${API_URL}/tarefas/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ perfil: usuarioAtual.perfil })
    });
    await carregarDadosDoServidor();
};

// ==========================================
// INTELIGÊNCIA ARTIFICIAL: COMANDO DE VOZ
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    const btnVoz = document.getElementById('btn-voz');

    if (btnVoz && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const reconhecimento = new SpeechRecognition();
        
        reconhecimento.lang = 'pt-BR';
        reconhecimento.continuous = false;
        reconhecimento.interimResults = false;

        function falarResposta(texto) {
            if ('speechSynthesis' in window) {
                const fala = new SpeechSynthesisUtterance(texto);
                fala.lang = 'pt-BR';
                window.speechSynthesis.speak(fala);
            }
        }

        btnVoz.addEventListener('click', () => {
            try {
                reconhecimento.start();
                btnVoz.textContent = '🔴 Ouvindo...';
                btnVoz.style.background = '#fee2e2';
                btnVoz.style.color = '#b91c1c';
            } catch (e) {
                reconhecimento.stop();
            }
        });

        reconhecimento.onresult = (evento) => {
            const comando = evento.results[0][0].transcript.toLowerCase();
            console.log('Comando reconhecido:', comando);

            if (comando.includes('mural') || comando.includes('aviso')) {
                mudarAba('mural');
                falarResposta('Abrindo o mural de avisos.');
            } 
            else if (comando.includes('cronograma') || comando.includes('tarefa') || comando.includes('atividade')) {
                mudarAba('cronograma');
                falarResposta('Mostrando o cronograma ativo.');
            } 
            else if (comando.includes('visão') || comando.includes('início') || comando.includes('geral')) {
                mudarAba('visao');
                falarResposta('Voltando para a visão geral.');
            } 
            else if (comando.includes('histórico')) {
                mudarAba('historico');
                falarResposta('Abrindo o histórico escolar.');
            } 
            else if (comando.includes('gestão') || comando.includes('painel') || comando.includes('publicar')) {
                if (usuarioAtual && usuarioAtual.perfil === 'gestao') {
                    mudarAba('gestao');
                    falarResposta('Abrindo o painel da gestão.');
                } else {
                    falarResposta('Acesso restrito à gestão escolar.');
                }
            } 
            else if (comando.includes('sair') || comando.includes('deslogar')) {
                falarResposta('Saindo do sistema.');
                document.getElementById('btn-sair').click();
            } 
            else {
                falarResposta('Comando não reconhecido.');
            }
        };

        reconhecimento.onend = () => {
            btnVoz.textContent = '🎤 Comando de Voz';
            btnVoz.style.background = '#e0f2fe';
            btnVoz.style.color = '#0369a1';
        };

        reconhecimento.onerror = () => {
            btnVoz.textContent = '🎤 Comando de Voz';
            btnVoz.style.background = '#e0f2fe';
            btnVoz.style.color = '#0369a1';
        };
    }
});
// Estatísticas (Google Analytics 4): cole aqui o seu ID, no formato G-XXXXXXXXXX
const GA_ID = '';

window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
let consentimento = '';
try { consentimento = localStorage.getItem('cookies') || ''; } catch { }

function ligarAnalytics() {
    if (!GA_ID) return;
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.append(tag);
    gtag('js', new Date());
    gtag('config', GA_ID);
}

const banner = document.getElementById('cookies');
banner.hidden = consentimento !== '';
if (consentimento === 'sim') ligarAnalytics();

function escolherCookies(valor) {
    const antes = consentimento;
    consentimento = valor;
    try { localStorage.setItem('cookies', valor); } catch { }
    banner.hidden = true;
    if (valor === 'sim' && antes !== 'sim') {
        window[`ga-disable-${GA_ID}`] = false;
        ligarAnalytics();
    }
    if (valor === 'nao') window[`ga-disable-${GA_ID}`] = true;
}

document.getElementById('aceitar').addEventListener('click', () => escolherCookies('sim'));
document.getElementById('recusar').addEventListener('click', () => escolherCookies('nao'));
document.getElementById('preferencias').addEventListener('click', () => { banner.hidden = false; });

function registrar(evento, dados = {}) {
    if (GA_ID && consentimento === 'sim') gtag('event', evento, dados);
}

const $ = (s) => document.querySelector(s);
const space = $('.space');
const menu = $('#menu');
const abrir = $('#abrir');
const titulo = $('#titulo');
const quiz = $('#quiz');
const cards = $('#cards');
const filtros = $('#filtros');
const aviso = $('#aviso');

const perguntas = [
    { chave: 'para', texto: 'Para quem é o presente?', opcoes: [['Esposa', 'esposa'], ['Marido', 'marido'], ['Filho(a)', 'filho'], ['Mãe', 'mae'], ['Pai', 'pai'], ['Amigo(a)', 'amigo']] },
    { chave: 'gosto', texto: 'Do que a pessoa gosta?', opcoes: [['Cozinha', 'cozinha'], ['Tecnologia', 'tecnologia'], ['Beleza', 'beleza'], ['Jogos', 'jogos'], ['Casa', 'casa'], ['Esporte', 'esporte']] },
    { chave: 'maximo', texto: 'Quanto quer gastar?', opcoes: [['Até R$ 50', 50], ['Até R$ 100', 100], ['Até R$ 200', 200], ['Sem limite', Infinity]] }
];
const datas = [['Natal', 'natal'], ['Aniversário', 'aniversario'], ['Namorados', 'namorados'], ['Dia das Mães', 'maes'], ['Dia dos Pais', 'pais'], ['Dia das Crianças', 'criancas']];

let produtos = [];
let favoritos = [];
let respostas = {};
let pagina = 'ideias';

try { favoritos = JSON.parse(localStorage.getItem('favoritos')) || []; } catch { favoritos = []; }

function criar(tag, texto, classe) {
    const el = document.createElement(tag);
    if (texto) el.textContent = texto;
    if (classe) el.className = classe;
    return el;
}

// Cartões
function mostrar(lista, mensagemVazia) {
    cards.replaceChildren(...lista.map(criarCartao));
    aviso.textContent = mensagemVazia;
    aviso.hidden = lista.length > 0;
}

function criarCartao(p) {
    const card = criar('article', '', 'card');
    const img = criar('img');
    img.src = p.imagem || 'assets/imagens/menu-presente.svg';
    img.alt = '';

    const preco = p.preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    let acao = criar('span', 'Link em breve');
    if (p.link.startsWith('https://')) {
        acao = criar('a', 'Ver na Shopee');
        acao.href = p.link;
        acao.target = '_blank';
        acao.rel = 'noopener sponsored';
        acao.addEventListener('click', () => registrar('clique_shopee', { produto: p.nome }));
    }

    const salvo = favoritos.includes(p.nome);
    const favorito = criar('button', salvo ? '♥ Salvo' : '♡ Salvar');
    favorito.addEventListener('click', () => {
        favoritos = salvo ? favoritos.filter(n => n !== p.nome) : [...favoritos, p.nome];
        try { localStorage.setItem('favoritos', JSON.stringify(favoritos)); } catch { }
        atualizar();
    });

    card.append(img, criar('h3', p.nome), criar('p', preco), acao, favorito);
    return card;
}

// Páginas do menu
let data = 'natal';

function atualizar() {
    filtros.hidden = pagina !== 'datas';
    if (pagina === 'favoritos') {
        titulo.textContent = 'Favoritos';
        mostrar(produtos.filter(p => favoritos.includes(p.nome)), 'Você ainda não salvou nenhum presente.');
    } else if (pagina === 'datas') {
        titulo.textContent = 'Datas especiais';
        filtros.replaceChildren(...datas.map(([nome, valor]) => {
            const b = criar('button', nome, valor === data ? 'ativo' : '');
            b.addEventListener('click', () => { data = valor; atualizar(); });
            return b;
        }));
        mostrar(produtos.filter(p => p.ocasioes.includes(data)), 'Ainda não há presentes para essa data.');
    } else if (respostas.maximo) {
        titulo.textContent = 'Ideias para você presentear';
        const lista = produtos
            .filter(p => p.para.includes(respostas.para) && p.preco <= respostas.maximo)
            .sort((a, b) => b.gostos.includes(respostas.gosto) - a.gostos.includes(respostas.gosto));
        mostrar(lista.slice(0, 6), 'Nada nesse valor ainda. Tente um orçamento maior.');
    } else {
        titulo.textContent = 'Ideias';
        mostrar(produtos.slice(-6).reverse(), 'Nenhum produto cadastrado.');
    }
}

// Quiz
function perguntar(i) {
    const p = perguntas[i];
    const opcoes = criar('div', '', 'opcoes');
    p.opcoes.forEach(([nome, valor]) => {
        const b = criar('button', nome);
        b.addEventListener('click', () => {
            respostas[p.chave] = valor;
            if (i + 1 < perguntas.length) return perguntar(i + 1);
            quiz.hidden = true;
            registrar('quiz_concluido');
            irPara('ideias');
            $('#resultados').scrollIntoView({ behavior: 'smooth' });
        });
        opcoes.append(b);
    });
    quiz.replaceChildren(criar('h2', `${i + 1}/${perguntas.length}: ${p.texto}`), opcoes);
    quiz.hidden = false;
}

$('#comecar').addEventListener('click', () => {
    respostas = {};
    registrar('quiz_iniciado');
    perguntar(0);
    quiz.scrollIntoView({ behavior: 'smooth' });
});

// Menu
function alternarMenu(aberto) {
    space.classList.toggle('aberto', aberto);
    abrir.setAttribute('aria-expanded', aberto);
    abrir.textContent = aberto ? '✕ Fechar' : '☰ Menu';
}

function irPara(nova) {
    pagina = nova;
    menu.querySelectorAll('button').forEach(b => b.classList.toggle('ativo', b.dataset.pagina === nova));
    atualizar();
}

abrir.addEventListener('click', () => alternarMenu(!space.classList.contains('aberto')));

space.addEventListener('click', (e) => {
    const botao = e.target.closest('button');
    if (botao) irPara(botao.dataset.pagina);
    if (botao || e.target === space) alternarMenu(false);
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') alternarMenu(false);
});

fetch('data/produtos.json', { cache: 'no-store' })
    .then(r => { if (!r.ok) throw new Error(); return r.json(); })
    .then(lista => { produtos = lista; atualizar(); })
    .catch(() => {
        aviso.textContent = 'Não foi possível carregar os produtos. Abra o site com o Live Server.';
        aviso.hidden = false;
    });

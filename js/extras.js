// Complementa o script.js com descrição, preço anterior, destaque e casamento
datas.push(['Casamento', 'casamento']);
const cartaoOriginal = criarCartao;
criarCartao = function (p) {
    const card = cartaoOriginal(p);
    const titulo = card.querySelector('h3');
    if (p.descricao) titulo.after(criar('p', p.descricao));
    if (p.destaque) titulo.before(criar('strong', '★ Destaque'));
    if (p.precoAnterior > p.preco) card.querySelector('a, span').before(criar('s', p.precoAnterior.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })));
    return card;
};
const atualizarOriginal = atualizar;
atualizar = function () {
    // Na tela inicial, produtos só aparecem depois das respostas
    document.querySelector('#resultados').hidden = pagina === 'ideias' && !respostas.maximo;
    const base = produtos;
    if (pagina !== 'ideias' || respostas.maximo) produtos = [...base].sort((a, b) => !!b.destaque - !!a.destaque);
    atualizarOriginal();
    produtos = base;
};
document.querySelector('#resultados').hidden = true;

// Chamada da página inicial: atalhos que já respondem "para quem"
const chamada = criar('section', '', 'response_present chamada');
const lista = criar('div', '', 'cards');
[['💐', 'Para ela', 'Surpreenda sua esposa', 'esposa'], ['🎧', 'Para ele', 'Acerte com o seu marido', 'marido'],
 ['🧸', 'Para os filhos', 'Veja os olhos brilharem', 'filho'], ['🌷', 'Para a mãe', 'Retribua tanto carinho', 'mae']]
    .forEach(([icone, nome, frase, valor]) => {
        const b = criar('button', '', 'card atalho');
        b.append(criar('span', icone, 'icone'), criar('strong', nome), criar('span', frase));
        b.addEventListener('click', () => {
            respostas = { para: valor };
            chamada.hidden = true;
            registrar('quiz_iniciado');
            perguntar(1);
            quiz.scrollIntoView({ behavior: 'smooth' });
        });
        lista.append(b);
    });
chamada.append(criar('h2', 'Quem você quer fazer sorrir hoje?'), lista);
quiz.after(chamada);

const estilo = criar('style', `
.atalho { align-items:center; height:auto; padding:24px 12px; border:2px solid var(--destaque); border-radius:20px; transition:transform .2s; }
.atalho:hover { background:var(--destaque); transform:translateY(-4px); }
.atalho .icone { font-size:44px; }
.chamada h2 { text-align:center; }
.hero h1 { min-height:2.6em; transition:opacity .4s; }`);
document.head.append(estilo);

document.querySelector('#comecar').addEventListener('click', () => { chamada.hidden = true; });
const atualizarComChamada = atualizar;
atualizar = function () {
    atualizarComChamada();
    chamada.hidden = pagina !== 'ideias' || !!respostas.maximo || !quiz.hidden;
};

// Frases que se alternam no título
const frases = ['O presente perfeito começa com quem você ama', 'Sem ideia do que dar? A gente te ajuda',
    'Um bom presente diz: eu lembrei de você', 'Faça alguém sorrir hoje'];
const h1 = document.querySelector('.hero h1');
let frase = 0;
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setInterval(() => {
        h1.style.opacity = 0;
        setTimeout(() => {
            frase = (frase + 1) % frases.length;
            h1.textContent = frases[frase];
            h1.style.opacity = 1;
        }, 400);
    }, 4000);
}
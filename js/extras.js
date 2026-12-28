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
    const base = produtos;
    if (pagina !== 'ideias' || respostas.maximo) produtos = [...base].sort((a, b) => !!b.destaque - !!a.destaque);
    atualizarOriginal();
    produtos = base;
};

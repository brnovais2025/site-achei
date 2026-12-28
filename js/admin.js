const $ = (s) => document.querySelector(s);
const f = $('#f'), el = f.elements;
const cats = ['cozinha', 'tecnologia', 'beleza', 'jogos', 'casa', 'esporte'];
let produtos = [], editando = null;

for (const [id, nomes] of [['para', ['esposa', 'marido', 'filho', 'mae', 'pai', 'amigo']], ['ocasioes', ['aniversario', 'namorados', 'casamento', 'natal', 'maes', 'pais', 'criancas']]])
    for (const n of nomes) {
        const l = document.createElement('label'), c = document.createElement('input');
        c.type = 'checkbox'; c.name = id; c.value = n;
        l.append(c, ' ' + n); $('#' + id).append(l);
    }
el.categoria.append(...cats.map(c => new Option(c)));
$('#fc').append(new Option('Todas', ''), ...cats.map(c => new Option(c)));

async function api(rota, method = 'GET', corpo) {
    const r = await fetch('/api/' + rota, { method, body: corpo && JSON.stringify(corpo), headers: { 'Content-Type': 'application/json' } });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && rota !== 'login') mostrar(false);
    if (!r.ok) { $('#msg').textContent = d.erro || 'Erro'; throw new Error(d.erro); }
    return d;
}
function mostrar(logado) { $('#painel').hidden = !logado; $('#login').hidden = logado; }
async function carregar() { produtos = await api('produtos'); mostrar(true); $('#msg').textContent = ''; desenhar(); }

function desenhar() {
    const q = $('#busca').value.toLowerCase(), c = $('#fc').value, s = $('#fs').value;
    $('#lista').replaceChildren(...produtos.filter(p => (p.nome + ' ' + (p.tags || [])).toLowerCase().includes(q) && (!c || p.gostos.includes(c)) && (!s || p.status === s)).reverse().map(p => {
        const li = document.createElement('li');
        li.append(`${p.destaque ? '★ ' : ''}${p.nome} · R$ ${p.preco} · ${p.gostos} · ${p.status} `);
        const botao = (t, fn) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; li.append(b, ' '); };
        botao('Editar', () => editar(p));
        botao(p.status === 'ativo' ? 'Desativar' : 'Ativar', async () => {
            const novo = { ...p, status: p.status === 'ativo' ? 'inativo' : 'ativo' };
            if (!p.link) return editar(p);
            await api('produtos/' + p.id, 'PUT', novo); carregar();
        });
        botao('Excluir', async () => { if (confirm('Excluir ' + p.nome + '?')) { await api('produtos/' + p.id, 'DELETE'); carregar(); } });
        return li;
    }));
}
function limpar() { f.reset(); editando = null; $('#th').textContent = 'Novo produto'; }
function editar(p) {
    limpar(); editando = p.id; $('#th').textContent = 'Editando: ' + p.nome;
    for (const k of ['nome', 'descricao', 'imagem', 'preco', 'precoAnterior', 'link', 'publico', 'status']) if (p[k]) el[k].value = p[k];
    el.categoria.value = p.gostos[0]; el.tags.value = (p.tags || []).join(', '); el.destaque.checked = !!p.destaque;
    for (const k of ['para', 'ocasioes']) f.querySelectorAll(`[name=${k}]`).forEach(c => c.checked = p[k].includes(c.value));
    f.scrollIntoView();
}
$('#foto').onchange = async (e) => {
    const arquivo = e.target.files[0];
    if (!arquivo) return;
    $('#msg').textContent = 'Enviando foto…';
    const img = await createImageBitmap(arquivo);
    const k = Math.min(1, 800 / Math.max(img.width, img.height));
    const tela = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
    const ctx = tela.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tela.width, tela.height);
    ctx.drawImage(img, 0, 0, tela.width, tela.height);
    const { url } = await api('imagens', 'POST', { tipo: 'image/jpeg', conteudo: tela.toDataURL('image/jpeg', .8).split(',')[1] });
    el.imagem.value = url; $('#msg').textContent = 'Foto enviada. Agora salve o produto.';
};
f.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    const marcados = (n) => [...f.querySelectorAll(`[name=${n}]:checked`)].map(c => c.value);
    Object.assign(d, { para: marcados('para'), ocasioes: marcados('ocasioes'), gostos: [d.categoria], tags: d.tags.split(','), destaque: el.destaque.checked });
    await api('produtos' + (editando ? '/' + editando : ''), editando ? 'PUT' : 'POST', d);
    limpar(); await carregar(); $('#msg').textContent = 'Salvo!'; scrollTo(0, 0);
};
$('#login').onsubmit = async (e) => { e.preventDefault(); await api('login', 'POST', Object.fromEntries(new FormData(e.target))); e.target.reset(); carregar(); };
$('#sair').onclick = async () => { await api('logout', 'POST'); mostrar(false); };
$('#limpar').onclick = limpar;
for (const s of ['#busca', '#fc', '#fs']) $(s).oninput = desenhar;
carregar().catch(() => { $('#msg').textContent = ''; });

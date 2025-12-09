// Utilidades gerais
function formatarReal(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

let usuarioAtual = null;

// Gerenciamento de usuários
function obterUsuarios(){
  return JSON.parse(localStorage.getItem('usuarios-app'))||{};
}
function salvarUsuarios(data){
  localStorage.setItem('usuarios-app', JSON.stringify(data));
}
function loginOuCadastro(usuario, senha) {
  if(!usuario||!senha) return {ok:false, msg:'Preencha usuário e senha'};
  const usuarios = obterUsuarios();
  if(!usuarios[usuario]) {
    // Cadastro automático
    usuarios[usuario] = {senha, gastos:[], limite:0, tema:'claro'};
    salvarUsuarios(usuarios);
    return {ok:true, msg:'Conta criada!'};
  } else if(usuarios[usuario].senha!==senha) {
    return {ok:false, msg:'Senha incorreta.'};
  }
  return {ok:true, msg:'Bem-vindo(a)!'};
}

function getGastosUsuario(){
  if(!usuarioAtual) return [];
  const u=obterUsuarios()[usuarioAtual]; return u?u.gastos:[];
}
function setGastosUsuario(arr){
  const users=obterUsuarios();
  users[usuarioAtual].gastos=arr;
  salvarUsuarios(users);
}

function salvarUsuarioSessao(usuario){
  localStorage.setItem('usuario-atual', usuario);
}
function obterUsuarioSessao(){
  return localStorage.getItem('usuario-atual');
}
function logout(){
  usuarioAtual=null;
  localStorage.removeItem('usuario-atual');
  document.getElementById('app-wrapper').style.display = 'none';
  document.getElementById('login-modal').style.display = 'flex';
}

// Dados globais e estado
let gastoEditandoIndice = null;
let chart = null;
let chartEvolucao = null;

function atualizarCategoriasSelect(listaGastos) {
  const select = document.getElementById('filtro-categoria');
  const categoriasUnicas = [...new Set(listaGastos.map(g => g.categoria).filter(Boolean))];
  // Garante que 'Todas as categorias' sempre aparece
  let html = '<option value="">Todas as categorias</option>';
  html += categoriasUnicas.map(c => `<option value="${c}">${c}</option>`).join('');
  select.innerHTML = html;
}

// FUNÇÃO DE EXIBIR FEEDBACK, AGORA COM ANIMAÇÃO DE ENTRADA E SAÍDA
function exibirMensagemFeedback(msg, cor='#6366f1') {
  const msgElem = document.getElementById('mensagem-feedback');
  if(!msgElem) return;
  msgElem.removeAttribute('class');
  msgElem.classList.add('feedback-message','animated');
  if(cor==='#ef4444') msgElem.classList.add('error');
  if(cor==='#10b981') msgElem.classList.add('info');
  msgElem.style.color = '';
  msgElem.style.background = '';
  msgElem.textContent = msg;
  msgElem.setAttribute('role', 'status');
  msgElem.style.display = 'block';
  setTimeout(()=>{
    msgElem.classList.add('fade-out');
    msgElem.addEventListener('animationend', function hand(){
      msgElem.style.display = 'none';
      msgElem.classList.remove('animated','fade-out','error','info');
      msgElem.removeEventListener('animationend',hand);
      msgElem.textContent='';
    });
  },2300);
}

// -------- FEEDBACK VISUAL E ANIMAÇÕES -------- //
function adicionarLoadingBotao(botao) {
  if (!botao) return;
  if (!botao.classList.contains('btn-loading')) {
    botao.classList.add('btn-loading');
    const child = botao.querySelector('span');
    if (child) child.style.visibility = 'hidden';
    let spinner = document.createElement('span');
    spinner.className = 'loading-spinner';
    spinner.ariaLabel = 'Carregando';
    spinner.style.marginLeft = '0.5em';
    botao.appendChild(spinner);
  }
}
function removerLoadingBotao(botao) {
  botao.classList.remove('btn-loading');
  const child = botao.querySelector('span');
  if (child) child.style.visibility = '';
  const spinner = botao.querySelector('.loading-spinner');
  if (spinner) botao.removeChild(spinner);
}

// Gerar UUID simples para gastos
function uuidv4() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Renderização/edição/remover por id
function atualizarLista(filtrar=true) {
  const lista = document.getElementById('expenses-list');
  const totalSpan = document.getElementById('total-mes');
  const catTop = document.getElementById('categoria-top');
  const countSpan = document.getElementById('count-gastos');

  let gastos = obterGastos();
  if(filtrar) {
    const busca = document.getElementById('busca').value.toLowerCase();
    const categoria = document.getElementById('filtro-categoria').value;
    const mes = document.getElementById('filtro-mes').value;
    gastos = gastos.filter(g => 
      (!busca || g.nome.toLowerCase().includes(busca)) &&
      (!categoria || g.categoria === categoria) &&
      (!mes || g.data.startsWith(mes))
    );
  }
  atualizarCategoriasSelect(obterGastos());
  lista.innerHTML = '';
  let total = 0;
  let resumoCategorias = {};
  gastos.forEach(gasto => {
    total += parseFloat(gasto.valor);
    resumoCategorias[gasto.categoria] = (resumoCategorias[gasto.categoria]||0)+parseFloat(gasto.valor);
    const item = document.createElement('div');
    item.className = 'expense-item fade-in';
    if(gastoEditandoIndice!==null && gasto.id===gastoEditandoIndice) {
      item.classList.add('edit-highlight'); // Destacar visual
    }
    const dataFormatada = new Date(gasto.data + 'T00:00:00').toLocaleDateString('pt-BR');
    item.innerHTML = `
      <div class="expense-info">
        <strong>${gasto.nome}</strong>
        <span class="expense-value">${formatarReal(gasto.valor)}</span>
        <small>📅 ${dataFormatada} • 🏷️ ${gasto.categoria}</small>
      </div>
      <div class="expense-actions">
        <button class="btn-edit" onclick="editarGasto('${gasto.id}')" title="Editar">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M10.5 3L15 7.5M12 1.5L14.25 3.75L10.5 7.5L8.25 5.25L12 1.5ZM3 15V12L9.75 5.25L12 7.5L5.25 14.25H3V15Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="btn-delete" onclick="removerGasto('${gasto.id}')" title="Excluir">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M3.75 4.5H14.25M6.75 4.5V3C6.75 2.60218 6.90804 2.22064 7.18934 1.93934C7.47064 1.65804 7.85218 1.5 8.25 1.5H9.75C10.1478 1.5 10.5294 1.65804 10.8107 1.93934C11.092 2.22064 11.25 2.60218 11.25 3V4.5M13.5 4.5V15C13.5 15.3978 13.342 15.7794 13.0607 16.0607C12.7794 16.342 12.3978 16.5 12 16.5H6C5.60218 16.5 5.22064 16.342 4.93934 16.0607C4.65804 15.7794 4.5 15.3978 4.5 15V4.5H13.5Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    `;
    lista.appendChild(item);
    setTimeout(()=>item.classList.remove('fade-in'),400);
    if(item.classList.contains('edit-highlight')) {
      setTimeout(()=>item.classList.remove('edit-highlight'),1000);
    }
  });
  totalSpan.textContent = formatarReal(total);
  countSpan.textContent = gastos.length;
  const expensesCount = document.getElementById('expenses-count');
  if(expensesCount) expensesCount.textContent = gastos.length;
  const [cat, val] = Object.entries(resumoCategorias).sort(([,a],[,b])=>b-a)[0]||['-',0];
  catTop.textContent = cat+ (val? ' ('+formatarReal(val)+')':'');
  renderizarGrafico(resumoCategorias);
}

// Editar Gasto agora por id
function editarGasto(id) {
  const gastos = obterGastos();
  const g = gastos.find(gt => gt.id === id);
  if(!g) return;
  document.getElementById('name').value = g.nome;
  document.getElementById('amount').value = g.valor;
  document.getElementById('date').value = g.data;
  document.getElementById('category').value = g.categoria;
  gastoEditandoIndice = id;
  exibirMensagemFeedback('Editando gasto... Preencha os campos e clique em Adicionar Gasto','#6366f1');
  document.getElementById('expense-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Remover Gasto também por id
function removerGasto(id) {
  if(!confirm('Confirma excluir este gasto?')) return;
  let gastos = obterGastos();
  const idx = gastos.findIndex(g=>g.id===id);
  if(idx!==-1) {
    const lista = document.getElementById('expenses-list');
    const domItem = lista && lista.children[idx];
    if(domItem){
      domItem.classList.add('fade-out');
      domItem.addEventListener('animationend', function hand(){
        gastos.splice(idx,1);
        salvarGastos(gastos);
        exibirMensagemFeedback('Gasto removido com sucesso!','#ef4444');
        atualizarLista();
        domItem.removeEventListener('animationend',hand);
      });
    } else {
      gastos.splice(idx, 1);
      salvarGastos(gastos);
      exibirMensagemFeedback('Gasto removido com sucesso!','#ef4444');
      atualizarLista();
    }
  }
}

// Substituir função form.onsubmit por versão animada
const form = document.getElementById('expense-form');
form.onsubmit = async function(e) {
  e.preventDefault();
  const botao = form.querySelector('button[type=submit]');
  adicionarLoadingBotao(botao);
  await new Promise(resolve=>setTimeout(resolve,600));
  const nome = document.getElementById('name').value.trim();
  const valor = parseFloat(document.getElementById('amount').value);
  const data = document.getElementById('date').value;
  const categoria = document.getElementById('category').value.trim()||'Outros';
  if(!nome || !valor || !data) {
    removerLoadingBotao(botao);
    return exibirMensagemFeedback('Preencha todos os campos!','#ef4444');
  }
  if(valor <= 0 || isNaN(valor)) {
    removerLoadingBotao(botao);
    return exibirMensagemFeedback('O valor deve ser maior que zero!','#ef4444');
  }
  if(new Date(data) > new Date()) {
    removerLoadingBotao(botao);
    return exibirMensagemFeedback('Data inválida! Não pode ser futura.','#ef4444');
  }
  let gastos = obterGastos();
  if(gastoEditandoIndice!==null) {
    const idx = gastos.findIndex(g=>g.id===gastoEditandoIndice);
    if(idx>=0){
      gastos[idx]={...gastos[idx], nome, valor, data, categoria};
      exibirMensagemFeedback('✅ Gasto atualizado com sucesso!','#10b981');
    }
    gastoEditandoIndice=null;
  } else {
    gastos.push({id: uuidv4(), nome, valor, data, categoria});
    exibirMensagemFeedback('✅ Gasto adicionado com sucesso!','#10b981');
  }
  salvarGastos(gastos);
  form.reset();
  atualizarLista();
  removerLoadingBotao(botao);
};

// Filtros & exportação
['busca', 'filtro-categoria','filtro-mes'].forEach(id=>{
  document.getElementById(id).oninput=()=>atualizarLista();
});
document.getElementById('limpar-filtros').onclick=function(){
  document.getElementById('busca').value='';
  document.getElementById('filtro-categoria').value='';
  document.getElementById('filtro-mes').value='';
  atualizarLista();
};
document.getElementById('exportar-csv').onclick = function() {
  const gastos = obterGastos();
  if(!gastos.length) return exibirMensagemFeedback('Sem dados para exportar!','#ef4444');
  const cab = 'Nome,Valor,Data,Categoria\n';
  const linhas = gastos.map(g=>`${g.nome},${g.valor},${g.data},${g.categoria}`).join('\n');
  const blob = new Blob([cab+linhas], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'gastos.csv';
  a.click();
  URL.revokeObjectURL(url);
  exibirMensagemFeedback('✅ CSV exportado com sucesso!','#10b981');
}

document.getElementById('exportar-xls').onclick = function() {
  const gastos = obterGastos();
  if(!gastos.length) return exibirMensagemFeedback('Sem dados para exportar!','#ef4444');
  const cab = 'Nome\tValor\tData\tCategoria\n';
  const linhas = gastos.map(g=>`${g.nome}\t${g.valor}\t${g.data}\t${g.categoria}`).join('\n');
  const blob = new Blob([cab+linhas], {type:'application/vnd.ms-excel'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'gastos.xls';
  a.click();
  URL.revokeObjectURL(url);
  exibirMensagemFeedback('✅ XLS exportado com sucesso!','#10b981');
}

// Gráfico de pizza por categoria
function renderizarGrafico(resumoCategorias) {
  if(!document.getElementById('grafico-categorias')) return;
  const ctx = document.getElementById('grafico-categorias').getContext('2d');
  const labels = Object.keys(resumoCategorias);
  const values = Object.values(resumoCategorias);
  if(chart) chart.destroy();
  chart = new Chart(ctx, {
    type:'pie',
    data: {labels, datasets: [{data: values, backgroundColor:[
      '#6366f1','#8b5cf6','#ec4899','#f59e0b','#10b981','#3b82f6','#ef4444','#14b8a6'
    ]}]},
    options: {
      plugins: {
        legend:{position:'bottom'},
        title:{display:true, text:'Gastos por Categoria'}
      }
    }
  });
}

// Tema escuro/claro
function aplicarTemaSalvo() {
  const temaSalvo = localStorage.getItem('theme-financeflow') || 'claro';
  document.body.setAttribute('data-theme', temaSalvo);
}
document.getElementById('toggle-theme').onclick = function() {
  const temaAtual = document.body.getAttribute('data-theme');
  const novoTema = temaAtual === 'escuro' ? 'claro' : 'escuro';
  document.body.setAttribute('data-theme', novoTema);
  localStorage.setItem('theme-financeflow', novoTema);
};
aplicarTemaSalvo();
window.onload = function(){
  aplicarTemaSalvo();
  usuarioAtual = obterUsuarioSessao();
  if(usuarioAtual){
    document.getElementById('login-modal').style.display='none';
    document.getElementById('app-wrapper').style.display = 'flex';
    const userElem = document.getElementById('usuario-logado');
    const userInicial = document.getElementById('usuario-inicial');
    if(userElem) userElem.textContent = usuarioAtual;
    if(userInicial) userInicial.textContent = usuarioAtual.charAt(0).toUpperCase();
    atualizarLista(false);
  } else {
    document.getElementById('login-modal').style.display='flex';
    document.getElementById('app-wrapper').style.display = 'none';
  }
};

document.getElementById('login-form').onsubmit=function(e){
  e.preventDefault();
  const usuario = document.getElementById('login-usuario').value.trim();
  const senha = document.getElementById('login-senha').value;
  const res = loginOuCadastro(usuario,senha);
  const msgElem = document.getElementById('login-msg');
  if(msgElem) {
    msgElem.textContent = res.msg;
    msgElem.style.color = res.ok?'#10b981':'#ef4444';
    msgElem.style.background = res.ok?'rgba(16, 185, 129, 0.1)':'rgba(239, 68, 68, 0.1)';
    msgElem.style.padding = '0.75rem 1rem';
    msgElem.style.borderRadius = '0.5rem';
    msgElem.style.marginTop = '1rem';
  }
  if(res.ok) {
    setTimeout(() => {
      usuarioAtual = usuario;
      salvarUsuarioSessao(usuario);
      document.getElementById('login-modal').style.display = 'none';
      document.getElementById('app-wrapper').style.display = 'flex';
      const userElem = document.getElementById('usuario-logado');
      const userInicial = document.getElementById('usuario-inicial');
      if(userElem) userElem.textContent = usuario;
      if(userInicial) userInicial.textContent = usuario.charAt(0).toUpperCase();
      atualizarLista(false);
    }, 500);
  }
};
const logoutBtn = document.getElementById('logout-btn');
const modalLogout = document.getElementById('modal-logout');
const cancelarLogout = document.getElementById('cancelar-logout');
const confirmarLogout = document.getElementById('confirmar-logout');
const backdropLogout = document.getElementById('backdrop-logout');

if(logoutBtn){
  logoutBtn.onclick = function(e){
    e.preventDefault();
    modalLogout.style.display='flex';
  }
}
function fecharModalLogout(){
  modalLogout.style.display='none';
}
if(cancelarLogout) cancelarLogout.onclick = fecharModalLogoutSuave;
if(backdropLogout) backdropLogout.onclick = fecharModalLogoutSuave;
if(confirmarLogout) confirmarLogout.onclick = function(){
  fecharModalLogout();
  logout();
  setTimeout(()=>{
    exibirMensagemFeedback('Você saiu da sua conta!','#10b981');
  },200);
};
document.addEventListener('keydown', function(e){
  if(modalLogout && modalLogout.style.display==='flex' && e.key==='Escape'){ fecharModalLogoutSuave(); }
});

function obterGastos() {
  return getGastosUsuario();
}

function salvarGastos(gastos) {
  setGastosUsuario(gastos);
}

// Limite mensal
const formLimite = document.getElementById('form-limite-mes');
const inputLimite = document.getElementById('limite-mes');
const alertaLimite = document.getElementById('alerta-limite');

function getLimiteUsuario(){
  const usuarios=obterUsuarios();
  return usuarioAtual && usuarios[usuarioAtual] ? parseFloat(usuarios[usuarioAtual].limite)||0 : 0;
}
function setLimiteUsuario(valor){
  const usuarios=obterUsuarios();
  if(usuarioAtual && usuarios[usuarioAtual]){
    usuarios[usuarioAtual].limite=parseFloat(valor)||0;
    salvarUsuarios(usuarios);
  }
}
if(formLimite){
  formLimite.onsubmit=function(e){
    e.preventDefault();
    setLimiteUsuario(inputLimite.value);
    exibirMensagemFeedback('Limite salvo!','#10b981');
    atualizarAlertaLimite();
  };
}
function atualizarAlertaLimite(){
  if(!alertaLimite) return;
  let total = 0;
  const gastos = obterGastos();
  const now = new Date();
  const mesAtual = now.toISOString().slice(0,7);
  gastos.forEach(g=>{
    if(g.data && g.data.startsWith(mesAtual)) total+=parseFloat(g.valor);
  });
  const limite = getLimiteUsuario();
  inputLimite.value = limite>0?limite:'';
  if(limite>0 && total>=limite) {
    alertaLimite.style.display = 'inline-block';
    alertaLimite.textContent = 'Atenção: Você atingiu ou ultrapassou seu limite mensal!';
  } else {
    alertaLimite.style.display = 'none';
  }
}
// Chamar após atualizar lista e ao carregar
const oldAtualizarLista = atualizarLista;
atualizarLista = function(...args){
  oldAtualizarLista.apply(this, args);
  atualizarAlertaLimite();
}
if(document.readyState!=='loading') atualizarAlertaLimite();
else window.addEventListener('DOMContentLoaded', atualizarAlertaLimite);

// MENU MOBILE SIDEBAR
const btnHamburger = document.getElementById('btn-abre-menu');
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
function mostrarSidebar() {
  sidebar.classList.add('open');
  sidebarBackdrop.style.display = 'block';
}
function esconderSidebar() {
  sidebar.classList.remove('open');
  sidebarBackdrop.style.display = 'none';
}
if(btnHamburger && sidebar && sidebarBackdrop) {
  btnHamburger.style.display = 'inline-flex';
  btnHamburger.onclick = mostrarSidebar;
  sidebarBackdrop.onclick = esconderSidebar;
  window.addEventListener('resize', ()=>{
    if(window.innerWidth > 900) esconderSidebar();
  });
}

// AUTOCOMPLETE DE CATEGORIA NA INSERÇÃO DE GASTO
const inputCategoria = document.getElementById('category');
const autocompleteBox = document.createElement('div');
autocompleteBox.className = 'autocomplete-sugestoes';
autocompleteBox.style.position = 'absolute';
autocompleteBox.style.left = 0;
autocompleteBox.style.right = 0;
autocompleteBox.style.zIndex = 900;
autocompleteBox.style.display = 'none';
inputCategoria.parentNode.appendChild(autocompleteBox);
inputCategoria.setAttribute('autocomplete','off');
inputCategoria.oninput = function() {
  const val = inputCategoria.value.trim().toLowerCase();
  if (!val) return autocompleteBox.style.display = 'none';
  let gastos = obterGastos();
  let cats = [...new Set(gastos.map(g => g.categoria).filter(Boolean))]
    .filter(c => c.toLowerCase().includes(val));
  if (!cats.length) { autocompleteBox.style.display = 'none'; return; }
  autocompleteBox.innerHTML = cats.map(cat => `<div class='cat-item'>${cat}</div>`).join('');
  autocompleteBox.style.display = 'block';
  [...autocompleteBox.children].forEach(item => {
    item.onclick = e => {
      inputCategoria.value = e.target.textContent;
      autocompleteBox.style.display = 'none';
      inputCategoria.focus();
    }
  });
}
document.addEventListener('click', (e)=>{
  if (!inputCategoria.contains(e.target) && !autocompleteBox.contains(e.target)) {
    autocompleteBox.style.display = 'none';
  }
});

// PERFIL USUÁRIO: mudar nome (e inicial), tema (claro/escuro) e salvar localmente
const btnAbrirProfile = document.getElementById('abrir-profile');
const modalPerfil = document.getElementById('modal-perfil');
const fecharPerfil = document.getElementById('fechar-perfil');
const formPerfil = document.getElementById('form-perfil');
const perfilNome = document.getElementById('perfil-nome');
const perfilTema = document.getElementById('perfil-tema');
const backdropPerfil = document.getElementById('backdrop-perfil');

function abrirModalPerfil(){
  // Preencher nome e tema
  const usuarios = obterUsuarios();
  if(usuarioAtual && usuarios[usuarioAtual]){
    perfilNome.value = usuarioAtual;
    perfilTema.value = localStorage.getItem('theme-financeflow') || usuarios[usuarioAtual].tema || 'claro';
  }
  modalPerfil.style.display='flex';
  perfilNome.focus();
}
function fecharModalPerfil(){
  modalPerfil.style.display='none';
}
if(btnAbrirProfile) btnAbrirProfile.onclick=abrirModalPerfil;
if(fecharPerfil) fecharPerfil.onclick=fecharModalPerfilSuave;
if(backdropPerfil) backdropPerfil.onclick=fecharModalPerfilSuave;
formPerfil.onsubmit=function(e){
  e.preventDefault();
  let novoNome = perfilNome.value.trim();
  let novoTema = perfilTema.value;
  if(!novoNome) return exibirMensagemFeedback('Nome não pode ser vazio!','#ef4444');
  // Atualiza usuario se mudou (user renomeio)
  let usuarios = obterUsuarios();
  if(novoNome!==usuarioAtual && usuarios[novoNome]) { return exibirMensagemFeedback('Usuário já existe','#ef4444'); }
  if(novoNome!==usuarioAtual){
    usuarios[novoNome]=usuarios[usuarioAtual];
    delete usuarios[usuarioAtual];
    usuarioAtual=novoNome;
    salvarUsuarioSessao(novoNome);
  }
  usuarios[usuarioAtual].tema=novoTema;
  salvarUsuarios(usuarios);
  localStorage.setItem('theme-financeflow',novoTema);
  document.body.setAttribute('data-theme',novoTema);
  document.getElementById('usuario-logado').textContent = usuarioAtual;
  document.getElementById('usuario-inicial').textContent = usuarioAtual.charAt(0).toUpperCase();
  fecharModalPerfil();
  exibirMensagemFeedback('Perfil atualizado com sucesso!','#10b981');
}
document.addEventListener('keydown', function(e){
  if(modalPerfil && modalPerfil.style.display==='flex' && e.key==='Escape'){ fecharModalPerfilSuave(); }
});

function renderizarGraficoEvolucao() {
  const canvas = document.getElementById('grafico-evolucao');
  if(!canvas) return;
  // dados dos últimos 12 meses
  const meses = [];
  const totals = [];
  let gastos = obterGastos();
  let hoje = new Date();
  for(let i=11;i>=0;i--){
    let d = new Date(hoje.getFullYear(), hoje.getMonth()-i, 1);
    let label = d.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'});
    let ref = d.toISOString().slice(0,7);
    meses.push(label);
    // soma do mês
    let total = gastos.filter(g => g.data && g.data.startsWith(ref)).reduce((soma,g)=>soma+parseFloat(g.valor),0);
    totals.push(total);
  }
  const ctx = canvas.getContext('2d');
  if(chartEvolucao) chartEvolucao.destroy();
  chartEvolucao = new Chart(ctx, {
    type:'line',
    data: {
      labels: meses,
      datasets:[{
        label: 'Total Gasto/mês',
        data: totals,
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99,102,241,0.10)',
        tension:0.32,
        fill:true,
        pointBackgroundColor:'#6366f1',
        pointRadius:4
      }]
    },
    options: {
      plugins: {legend: {display:false}},
      scales: {
        y: {beginAtZero:true, ticks:{callback:v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}}
      }
    }
  });
}
// Atualizar gráfico de evolução sempre que atualizarLista rodar
const oldAtualizarLista2 = atualizarLista;
atualizarLista = function(...args){
  oldAtualizarLista2.apply(this, args);
  renderizarGraficoEvolucao();
}
if(document.readyState!=='loading') renderizarGraficoEvolucao();
else window.addEventListener('DOMContentLoaded', renderizarGraficoEvolucao);

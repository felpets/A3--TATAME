import { store, belts, days, forms, today, referenceMonth, shiftDate, shiftMonth } from './data.js';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const notification = document.querySelector('#notification');
const pageSize = 8;
let profile, db, noticeTimer;
let filters = {};
let lastSection;

const paths = {
  home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4"/><circle cx="9" cy="7" r="4"/><path d="M17 3a4 4 0 0 1 0 8"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  bars: '<path d="M5 21v-6m7 6V9m7 12V3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 2-.7 3-2.4 1.4L4 5.5 2 9l2.2 2.2v2L2 15l2 3.5 2.9-.9 2.4 1.4.7 3h4l.7-3 2.4-1.4 2.9.9 2-3.5-2.2-1.8v-2L22 9l-2-3.5-2.9.9-2.4-1.4L14 2z"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/>',
  hour: '<path d="M6 3h12M6 21h12M7 3v4l5 5-5 5v4M17 3v4l-5 5 5 5v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  edit: '<path d="M4 20l5-1 11-11-4-4L5 15zm10-14 4 4"/>',
  message: '<path d="M21 4H3v13h4v4l5-4h9zM7 9h10M7 13h6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v7l4 2"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const money = n => esc(currency.format(Number(n)));
const date = str => str ? str.slice(0, 10).split('-').reverse().join('/') : '—';
const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });
const monthLabel = period => monthName.format(new Date(period.slice(0, 7) + '-01T12:00:00Z')).replace('.', '');
const periodLabel = period => `<span class="chart-month">${monthLabel(period)} / ${period.slice(0, 4)}</span>`;
const btn = (label, { action = '', id, icon: symbol, tone = '', href, disabled = false } = {}) => {
  const content = `${symbol ? icon(symbol) : ''}${esc(label)}`;
  const cls = `button ${tone}`;
  return href ? `<a class="${cls}" href="${href}">${content}</a>` :
    `<button type="button" class="${cls}" data-action="${action}" ${id ? `data-id="${id}"` : ''} ${disabled ? 'disabled' : ''}>${content}</button>`;
};
const iconBtn = (label, symbol, { action, id, href, red } = {}) => {
  const attrs = `class="icon-button ${red ? 'red' : ''}" aria-label="${esc(label)}" title="${esc(label)}"`;
  return href ? `<a ${attrs} href="${href}">${icon(symbol)}</a>` :
    `<button ${attrs} type="button" data-action="${action}" data-id="${id || ''}">${icon(symbol)}</button>`;
};
const brand = `<div class="brand"><span class="logo">T</span>TATAME</div>`;
const statusNames = { active: 'Ativo', inactive: 'Inativo', pago: 'Pago', pendente: 'Pendente', atrasado: 'Atrasado' };
const tag = status => `<span class="tag ${status}">${statusNames[status]}</span>`;
const beltColors = { Preta: '#151515', Azul: '#265caa', Roxa: '#7023ad', Marrom: '#73481f', Verde: '#276642', Cinza: '#acacac', Amarela: '#f4cb51', Laranja: '#ff9641' };
function beltTag(belt) {
  if (!belt) return '—';
  const light = ['Branca', 'Cinza', 'Amarela', 'Laranja'].includes(belt);
  const style = `--belt:${beltColors[belt] || '#f3f3f3'};--belt-text:${light ? '#141414' : '#fff'};${belt === 'Preta' ? '--tip:#d92e30;--belt-border:#d92e30' : ''}`;
  return `<span class="belt" style="${style}">${esc(belt)}</span>`;
}
function avatar(name, id) {
  const initials = name.split(/\s+/).slice(0, 2).map(word => word[0]).join('');
  return `<span class="avatar" style="--hue:${Number(id || 0) * 53 % 360}" aria-hidden="true">${esc(initials)}</span>`;
}
const find = (table, id) => db[table].find(row => row.id === id);
const studentLink = (student, withAvatar = false) => student
  ? `<a href="#alunos/${student.id}" class="person">${withAvatar ? avatar(student.nome, student.id) : ''}${esc(student.nome)}</a>` : '—';
const graduations = id => db.graduacao.filter(row => row.aluno_id === id)
  .sort((a, b) => new Date(b.data_registro) - new Date(a.data_registro) || b.id - a.id);
const currentBelt = id => graduations(id)[0]?.faixa;
const classLabel = id => {
  const group = find('turma', id);
  return group ? `${find('modalidade', group.modalidade_id)?.nome || 'Modalidade'} · ${group.categoria}` : '—';
};

function pageHeader(title, right = '', subtitle = '', className = '') {
  return `<header class="page-header ${className}"><div><h1>${title}</h1>${subtitle ? `<p class="muted">${subtitle}</p>` : ''}</div>
    ${right ? `<div class="actions">${right}</div>` : ''}</header>`;
}
const crumbs = label => `<div class="breadcrumbs"><a href="#alunos">Alunos</a>${icon('next')}<span>${esc(label)}</span></div>`;
const newFee = () => btn('Nova Mensalidade', { action: 'new-fee', icon: 'plus', tone: 'primary' });
const newStudent = () => btn('Novo Aluno', { href: '#alunos/novo', icon: 'plus', tone: 'primary' });
const options = (values, active) => values.map(([value, label]) =>
  `<option value="${esc(value)}" ${String(active ?? '') === String(value) ? 'selected' : ''}>${esc(label)}</option>`).join('');
const asOptions = values => values.map(value => [value, value]);
const rowsAsOptions = rows => rows.map(row => [row.id, row.nome]);
const selectFilter = (name, values) => `<select class="filter" data-filter="${name}" aria-label="${esc(values[0][1])}">${options(values, filters[name])}</select>`;
const search = () => `<label class="search">${icon('search')}<span class="sr-only">Buscar aluno</span><input type="search" data-filter="search" placeholder="Buscar aluno..." value="${esc(filters.search)}"></label>`;
const table = (headers, rows, message = 'Nenhum registro encontrado.') => `<div class="table-scroll"><table class="table"><thead><tr>
  ${headers.map(head => `<th scope="col">${head}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(row => `<tr>${row.map(value => `<td>${value}</td>`).join('')}</tr>`).join('') :
    `<tr><td colspan="${headers.length}" class="empty">${message}</td></tr>`}</tbody></table></div>`;
function paginated(items, headers, row, noun) {
  const page = Math.min(filters.page || 1, Math.max(1, Math.ceil(items.length / pageSize)));
  const start = (page - 1) * pageSize;
  return `${table(headers, items.slice(start, start + pageSize).map(row))}
    <footer class="table-footer"><span>${items.length ? `Mostrando ${start + 1}–${Math.min(start + pageSize, items.length)} de ${items.length} ${noun}` : `0 ${noun}`}</span>
      <div class="actions">${btn('Anterior', { action: 'page', id: page - 1, disabled: page <= 1, tone: 'ghost' })}
      ${btn('Próximo', { action: 'page', id: page + 1, disabled: start + pageSize >= items.length })}</div></footer>`;
}
const normalized = str => (str || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const matching = name => normalized(name).includes(normalized(filters.search));
const feeRows = () => [...db.situacao_mensalidade].sort((a, b) => b.competencia.localeCompare(a.competencia) || a.id - b.id);
const metric = (title, value, { ico, hint, color = '', alert = false } = {}) => `<article class="panel metric ${alert ? 'alert' : ''}">
  <div class="metric-top"><span>${title}</span>${ico ? `<span class="metric-icon">${icon(ico)}</span>` : ''}</div>
  <strong class="${color}">${value}</strong>${hint ? `<small>${hint}</small>` : ''}</article>`;
const totals = (rows, value = 'valor') => rows.reduce((sum, row) => sum + Number(row[value] || 0), 0);

function dashboard() {
  const all = feeRows();
  const paid = all.filter(row => row.status === 'pago');
  const late = all.filter(row => row.status === 'atrasado');
  const open = all.filter(row => row.status !== 'pago');
  const week = open.filter(row => row.vencimento >= today() && row.vencimento <= shiftDate(today(), 7));
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(referenceMonth(), i - 5));
  const revenue = months.map(month => totals(paid.filter(row => row.data_pagamento.startsWith(month)), 'valor_pago'));
  const largest = Math.max(1, ...revenue);
  const shown = [...open].sort((a, b) => b.competencia.localeCompare(a.competencia) || a.id - b.id).slice(0, 5);
  return `${pageHeader('Dashboard', newFee(), 'Controle operacional da academia e finanças')}
    <div class="stack">
      <section class="metrics" aria-label="Indicadores">
        ${metric('Alunos ativos', db.aluno.filter(row => row.ativo).length, { ico: 'users', hint: 'Matrículas ativas' })}
        ${metric('Inadimplentes', new Set(late.map(row => row.aluno_id)).size, { ico: 'alert', hint: `<span class="red">${late.length}</span> mensalidades atrasadas`, color: 'red', alert: true })}
        ${metric('Vencendo esta semana', week.length, { ico: 'hour', hint: 'Nos próximos 7 dias' })}
        ${metric('Receita do mês', money(revenue.at(-1)), { ico: 'card', hint: 'Pagamentos recebidos' })}
      </section>
      <section class="panel"><div class="chart-heading"><div><h2>Pagamentos Mensais</h2><p class="muted">Evolução da receita consolidada nos últimos 6 meses</p></div><span class="legend">Recebido</span></div>
        <div class="chart" aria-label="Receita mensal dos últimos seis meses">
          ${months.map((month, i) => `<div class="chart-col" aria-label="${monthLabel(month)} · ${money(revenue[i])}" title="${money(revenue[i])}"><div class="chart-track">
          <div class="bar" style="--size:${revenue[i] / largest * 83}%"><span class="chart-value">R$ ${esc(compact.format(revenue[i]))}</span></div></div>
          <span class="chart-month">${monthLabel(month)}</span></div>`).join('')}
        </div>
      </section>
      <section class="panel table-panel"><h2>Alunos com Pagamento Pendente</h2>
        ${table(['Nome', 'Faixa', 'Valor', 'Vencimento', 'Status', 'Ação'], shown.map(row => [studentLink(find('aluno', row.aluno_id)), beltTag(currentBelt(row.aluno_id)), money(row.valor), `<span class="muted">${date(row.vencimento)}</span>`, tag(row.status), btn('Receber', { action: 'receive', id: row.id, tone: 'danger' })]), 'Todas as mensalidades estão em dia.')}
      </section>
    </div>`;
}

function students() {
  const items = db.aluno.filter(row => matching(row.nome) && (!filters.belt || currentBelt(row.id) === filters.belt));
  return `${pageHeader('Alunos', search() + selectFilter('belt', [['', 'Faixa: Todas'], ...asOptions(belts)]) + newStudent(), '', 'with-search')}
    <section class="panel" id="results">${paginated(items, ['Aluno', 'Telefone', 'Matrícula', 'Faixa', 'Status', 'Ações'], row => [
      studentLink(row, true), esc(row.telefone), `<span class="muted">${date(row.data_matricula)}</span>`, beltTag(currentBelt(row.id)), tag(row.ativo ? 'active' : 'inactive'),
      `<div class="row-actions">${iconBtn('Editar aluno', 'edit', { href: `#alunos/${row.id}/editar` })}${iconBtn('Ver ficha do aluno', 'eye', { href: `#alunos/${row.id}` })}</div>`,
    ], 'alunos')}</section>`;
}

function fees() {
  const items = feeRows().filter(row => matching(find('aluno', row.aluno_id)?.nome) && (!filters.status || row.status === filters.status));
  const statusOptions = [['', 'Status: Todos'], ['pago', 'Pago'], ['pendente', 'Pendente'], ['atrasado', 'Atrasado']];
  return `${pageHeader('Mensalidades', search() + selectFilter('status', statusOptions) + newFee(), '', 'with-search')}
    <section class="panel" id="results">${paginated(items, ['Aluno', 'Valor', 'Vencimento', 'Status', 'Pagamento', 'Ações'], row => [
      studentLink(find('aluno', row.aluno_id)), money(row.valor), `<span class="muted">${date(row.vencimento)}</span>`, tag(row.status), date(row.data_pagamento),
      `<div class="row-actions">
        ${row.status !== 'pago' ? iconBtn('Registrar pagamento', 'card', { action: 'receive', id: row.id, red: true }) : ''}
        ${row.status === 'atrasado' ? iconBtn('Gerar mensagem de cobrança', 'message', { action: 'charge', id: row.id }) : ''}
        ${iconBtn(row.status === 'pago' ? 'Ver pagamento' : 'Editar mensalidade', row.status === 'pago' ? 'eye' : 'edit', { action: 'fee', id: row.id })}
      </div>`,
    ], 'registros')}</section>`;
}

function studentDetail(student) {
  const { id, nome, ativo } = student;
  const history = feeRows().filter(row => row.aluno_id === id);
  const paid = history.filter(row => row.status === 'pago').sort((a, b) => b.data_pagamento.localeCompare(a.data_pagamento));
  const late = history.filter(row => row.status === 'atrasado').length;
  const cpf = student.cpf?.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  const enrollment = db.aluno_turma.filter(row => row.aluno_id === id);
  const lesson = db.aula.filter(a => enrollment.some(row => row.turma_id === a.turma_id));
  const beltHistory = graduations(id);
  const gradeByModality = new Map();
  for (const grade of beltHistory) {
    if (!gradeByModality.has(grade.modalidade_id)) gradeByModality.set(grade.modalidade_id, grade);
  }
  const currentGrades = [...gradeByModality.values()].map(grade =>
    `${find('modalidade', grade.modalidade_id)?.nome || 'Modalidade'} · ${grade.faixa} (${grade.graus}º)`);
  const data = [
    ['Nome completo', nome], ['CPF', cpf], ['RG', student.rg], ['Data de nascimento', date(student.data_nasc)],
    ['Telefone', student.telefone], ['E-mail', student.email], ['Endereço', student.endereco, true],
    ['Matrícula', date(student.data_matricula)], ['Faixas atuais', currentGrades.join(', ')],
    ['Mestre', find('mestre', student.mestre_id)?.nome], ['Responsável', find('responsavel', student.responsavel_id)?.nome],
    ['Turmas', enrollment.map(row => classLabel(row.turma_id)).join(', '), true],
    ...(student.observacoes ? [['Observações', student.observacoes, true]] : []),
  ];
  return `${crumbs(nome)}
    ${pageHeader(`<span class="title-tags">${esc(nome)} ${beltTag(currentBelt(id))} ${tag(ativo ? 'active' : 'inactive')}</span>`)}
    <div class="details">
      <div>
        <section class="panel"><div class="card-heading"><h2>Dados Pessoais</h2>${btn('Editar', { href: `#alunos/${id}/editar`, icon: 'edit' })}</div>
          <dl class="detail-list">${data.map(([label, value, wide]) => `<div class="${wide ? 'wide' : ''}"><dt>${label}</dt><dd>${esc(value || '—')}</dd></div>`).join('')}</dl>
          <div class="form-actions">${btn(ativo ? 'Inativar aluno' : 'Reativar aluno', { action: 'toggle-student', id, tone: ativo ? 'danger' : 'ghost' })}</div>
        </section>
        <section class="panel"><h2>Aulas do Aluno</h2>${lesson.length ? lesson.map(row => {
          const linked = db.aluno_aula.some(link => link.aluno_id === id && link.aula_id === row.id);
          return `<div class="setting-row"><span>${esc(row.dia_semana)} · ${esc(row.horario.slice(0, 5))}<br><small class="muted">${esc(classLabel(row.turma_id))}</small></span>
            ${btn(linked ? 'Remover vínculo' : 'Vincular', { action: 'toggle-lesson', id: row.id, tone: 'ghost' })}</div>`;
        }).join('') : '<p class="help">As turmas do aluno ainda não têm aulas cadastradas.</p>'}</section>
      </div>
      <div><div class="metrics">
        ${metric('Última Mensalidade Paga', date(paid[0]?.data_pagamento), { color: 'green' })}
        ${metric('Mensalidades Pagas', `${paid.length} ${paid.length === 1 ? 'parcela' : 'parcelas'}`)}
        ${metric('Atrasos Registrados', `${late} ${late === 1 ? 'pendência' : 'pendências'}`, { color: 'red' })}
      </div>
      <section class="panel table-panel"><h2>Histórico de Mensalidades</h2>
        ${table(['Mês/Ano', 'Valor', 'Vencimento', 'Pagamento', 'Status'], history.map(row => [periodLabel(row.competencia), money(row.valor), date(row.vencimento), date(row.data_pagamento), tag(row.status)]))}
      </section>
      <section class="panel table-panel"><div class="card-heading"><h2>Histórico de Graduação</h2>${btn('Nova graduação', { action: 'grade', id, icon: 'plus' })}</div>
        ${table(['Modalidade', 'Faixa', 'Graus', 'Registro'], beltHistory.map(row => [esc(find('modalidade', row.modalidade_id)?.nome), beltTag(row.faixa), row.graus, date(row.data_registro)]))}
      </section></div>
    </div>`;
}

function field(name, label, { value, placeholder, items, type = 'text', wide = false, optional = false, min, max, step, readonly, length, minLength, autocomplete } = {}) {
  const required = optional ? '' : 'required';
  const attrs = `name="${name}" ${required}`;
  const textBox = `<input ${attrs} type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${min !== undefined ? `min="${min}"` : ''} ${max !== undefined ? `max="${max}"` : ''}
    ${step ? `step="${step}"` : ''} ${length ? `maxlength="${length}"` : ''} ${minLength ? `minlength="${minLength}"` : ''}
    ${autocomplete ? `autocomplete="${autocomplete}"` : ''} ${readonly ? 'readonly' : ''}>`;
  const select = items && `<select ${attrs}>${options(items, value)}</select>`;
  return `<label class="field ${wide ? 'wide' : ''}"><span>${label}</span>${select || textBox}</label>`;
}
const section = (name, fields) => `<section class="form-section"><h2>${name}</h2><div class="fields">${fields}</div></section>`;
const formError = '<p class="error" role="alert"></p>';
function formFooter(label, href) {
  return `<div class="form-actions">${btn('Cancelar', href ? { href, tone: 'ghost' } : { action: 'close', tone: 'ghost' })}
    <button class="button primary" type="submit">${label}</button></div>`;
}
function studentForm(student) {
  const id = student?.id;
  const item = student || {};
  const title = id ? 'Editar Aluno' : 'Novo Aluno';
  const selected = db.aluno_turma.filter(row => row.aluno_id === id).map(row => row.turma_id);
  const f = (name, label, extra) => field(name, label, { value: item[name], ...extra });
  const ready = db.mestre.length && db.turma.length;
  const classChoices = `<fieldset class="class-choices"><legend>Turmas e modalidades</legend><div>
    ${db.turma.map(row => `<label><input type="checkbox" name="turmas" value="${row.id}" ${selected.includes(row.id) ? 'checked' : ''}>
      ${esc(classLabel(row.id))}</label>`).join('')}
    </div></fieldset>`;
  return `${crumbs(title)}${pageHeader(title)}
    <section class="panel form-panel"><form data-form="student" data-id="${id || ''}">
      ${section('Dados pessoais', f('nome', 'Nome completo', { wide: true, placeholder: 'Nome completo do aluno', length: 100 }) +
        f('cpf', 'CPF', { placeholder: '000.000.000-00', length: 14 }) + f('rg', 'RG', { placeholder: 'Documento de identidade', length: 20 }) +
        f('data_nasc', 'Data de nascimento', { type: 'date', min: '1900-01-01', max: today() }) +
        f('telefone', 'Telefone', { type: 'tel', placeholder: '(11) 90000-0000', length: 20 }) +
        f('email', 'E-mail', { type: 'email', optional: true, wide: true, placeholder: 'email@exemplo.com', length: 254 }))}
      ${section('Endereço', f('endereco', 'Endereço completo', { wide: true, placeholder: 'Rua, Número, Bairro, Cidade - UF', length: 255 }))}
      ${section('Dados da academia', f('data_matricula', 'Data de matrícula', { type: 'date', value: item.data_matricula || today(), min: '1900-01-01' }) +
        f('mestre_id', 'Mestre responsável', { items: [['', 'Selecione um mestre'], ...rowsAsOptions(db.mestre)] }) +
        classChoices +
        (id ? '' : field('faixa', 'Faixa atual', { items: asOptions(belts), value: 'Branca' })))}
      ${section('Responsável legal', f('responsavel_id', 'Responsável cadastrado', { optional: true, items: [['', 'Selecione se aplicável'], ...rowsAsOptions(db.responsavel)] }) +
        `<div><p class="help">Obrigatório para menores de 18 anos.</p>${btn('Novo responsável', { action: 'settings:responsavel', icon: 'plus', tone: 'ghost' })}</div>`)}
      ${section('Observações', `<label class="field wide"><span>Observações administrativas</span>
        <textarea name="observacoes" rows="2" maxlength="500" placeholder="Informações adicionais sobre a matrícula">${esc(item.observacoes)}</textarea></label>`)}
      ${ready ? '' : `<p class="help">Cadastre um mestre e uma turma nas <a href="#configuracoes">configurações</a> para matricular o aluno.</p>`}
      ${formError}${formFooter('Salvar Aluno', id ? `#alunos/${id}` : '#alunos')}
    </form></section>`;
}

function reportRows() {
  return feeRows().filter(row => (!filters.month || row.competencia.startsWith(filters.month)) &&
    (!filters.status || row.status === filters.status));
}

function reports() {
  const rows = reportRows();
  return `${pageHeader('Relatórios', btn('Exportar CSV', { action: 'export', icon: 'download', tone: 'primary', disabled: !rows.length }), 'Consulte os recebimentos e as mensalidades em aberto')}
    <div class="stack">
      <div class="actions" style="justify-content:flex-start">
        <label class="field">Competência<input type="month" value="${esc(filters.month)}" data-filter="month"></label>
        <label class="field">Situação${selectFilter('status', [['', 'Todos os status'], ['pago', 'Pago'], ['pendente', 'Pendente'], ['atrasado', 'Atrasado']])}</label>
      </div>
      <div class="report-grid">${['pago', 'pendente', 'atrasado'].map(status => {
        const subset = rows.filter(row => row.status === status);
        return metric(statusNames[status], money(totals(subset)), { hint: `${subset.length} ${subset.length === 1 ? 'mensalidade' : 'mensalidades'}`, color: status === 'atrasado' ? 'red' : status === 'pago' ? 'green' : '' });
      }).join('')}</div>
      <section class="panel" id="results">${paginated(rows, ['Aluno', 'Competência', 'Vencimento', 'Valor', 'Status', 'Pagamento'], row => [
        studentLink(find('aluno', row.aluno_id)), periodLabel(row.competencia), date(row.vencimento), money(row.valor), tag(row.status), date(row.data_pagamento),
      ], 'registros')}</section>
    </div>`;
}

const settingNames = { mestre: 'Mestres', responsavel: 'Responsáveis', modalidade: 'Modalidades', turma: 'Turmas', aula: 'Aulas' };
const settingSingular = { mestre: 'mestre', responsavel: 'responsável', modalidade: 'modalidade', turma: 'turma', aula: 'aula' };
const feminine = ['modalidade', 'turma', 'aula'];
const addSetting = type => `${feminine.includes(type) ? 'Nova' : 'Novo'} ${settingSingular[type]}`;

function settingLabel(type, row) {
  if (type === 'turma') return classLabel(row.id);
  if (type === 'aula') return `${row.dia_semana} às ${row.horario.slice(0, 5)} · ${classLabel(row.turma_id)}`;
  return row.nome;
}
function settings() {
  return `${pageHeader('Configurações', btn('Sair', { action: 'logout', tone: 'ghost' }), 'Cadastros, horários e acessos da academia')}
    <div class="settings-grid">${Object.keys(settingNames).map(type => `<section class="panel">
      <div class="card-heading"><h2>${settingNames[type]}</h2>${btn(addSetting(type), { action: `settings:${type}`, icon: 'plus' })}</div>
      <div>${db[type].length ? db[type].map(row => `<div class="setting-row">
        <span>${esc(settingLabel(type, row))}</span>${iconBtn('Editar ' + settingSingular[type], 'edit', { action: `settings:${type}`, id: row.id })}
      </div>`).join('') : '<p class="help">Nenhum registro cadastrado.</p>'}</div>
    </section>`).join('')}
      <section class="panel">
        <div class="card-heading"><h2>Acessos</h2>${btn('Novo acesso', { action: 'new-access', icon: 'plus' })}</div>
        <p class="help">Crie contas de administradores e mestres para entrar no TATAME.</p>
      </section>
    </div>`;
}

function schedule() {
  return `${pageHeader('Minhas Aulas', btn('Sair', { action: 'logout', tone: 'ghost' }), 'Horários das turmas sob sua responsabilidade')}
    <section class="panel">${table(['Turma', 'Dia', 'Horário', 'Valor'], [...db.aula].sort((a, b) => days.indexOf(a.dia_semana) - days.indexOf(b.dia_semana) || a.horario.localeCompare(b.horario)).map(row => [
      esc(classLabel(row.turma_id)), esc(row.dia_semana), esc(row.horario.slice(0, 5)), money(row.valor),
    ]), 'Nenhuma aula atribuída.')}</section>`;
}

function showDialog(title, contents) {
  dialog.innerHTML = `<div class="card-heading"><h2 id="dialog-title">${title}</h2>${iconBtn('Fechar', 'close', { action: 'close' })}</div>${contents}`;
  if (!dialog.open) dialog.showModal();
}
dialog.addEventListener('close', () => {
  if (!dialog.open) dialog.replaceChildren();
});

function dialogForm(title, type, inputs, label, id) {
  showDialog(title, `<form data-form="${type}" data-id="${id || ''}"><div class="fields">${inputs}</div>${formError}${formFooter(label)}</form>`);
}

function showAccessForm() {
  const passwordOptions = { type: 'password', minLength: 8, length: 72, autocomplete: 'new-password' };
  dialogForm('Novo Acesso', 'access',
    field('email', 'E-mail', { type: 'email', wide: true, length: 254, autocomplete: 'off' }) +
    field('papel', 'Perfil', { items: [['', 'Selecione um perfil'], ['administrador', 'Administrador'], ['mestre', 'Mestre']], wide: true }) +
    `<div data-access-master hidden style="grid-column:1/-1">${field('mestre_id', 'Mestre associado', {
      items: [['', 'Selecione um mestre'], ...rowsAsOptions(db.mestre)], optional: true,
    })}${db.mestre.length ? '' : '<p class="help">Cadastre primeiro um mestre em Configurações → Mestres.</p>'}</div>` +
    field('password', 'Senha', passwordOptions) + field('password_confirmation', 'Confirmar senha', passwordOptions),
    'Cadastrar acesso');
}

dialog.addEventListener('change', event => {
  if (event.target.name !== 'papel') return;
  const mestre = event.target.form.elements.mestre_id;
  const needsMaster = event.target.value === 'mestre';
  mestre.closest('[data-access-master]').hidden = !needsMaster;
  mestre.required = needsMaster;
});

const findFee = id => find('situacao_mensalidade', id);
function showFee(id) {
  const row = id ? findFee(id) : null;
  if (row?.status === 'pago') {
    showDialog('Pagamento registrado', `<dl class="detail-list">
      <div class="wide"><dt>Aluno</dt><dd>${esc(find('aluno', row.aluno_id)?.nome)}</dd></div>
      <div><dt>Valor pago</dt><dd>${money(row.valor_pago)}</dd></div><div><dt>Forma</dt><dd>${esc(row.forma)}</dd></div>
      <div><dt>Data do pagamento</dt><dd>${date(row.data_pagamento)}</dd></div><div><dt>Vencimento</dt><dd>${date(row.vencimento)}</dd></div>
    </dl>`);
    return;
  }
  const students = db.aluno.filter(item => item.ativo);
  if (!id && !students.length) {
    showDialog('Nova Mensalidade', '<p class="help">Cadastre ou reative um aluno antes de gerar a mensalidade.</p>');
    return;
  }
  const studentField = row ? `<p class="help wide">Aluno · ${esc(find('aluno', row.aluno_id)?.nome)}</p>` :
    field('aluno_id', 'Aluno', { wide: true, items: [['', 'Selecione um aluno'], ...rowsAsOptions(students)] });
  dialogForm(row ? 'Editar Mensalidade' : 'Nova Mensalidade', 'fee', studentField +
    field('competencia', 'Competência', { type: 'month', value: row?.competencia.slice(0, 7) || referenceMonth() }) +
    field('vencimento', 'Vencimento', { type: 'date', value: row?.vencimento || today() }) +
    field('valor', 'Valor (R$)', { type: 'number', min: '0.01', max: '99999999.99', step: '0.01', value: row?.valor, wide: true }), 'Salvar Mensalidade', id);
}
function showPayment(id) {
  const row = findFee(id);
  if (row.status === 'pago') return showFee(id);
  dialogForm('Registrar Pagamento', 'payment',
    `<p class="help wide">${esc(find('aluno', row.aluno_id)?.nome)} · ${money(row.valor)} · Vence em ${date(row.vencimento)}</p>` +
    field('data_pagamento', 'Data do pagamento', { type: 'date', value: today(), max: today() }) +
    field('valor_pago', 'Valor integral (R$)', { type: 'number', value: row.valor, step: '0.01', readonly: true }) +
    field('forma', 'Forma de pagamento', { items: [['', 'Selecione a forma'], ...asOptions(forms)], wide: true }), 'Confirmar Pagamento', id);
}
function showCharge(id) {
  const row = findFee(id);
  const student = find('aluno', row.aluno_id);
  const recipient = find('responsavel', student.responsavel_id)?.nome || student.nome;
  const text = `Olá, ${recipient}! A mensalidade de ${student.nome}, no valor de ${currency.format(Number(row.valor))} e com vencimento em ${date(row.vencimento)}, está em aberto. Por favor, entre em contato com a AGP Team para regularizar o pagamento. Obrigado!`;
  showDialog('Mensagem de Cobrança', `<label class="field"><span>Prévia da mensagem</span><textarea id="charge-message" rows="5">${esc(text)}</textarea></label>
    <div class="form-actions">${btn('Copiar mensagem', { action: 'copy-charge', tone: 'primary' })}</div>`);
}
function showGraduation(id) {
  const modalities = new Set(db.aluno_turma.filter(row => row.aluno_id === id).map(row => find('turma', row.turma_id)?.modalidade_id));
  if (!modalities.size) {
    showDialog('Nova Graduação', '<p class="help">Vincule o aluno a uma turma antes de registrar a graduação.</p>');
    return;
  }
  dialogForm('Nova Graduação', 'grade',
    field('modalidade_id', 'Modalidade', { items: rowsAsOptions(db.modalidade.filter(row => modalities.has(row.id))), wide: true }) +
    field('faixa', 'Faixa', { items: asOptions(belts) }) + field('graus', 'Graus', { type: 'number', value: 0, min: 0, max: 10 }), 'Registrar Graduação', id);
}

function showSetting(type, id) {
  const row = id ? find(type, id) : {};
  const f = (name, label, extra) => field(name, label, { value: row[name], ...extra });
  const name = (max = 100) => f('nome', 'Nome', { wide: true, length: max });
  let inputs;
  switch (type) {
    case 'mestre':
      inputs = name() + f('rg_cpf', 'RG ou CPF', { length: 20 }) + f('faixa', 'Faixa e grau', { length: 30, placeholder: 'Preta · 4º Grau' });
      break;
    case 'responsavel':
      inputs = name() + f('cpf', 'CPF', { length: 14 }) + f('telefone', 'Telefone', { type: 'tel', length: 20 });
      break;
    case 'modalidade':
      inputs = name(50);
      break;
    case 'turma':
      inputs = f('modalidade_id', 'Modalidade', { items: rowsAsOptions(db.modalidade) }) + f('categoria', 'Categoria', { items: asOptions(['Infantil', 'Adulto']) });
      break;
    case 'aula':
      if (!db.mestre.length || !db.turma.length) {
        showDialog('Nova Aula', '<p class="help">Cadastre um mestre e uma turma para criar uma aula.</p>');
        return;
      }
      inputs = f('mestre_id', 'Mestre', { items: rowsAsOptions(db.mestre) }) + f('turma_id', 'Turma', { items: db.turma.map(row => [row.id, classLabel(row.id)]) }) +
        f('dia_semana', 'Dia da semana', { items: asOptions(days) }) + f('horario', 'Horário', { type: 'time' }) +
        f('valor', 'Valor (R$)', { value: row.valor ?? 0, type: 'number', min: 0, max: '99999999.99', step: '0.01' });
      break;
  }
  dialogForm(id ? 'Editar ' + settingSingular[type] : addSetting(type), 'setting:' + type, inputs, 'Salvar', id);
}

const routes = [
  ['dashboard', 'Dashboard', 'home'], ['alunos', 'Alunos', 'users'], ['mensalidades', 'Mensalidades', 'card'],
  ['relatorios', 'Relatórios', 'bars'], ['configuracoes', 'Configurações', 'settings'],
];
const route = () => location.hash.slice(1).split('/');
function render() {
  if (!profile?.papel) return renderLogin();
  const master = profile.papel === 'mestre';
  const [sectionId, studentId, edit] = route();
  const section = master ? 'aulas' : routes.some(row => row[0] === sectionId) ? sectionId : 'dashboard';
  if (section !== lastSection) { filters = {}; lastSection = section; }
  const nav = master ? [['aulas', 'Minhas Aulas', 'clock']] : routes;
  const masterName = find('mestre', profile.mestre_id);
  const account = masterName?.nome || 'Administrador';
  const caption = masterName?.faixa || 'AGP Team';
  let content;
  switch (section) {
    case 'dashboard': content = dashboard(); break;
    case 'alunos': {
      const student = find('aluno', Number(studentId));
      if (studentId === 'novo') content = studentForm();
      else if (student && edit === 'editar') content = studentForm(student);
      else if (student) content = studentDetail(student);
      else if (studentId) content = pageHeader('Aluno não encontrado', btn('Voltar', { href: '#alunos' }));
      else content = students();
      break;
    }
    case 'mensalidades': content = fees(); break;
    case 'relatorios': content = reports(); break;
    case 'configuracoes': content = settings(); break;
    case 'aulas': content = schedule(); break;
  }
  app.innerHTML = `<div class="shell"><aside class="sidebar">${brand}
    <nav class="nav" aria-label="Navegação principal">${nav.map(([id, title, symbol]) => `<a href="#${id}" ${id === section ? 'aria-current="page"' : ''}>${icon(symbol)}${title}</a>`).join('')}</nav>
    <div class="profile">${avatar(account, 0)}<div><b>${esc(account)}</b><small>${esc(caption)}</small></div></div></aside>
    <main class="content">${content}</main></div>`;
}

function renderLogin() {
  const content = profile
    ? `<p class="help">Esta conta ainda precisa de um perfil de acesso. Solicite a liberação à administração da academia.</p>${btn('Sair', { action: 'logout', tone: 'ghost' })}`
    : `<form data-form="login"><h1>Entrar</h1>
      ${field('email', 'E-mail', { type: 'email', placeholder: 'nome@exemplo.com' })}
      ${field('password', 'Senha', { type: 'password' })}
      ${formError}<button class="button primary">Entrar</button></form>`;
  app.innerHTML = `<main class="login"><section class="panel">${brand}${content}</section></main>`;
}
function showError(message) {
  notification.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notification.textContent = ''; }, 4800);
}
async function load() {
  profile = await store.profile();
  db = profile?.papel ? await store.load(profile.papel) : null;
  render();
}
function errorMessage(error) {
  if (error.code === '23505') {
    if (error.message.includes('cpf')) return 'Este CPF já está cadastrado.';
    if (error.message.includes('competencia')) return 'Este aluno já tem mensalidade para a competência informada.';
    if (error.message.includes('mensalidade_id')) return 'A mensalidade já está quitada.';
    return 'Já existe um registro com esses dados.';
  }
  if (error.code === '42501') return 'Sua conta não tem permissão para esta ação.';
  return error.message || 'Não foi possível concluir a operação.';
}
function exportCsv() {
  const headers = ['Aluno', 'Competência', 'Vencimento', 'Valor (R$)', 'Status', 'Data de pagamento', 'Forma'];
  const rows = reportRows().map(row => [find('aluno', row.aluno_id)?.nome, row.competencia.slice(0, 7), date(row.vencimento),
    Number(row.valor).toFixed(2).replace('.', ','), statusNames[row.status], row.data_pagamento ? date(row.data_pagamento) : '', row.forma]);
  const csvCell = value => {
    const cleaned = String(value ?? '');
    return '"' + (/^\s*[=+\-@]/.test(cleaned) ? "'" : '') + cleaned.replaceAll('"', '""') + '"';
  };
  const csv = [headers, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `tatame-mensalidades-${today()}.csv` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateResults() {
  const section = route()[0];
  if (section === 'relatorios') { render(); return; }
  const next = document.createElement('template');
  next.innerHTML = section === 'alunos' ? students() : fees();
  document.querySelector('#results')?.replaceWith(next.content.querySelector('#results'));
}

app.addEventListener('input', event => {
  if (event.target.dataset.filter !== 'search') return;
  filters.search = event.target.value;
  filters.page = 1;
  updateResults();
});
app.addEventListener('change', event => {
  const name = event.target.dataset.filter;
  if (name && name !== 'search') {
    filters[name] = event.target.value;
    filters.page = 1;
    updateResults();
  }
});

document.addEventListener('click', async event => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const { action, id: rawId } = button.dataset;
  const id = Number(rawId);
  try {
    if (action.startsWith('settings:')) return showSetting(action.split(':')[1], id);
    switch (action) {
      case 'new-access': showAccessForm(); break;
      case 'close': dialog.close(); break;
      case 'page': filters.page = id; updateResults(); break;
      case 'new-fee': showFee(); break;
      case 'fee': showFee(id); break;
      case 'receive': showPayment(id); break;
      case 'charge': showCharge(id); break;
      case 'grade': showGraduation(id); break;
      case 'export': exportCsv(); break;
      case 'copy-charge': {
        const message = dialog.querySelector('#charge-message');
        try {
          await navigator.clipboard.writeText(message.value);
          showError('Mensagem copiada.');
        } catch {
          message.select();
          if (document.execCommand('copy')) showError('Mensagem copiada.');
          else showError('Texto selecionado para copiar.');
        }
        break;
      }
      case 'toggle-student': {
        const row = find('aluno', id);
        showDialog(row.ativo ? 'Inativar aluno' : 'Reativar aluno',
          `<p class="help">${esc(row.nome)} · ${row.ativo ? 'Os dados e históricos serão preservados.' : 'O aluno poderá receber novas mensalidades.'}</p>
          <form data-form="toggle" data-id="${id}">${formError}${formFooter('Confirmar')}</form>`);
        break;
      }
      case 'toggle-lesson': {
        button.disabled = true;
        const student = Number(route()[1]);
        const linked = db.aluno_aula.some(row => row.aluno_id === student && row.aula_id === id);
        await store.enrollLesson(student, find('aula', id), !linked);
        await load();
        showError(linked ? 'Vínculo removido.' : 'Aula vinculada.');
        break;
      }
      case 'logout':
        button.disabled = true;
        await store.signOut();
        location.hash = '';
        await load();
        break;
    }
  } catch (error) {
    button.disabled = false;
    showError(errorMessage(error));
  }
});

function studentPayload(data) {
  const v = Object.fromEntries(data.entries());
  const birth = v.data_nasc;
  const adulthood = new Date(birth + 'T12:00:00Z');
  const originalMonth = adulthood.getUTCMonth();
  adulthood.setUTCFullYear(adulthood.getUTCFullYear() + 18);
  if (adulthood.getUTCMonth() !== originalMonth) adulthood.setUTCDate(0);
  if (adulthood.toISOString().slice(0, 10) > today() && !v.responsavel_id) {
    throw new Error('Selecione o responsável legal para o aluno menor de 18 anos.');
  }
  if (birth > v.data_matricula) throw new Error('A matrícula deve ser posterior ou igual à data de nascimento.');
  if (v.cpf.replace(/\D/g, '').length !== 11) throw new Error('Informe um CPF com 11 dígitos.');
  const { turmas, faixa, ...payload } = v;
  return { values: { ...payload, cpf: payload.cpf.replace(/\D/g, ''), email: payload.email || null, observacoes: payload.observacoes || null, mestre_id: Number(payload.mestre_id),
    responsavel_id: Number(payload.responsavel_id) || null }, classes: data.getAll('turmas').map(Number), belt: faixa };
}

document.addEventListener('submit', async event => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const submit = form.querySelector('[type=submit], button:last-child');
  if (submit.disabled) return;
  const errorNode = form.querySelector('.error');
  errorNode.textContent = '';
  const data = new FormData(form);
  for (const [name, value] of [...data.entries()]) {
    if (name !== 'turmas' && name !== 'password' && name !== 'password_confirmation') data.set(name, value.trim());
  }
  const values = Object.fromEntries(data.entries());
  const type = form.dataset.form;
  const id = Number(form.dataset.id);
  const activeEdit = type === 'setting:responsavel' && document.querySelector('form[data-form=student]');
  let message, target;
  submit.disabled = true;
  try {
    for (const input of form.querySelectorAll('input[required]')) {
      if (input.value.trim() === '') throw new Error('Preencha todos os campos obrigatórios.');
    }
    switch (type) {
      case 'login':
        await store.signIn(values.email, values.password);
        break;
      case 'access':
        if (values.password !== values.password_confirmation) throw new Error('As senhas precisam ser iguais.');
        await store.createAccess({
          email: values.email,
          password: values.password,
          papel: values.papel,
          mestre_id: values.papel === 'mestre' ? Number(values.mestre_id) : null,
        });
        dialog.close();
        showError('Acesso cadastrado. A conta já pode entrar no TATAME.');
        return;
      case 'student': {
        const { values, classes, belt } = studentPayload(data);
        if (!classes.length) throw new Error('Selecione ao menos uma turma.');
        values.ativo = id ? find('aluno', id).ativo : true;
        const saved = await store.saveStudent(id, values, classes, belt);
        target = `#alunos/${saved}`;
        message = 'Aluno salvo.';
        break;
      }
      case 'fee':
        await store.save('mensalidade', { aluno_id: id ? findFee(id).aluno_id : Number(values.aluno_id),
          competencia: values.competencia + '-01', vencimento: values.vencimento, valor: Number(values.valor) }, id);
        message = 'Mensalidade salva.';
        break;
      case 'payment':
        await store.save('pagamento', { mensalidade_id: id, data_pagamento: values.data_pagamento, valor_pago: Number(values.valor_pago), forma: values.forma });
        message = 'Pagamento registrado.';
        break;
      case 'grade':
        await store.save('graduacao', { aluno_id: id, modalidade_id: Number(values.modalidade_id), faixa: values.faixa, graus: Number(values.graus) });
        message = 'Graduação registrada.';
        break;
      case 'toggle': {
        const active = !find('aluno', id).ativo;
        await store.save('aluno', { ativo: active }, id);
        message = active ? 'Aluno reativado.' : 'Aluno inativado.';
        break;
      }
      default: {
        const table = type.split(':')[1];
        for (const key of ['modalidade_id', 'mestre_id', 'turma_id', 'valor']) {
          if (Object.hasOwn(values, key)) values[key] = Number(values[key]);
        }
        if (table === 'responsavel') {
          values.cpf = values.cpf.replace(/\D/g, '');
          if (values.cpf.length !== 11) throw new Error('Informe um CPF com 11 dígitos.');
        }
        const saved = await store.save(table, values, id);
        if (activeEdit) {
          db = await store.load(profile.papel);
          const select = activeEdit.elements.responsavel_id;
          select.innerHTML = options([['', 'Selecione se aplicável'], ...rowsAsOptions(db.responsavel)], saved);
          dialog.close();
          showError('Responsável salvo.');
          return;
        }
        message = 'Cadastro salvo.';
      }
    }
  } catch (error) {
    errorNode.textContent = errorMessage(error);
    submit.disabled = false;
    return;
  }
  dialog.close();
  if (target) location.hash = target;
  try {
    await load();
    if (message) showError(message);
  } catch (error) {
    if (type === 'login') errorNode.textContent = errorMessage(error);
    else showError('Registro salvo. Atualize a página para carregar os dados.');
    submit.disabled = false;
  }
});

window.addEventListener('hashchange', () => {
  if (!db) return;
  dialog.close();
  render();
  window.scrollTo(0, 0);
});

try {
  await store.init();
  await load();
} catch (error) {
  app.innerHTML = `<main class="login"><section class="panel">${brand}<h1>Falha ao carregar</h1><p class="error">${esc(errorMessage(error))}</p><button class="button" onclick="location.reload()">Tentar novamente</button></section></main>`;
}

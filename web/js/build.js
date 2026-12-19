const CV_FIELDS = [['name','Full name'],['title','Target role'],['email','Email'],['phone','Phone'],['links','GitHub, LinkedIn, portfolio'],['summary','Summary (2 lines)',1],['skills','Skills',1],
 ['projects','Projects: a title line, then points starting with "-"',1],['experience','Experience or internships (same format)',1],['education','Education',1],['certs','Certifications and achievements',1]];
function blocks(text) {
  let out = '', list = false;
  for (const l of text.split('\n').map(s => s.trim()).filter(Boolean)) {
    const b = /^[-•*]\s*/.test(l);
    if (b && !list) out += '<ul>'; if (!b && list) out += '</ul>'; list = b;
    out += b ? `<li>${esc(l.replace(/^[-•*]\s*/, ''))}</li>` : `<p>${esc(l)}</p>`;
  }
  return out + (list ? '</ul>' : '');
}
function cvHTML(d) {
  const sec = (h, k) => d[k]?.trim() ? `<h2>${h}</h2>${blocks(d[k])}` : '';
  return `<header><h1>${esc(d.name || 'Your Name')}</h1><p><b>${esc(d.title)}</b></p><p>${[d.email, d.phone, d.links].filter(Boolean).map(esc).join(' | ')}</p></header>
  ${sec('Summary','summary')}${sec('Skills','skills')}${sec('Projects','projects')}${sec('Experience','experience')}${sec('Education','education')}${sec('Certifications','certs')}`;
}
views.build = el => {
  const d = store.get('cv', {}); let tpl = store.get('tpl', 'modern');
  el.innerHTML = `<h2 class="noprint">Build a one-page resume</h2><div class="split"><form class="card noprint">
  <label for="tpl">Template</label><select id="tpl"><option value="modern">Modern</option><option value="classic">Classic</option><option value="plain">Plain (ATS friendly)</option></select>
  ${CV_FIELDS.map(([k, l, big]) => `<label for="f-${k}">${esc(l)}</label>${big ? `<textarea id="f-${k}" name="${k}" style="min-height:80px"></textarea>` : `<input id="f-${k}" name="${k}">`}`).join('')}
  <div class="row" style="margin-top:14px"><button class="btn" type="button" id="pdf">Save as PDF</button><button class="btn ghost" type="button" id="use">Use in checker</button></div></form>
  <div><div class="paper" id="paper"></div><p class="mute noprint" id="fit"></p></div></div>`;
  const paper = $('#paper', el), form = $('form', el);
  const draw = () => {
    paper.className = 'paper ' + tpl; paper.innerHTML = cvHTML(d);
    $('#fit', el).textContent = paper.innerText.split(/\s+/).length > 550 ? 'This may run past one page. Trim older or weaker points.' : 'Check the print preview to confirm it fits one page.';
  };
  CV_FIELDS.forEach(([k]) => form.elements[k].value = d[k] || '');
  $('#tpl', el).value = tpl;
  form.onsubmit = e => e.preventDefault();
  form.oninput = e => { if (e.target.id === 'tpl') store.set('tpl', tpl = e.target.value); else { d[e.target.name] = e.target.value; store.set('cv', d); } draw(); };
  $('#pdf', el).onclick = () => printPage((d.name || 'My') + ' Resume');
  $('#use', el).onclick = () => { store.set('resume', paper.innerText); location.hash = 'check'; };
  draw();
};

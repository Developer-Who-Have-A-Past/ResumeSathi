views.cover = el => {
  const d = store.get('cover', {}), cv = store.get('cv', {});
  const f = [['company','Company'],['role','Role'],['skills','Two or three relevant skills'],['project','Your best project'],['did','What you did in it (start with a verb, e.g. "built the login and dashboard")'],['why','Why this company (one sentence)']];
  el.innerHTML = `<h2 class="noprint">Cover letter</h2><div class="split"><div class="card noprint">${f.map(([k, l]) => `<label for="c-${k}">${esc(l)}</label><input id="c-${k}" data-k="${k}" value="${esc(d[k])}">`).join('')}
  <p class="mute">Edit the letter directly before saving.</p><div class="row"><button class="btn" id="pdf">Save as PDF</button><button class="btn ghost" id="copy">Copy</button></div></div>
  <div class="paper" id="letter" contenteditable="true" style="white-space:pre-wrap" aria-label="Letter"></div></div>`;
  const letter = $('#letter', el);
  const draw = () => letter.textContent = `Dear Hiring Team at ${d.company || '[company]'},

I am applying for the ${d.role || '[role]'} position. My strongest relevant skills are ${d.skills || '[skills]'}.

In my project ${d.project || '[project]'}, I ${(d.did || '[what you did]').replace(/\.$/, '')}. I can walk you through the decisions I made and what I would improve.

${d.why || '[why this company]'}

I would welcome the chance to discuss how I can contribute. Thank you for your time.

Regards,
${cv.name || '[your name]'}
${[cv.email, cv.phone].filter(Boolean).join(' | ')}`;
  el.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { d[i.dataset.k] = i.value; store.set('cover', d); draw(); });
  $('#pdf', el).onclick = () => printPage('Cover Letter');
  $('#copy', el).onclick = () => navigator.clipboard.writeText(letter.innerText).then(() => toast('Copied'), () => toast('Select the text and copy it'));
  draw();
};

views.repo = el => {
  el.innerHTML = `<h2>Project check</h2><form class="card"><label for="url">Public GitHub repository link</label><input id="url" placeholder="https://github.com/user/project" required><div class="row" style="margin-top:14px"><button class="btn">Check repo</button></div><p class="mute">Needs internet. GitHub limits how many checks you can run per hour.</p></form><div id="out" aria-live="polite"></div>`;
  $('form', el).onsubmit = async e => {
    e.preventDefault(); const out = $('#out', el);
    const m = $('#url', el).value.match(/github\.com\/([\w.-]+)\/([\w.-]+)/);
    if (!m) return toast('Enter a GitHub repo link');
    out.innerHTML = '<div class="card">Checking…</div>';
    const api = `https://api.github.com/repos/${m[1]}/${m[2].replace(/\.git$/, '')}`;
    try {
      const res = await fetch(api); if (!res.ok) throw Error(res.status === 404 ? 'Repository not found or private.' : 'GitHub refused the request. Try again later.');
      const repo = await res.json();
      const [files, readme] = await Promise.all([fetch(api + '/contents').then(r => r.ok ? r.json() : []), fetch(api + '/readme', {headers: {Accept: 'application/vnd.github.raw+json'}}).then(r => r.ok ? r.text() : '')]);
      const names = files.map(f => f.name.toLowerCase());
      const checks = [[!!repo.description,'Has a one-line description'],[readme.length > 500,'README explains the project (500+ characters)'],[/install|setup|getting started|how to run|npm |pip /i.test(readme),'README says how to run it'],[/!\[|<img/i.test(readme),'README has a screenshot or image'],[!!repo.homepage || /live demo|\.github\.io|vercel\.app|netlify\.app/i.test(readme),'Has a live demo link'],[names.includes('.gitignore'),'Has a .gitignore'],[!names.some(n => n === '.env' || n === 'node_modules'),'No .env or node_modules committed at the top level'],[names.some(n => /test|spec/.test(n)),'Has tests at the top level'],[!repo.fork,'Is your own work, not a fork']];
      out.innerHTML = `<div class="card"><h3>${esc(repo.full_name)}: ${checks.filter(c => c[0]).length} of ${checks.length}</h3><p class="mute">Main language: ${esc(repo.language || 'unknown')}</p>${checks.map(([ok, t]) => `<div class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'} ${esc(t)}</div>`).join('')}</div>`;
    } catch (err) { out.innerHTML = `<div class="card bad">${esc(err instanceof TypeError ? 'No internet connection.' : err.message)}</div>`; }
  };
};

views.track = el => {
  const list = store.get('jobs', []), states = ['Applied','Assessment','Interview','Offer','Rejected'];
  el.innerHTML = `<h2>Application tracker</h2><form class="card"><div class="grid"><div><label for="co">Company</label><input id="co" required></div><div><label for="ro">Role</label><input id="ro" required></div></div><div class="row" style="margin-top:14px"><button class="btn">Add</button><button class="btn ghost" type="button" id="csv">Export CSV</button></div></form><div id="list"></div>`;
  const box = $('#list', el);
  const draw = () => {
    store.set('jobs', list);
    box.innerHTML = list.map((j, i) => `<div class="card row" style="justify-content:space-between"><div><b>${esc(j.company)}</b><br><span class="mute">${esc(j.role)} · ${esc(j.date)}</span></div><div class="row"><select data-i="${i}" aria-label="Status" style="width:auto">${states.map(s => `<option ${s === j.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn ghost sm" data-del="${i}">Delete</button></div></div>`).join('') || '<p class="mute">Nothing here yet. Add your first application.</p>';
  };
  $('form', el).onsubmit = e => { e.preventDefault(); list.unshift({company: $('#co', el).value, role: $('#ro', el).value, date: new Date().toLocaleDateString('en-IN'), status: 'Applied'}); e.target.reset(); draw(); };
  box.onchange = e => { list[e.target.dataset.i].status = e.target.value; store.set('jobs', list); };
  box.onclick = e => { const i = e.target.dataset.del; if (i !== undefined && confirm('Delete this application?')) { list.splice(i, 1); draw(); } };
  $('#csv', el).onclick = () => {
    const q = v => '"' + String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
    saveText('applications.csv', [['Company','Role','Date','Status'], ...list.map(j => [j.company, j.role, j.date, j.status])].map(r => r.map(q).join(',')).join('\n'), 'text/csv');
  };
  draw();
};

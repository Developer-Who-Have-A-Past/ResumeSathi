// Reading files: DOCX is a zip, so unzip word/document.xml natively. PDF uses the bundled pdf.js.
async function docxText(buf) {
  const d = new DataView(buf), u = new Uint8Array(buf);
  let e = buf.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('not a DOCX');
  let p = d.getUint32(e + 16, true);
  for (let i = 0; i < d.getUint16(e + 10, true); i++) {
    const n = d.getUint16(p + 28, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + n));
    if (name === 'word/document.xml') {
      const lh = d.getUint32(p + 42, true), at = lh + 30 + d.getUint16(lh + 26, true) + d.getUint16(lh + 28, true);
      let data = u.subarray(at, at + d.getUint32(p + 20, true));
      if (d.getUint16(p + 10, true) === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      const xml = new TextDecoder().decode(data).replace(/<\/w:p>/g, '\n').replace(/<w:(tab|br)\/>/g, ' ').replace(/<[^>]+>/g, '');
      const t = document.createElement('textarea'); t.innerHTML = xml; return t.value;
    }
    p += 46 + n + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  throw Error('no text found');
}
async function pdfText(buf) {
  const base = document.baseURI, pdf = await import(new URL('vendor/pdf.min.mjs', base).href);
  pdf.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', base).href;
  const doc = await pdf.getDocument({data: buf}).promise; let out = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    out += c.items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('') + '\n';
  }
  return out;
}

const has = (text, alias) => new RegExp('(^|[^a-z0-9+#.])' + alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9+#]|\\.(?![a-z0-9]))', 'i').test(text);
const SOFT = /(good to have|nice to have|preferred|bonus|a plus|added advantage|desirable)/i;
const HEAD = /^\s*(projects?|experience|work experience|internships?|skills|technical skills|education|certifications?|summary|objective|achievements)\b[^a-z]{0,3}$|^\s*(academic|personal|key) projects\s*:?$/i;

function analyze(resume, jd) {
  // Split the job post into required and optional lines. An optional heading covers the lines below it.
  let soft = false; const must = [], good = [];
  for (const line of jd.split(/\n|(?<=[.!?])\s+/)) {
    const heading = line.trim().length < 45 && /:\s*$/.test(line);
    if (heading) soft = SOFT.test(line); else if (!line.trim()) soft = false;
    (soft || SOFT.test(line) ? good : must).push(line);
  }
  // A skill is "proven" only when it appears under projects or experience.
  let inProof = false; const proof = [];
  for (const line of resume.split('\n')) {
    if (line.trim().length < 40 && HEAD.test(line)) inProof = /project|experience|intern/i.test(line);
    else if (inProof) proof.push(line);
  }
  const proofText = proof.join('\n'), m = must.join('\n'), g = good.join('\n'), found = [];
  for (const [name, al, task] of SKILLS) {
    const level = al.some(a => has(m, a)) ? 'must' : al.some(a => has(g, a)) ? 'good' : null;
    if (!level) continue;
    const state = !al.some(a => has(resume, a)) ? 'missing' : al.some(a => has(proofText, a)) ? 'proven' : 'unproven';
    found.push({name, task, level, state});
  }
  const weight = s => s.level === 'must' ? 2 : 1, value = {proven: 1, unproven: .5, missing: 0};
  const total = found.reduce((t, s) => t + weight(s), 0);
  const score = total ? Math.round(100 * found.reduce((t, s) => t + weight(s) * value[s.state], 0) / total) : 0;
  const words = resume.trim().split(/\s+/).length;
  const basics = [
    [/[\w.+-]+@[\w-]+\.\w+/.test(resume), 'Email address'],
    [/(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/.test(resume), 'Phone number'],
    [/github\.com|linkedin\.com|github|linkedin/i.test(resume), 'GitHub or LinkedIn link'],
    [/projects?/i.test(resume), 'Projects section'],
    [/education/i.test(resume), 'Education section'],
    [words >= 150 && words <= 650, `Length suits one page (${words} words)`],
    [/\d+\s?(%|users|ms|seconds|records|pages|screens)/i.test(resume), 'At least one measurable result'],
    [!/responsible for|worked on|hard[- ]?working/i.test(resume), 'No vague phrases like "worked on"']
  ];
  return {skills: found, score, basics};
}

views.check = el => {
  el.innerHTML = `<h2>Check your resume against a job</h2>
  <div class="card"><label for="file">Resume file (PDF, DOCX or TXT)</label><input type="file" id="file" accept=".pdf,.docx,.txt">
  <label for="resume">Resume text (check that it was read correctly)</label><textarea id="resume"></textarea>
  <label for="jd">Job post from Naukri, LinkedIn, Internshala or elsewhere</label><textarea id="jd"></textarea>
  <div class="row" style="margin-top:14px"><button class="btn" id="go">Check match</button></div></div><div id="out" aria-live="polite"></div>`;
  const r = $('#resume', el), j = $('#jd', el);
  r.value = store.get('resume', ''); j.value = store.get('jd', '');
  r.oninput = () => store.set('resume', r.value); j.oninput = () => store.set('jd', j.value);
  $('#file', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const b = await f.arrayBuffer();
      const t = /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? await pdfText(b) : /\.docx$/i.test(f.name) || f.type.includes('wordprocessing') ? await docxText(b) : new TextDecoder().decode(b);
      if (!t.trim()) return toast('No text found. Is it a scanned image?');
      r.value = t.trim(); r.oninput(); toast('Resume read');
    } catch (err) { console.error(err); toast('Could not read this file. Paste the text instead.'); }
  };
  $('#go', el).onclick = () => {
    if (!r.value.trim() || !j.value.trim()) return toast('Add your resume and a job post');
    const a = analyze(r.value, j.value), out = $('#out', el);
    if (!a.skills.length) { out.innerHTML = '<div class="card">No known tech skills found in this job post. Paste the full description.</div>'; return; }
    const group = (state, cls, title) => { const l = a.skills.filter(s => s.state === state); return `<h3>${title} (${l.length})</h3><div class="chips">${l.map(s => `<span class="chip ${cls}">${esc(s.name)} · ${s.level === 'must' ? 'must-have' : 'good to have'}</span>`).join('') || '<span class="mute">None</span>'}</div>`; };
    const todo = a.skills.filter(s => s.state !== 'proven').sort((x, y) => (x.level !== 'must') - (y.level !== 'must') || (x.state !== 'missing') - (y.state !== 'missing'));
    out.innerHTML = `<div class="card row"><div class="score" style="--p:${a.score}"><span>${a.score}%</span></div><div><h3>Skill match for this post</h3><p class="mute">Keyword estimate. Must-have skills count double.</p></div></div>
    <div class="card">${group('proven','ok','Shown in projects or experience')}${group('unproven','warn','Listed but not proven')}${group('missing','bad','Missing')}</div>
    <div class="card"><h3>Your roadmap</h3><ol>${todo.map(s => `<li><b>${esc(s.name)}</b>: ${s.state === 'missing' ? 'learn the basics. Then try this' : 'add proof with this'}: ${esc(s.task)}.</li>`).join('') || '<li>Every listed skill is backed by a project. Prepare to explain each one.</li>'}</ol></div>
    <div class="card"><h3>Resume basics</h3>${a.basics.map(([ok, t]) => `<div class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'} ${esc(t)}</div>`).join('')}</div>`;
    out.scrollIntoView({behavior: 'smooth'});
  };
};

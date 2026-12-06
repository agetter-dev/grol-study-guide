const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.random() * a.length | 0];
const R = (x, d = 3) => +Number(x).toPrecision(d);

// ===== Real FCC Element 3 pool (supplied by user) =====
if (typeof RP !== "undefined") RP.forEach(r => Q.push({ e: r[7], t: "Pool " + RSUB[r[1]], k: r[0], q: r[2], a: r[3], w: [r[4], r[5], r[6]], f: r[8], x: "From the FCC Element " + r[7] + " question pool (key topic " + r[0] + ").", p: 1 }));
const lastish = o => /^(all|none|both|neither|any one|only one)\b.*\b(above|these|of the)/i.test(o);

// ===== State =====
let S = store.get("v2", { q: {}, f: {}, m: {}, hist: [] });
const save = () => store.set("v2", S);
const P = [0.25, 0.5, 0.7, 0.85, 0.95];            // est. chance of answering right per Leitner box
const INT = [0, 5 * 60e3, 30 * 60e3, 3 * 3600e3, 12 * 3600e3]; // review gaps per box
const rec = q => S.q[q.q];
const pOf = q => { const r = rec(q); return r && r.seen ? P[r.box] : 0.25; };
const est = e => { const l = Q.filter(q => !e || q.e === e); return l.reduce((a, q) => a + pOf(q), 0) / l.length; };
const topicsOf = e => [...new Set(Q.filter(q => !e || q.e === e).map(q => q.t))];
const blind = q => { const r = rec(q); return r && r.blind > 0 && r.box < 3; };
const missed = q => { const r = rec(q); return r && r.seen && r.box === 0; };

function grade(q, ok, conf, retry) {
  const r = S.q[q.q] || (S.q[q.q] = { box: 0, seen: 0, right: 0, wrong: 0, blind: 0, due: 0 });
  r.seen++; ok ? r.right++ : r.wrong++;
  if (ok) {
    if (retry) r.box = Math.max(r.box, 1);
    else if (conf === 0) r.box = Math.max(r.box, 1);   // lucky guess: don't promote
    else r.box = Math.min(4, r.box + 1);
    if (r.blind && conf === 2 && r.box >= 3) r.blind = 0;
  } else { r.box = 0; if (conf === 2) r.blind = (r.blind || 0) + 1; }
  r.due = Date.now() + INT[r.box]; save();
}

// ===== Tabs =====
const TABS = [["home", "Home"], ["quiz", "Practice"], ["drill", "Math Drills"], ["cards", "Flashcards"], ["e1", "E1 Notes"], ["e3", "E3 Notes"], ["calc", "Calculators"]];
TABS.forEach(([id, label]) => {
  const b = document.createElement("button"); b.textContent = label; b.dataset.id = id;
  b.onclick = () => show(id); $("#tabs").appendChild(b);
});
let cur = "home";
function show(id) {
  cur = id;
  $$("section").forEach(s => s.classList.toggle("on", s.id === id));
  $$("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.id === id));
  if (id === "home") renderHome();
  if (id === "quiz" && !ses) renderMenu();
  if (id === "drill") renderDrill();
  if (id === "cards") cardsStart();
  window.scrollTo(0, 0);
}

// ===== Home / dashboard =====
function bar(p, color) { return `<div class="bar"><i style="width:${Math.round(p * 100)}%;background:${color || "var(--acc)"}"></i></div>`; }
const heat = p => `hsl(${Math.round(Math.max(0, Math.min(1, (p - 0.25) / 0.7)) * 120)},62%,42%)`;
function renderHome() {
  const att = Q.filter(q => rec(q) && rec(q).seen).length;
  const e1 = est(1), e3 = est(3);
  const bl = Q.filter(blind).length, ms = Q.filter(missed).length;
  let next;
  if (!att) next = "Start with the <b>diagnostic</b> (about 5 minutes). It finds your weak topics so everything after is targeted.";
  else if (bl) next = `You have <b>${bl} blind spot${bl > 1 ? "s" : ""}</b> (confident but wrong). These are the highest-value things to fix.`;
  else if (ms) next = `<b>${ms}</b> question${ms > 1 ? "s" : ""} still missed. A smart session will hit those first.`;
  else next = "Keep running smart sessions until both readiness numbers sit above 85%, then take a full mock.";
  const tl = topicsOf(0).map(t => {
    const l = Q.filter(q => q.t === t); const p = l.reduce((a, q) => a + pOf(q), 0) / l.length;
    return { t, e: l[0].e, p, seen: l.filter(q => rec(q) && rec(q).seen).length, n: l.length };
  }).sort((a, b) => a.p - b.p);
  const gauge = (lab, v) => `<div class="g"><div class="tag">${lab}</div><div class="big" style="color:${v >= .75 ? "var(--ok)" : "var(--bad)"}">${Math.round(v * 100)}%</div>${bar(v, heat(v))}<div class="tag">pass line 75%</div></div>`;
  $("#dash").innerHTML = `
  <div class="card"><h2>Do this next</h2><p>${next}</p>
    <div class="row"><button class="p" onclick="smart()">Smart session (15)</button>
    <button class="s" onclick="diag()">Diagnostic</button>
    ${bl ? `<button class="s" onclick="review('blind')">Fix blind spots (${bl})</button>` : ""}
    ${ms ? `<button class="s" onclick="review('missed')">Review missed (${ms})</button>` : ""}</div></div>
  <div class="card"><h2>Estimated readiness</h2>
    <div class="grid2">${gauge("Element 1", e1)}${gauge("Element 3", e3)}</div>
    <p class="tag">Estimate from your answers on this practice bank. Unseen questions count as guesses, so it rises as you cover more. Real pool wording differs, so aim well above 75%.</p></div>
  <div class="card"><h2>Weak-spot map <span class="tag">weakest first</span></h2>
    ${tl.map(x => `<div class="trow"><div class="tn"><b>${esc(x.t)}</b> <span class="tag">E${x.e} · ${x.seen}/${x.n} seen</span>${bar(x.p, heat(x.p))}</div><button class="s sm" data-t="${esc(x.t)}">Drill</button></div>`).join("")}</div>`;
  $$("#dash [data-t]").forEach(b => b.onclick = () => drillTopic(b.dataset.t));
}

// ===== Practice menu =====
function renderMenu() {
  const bl = Q.filter(blind).length, ms = Q.filter(missed).length;
  $("#quizBox").innerHTML = `
  <h2>Smart session</h2>
  <p class="tag">Pulls blind spots and missed questions first, then new ones, then items due for review. Missed questions come back 3 questions later until you get them right.</p>
  <div class="row"><select id="sEl"><option value="0">Both elements</option><option value="1">Element 1</option><option value="3">Element 3</option></select>
  <select id="sN"><option>10</option><option selected>15</option><option>25</option><option>40</option></select>
  <button class="p" id="sGo">Start</button></div>
  <h2 style="margin-top:20px">Find gaps</h2>
  <div class="row"><button class="s" id="dGo">Diagnostic: 3 questions per topic</button>
  <button class="s" id="pGo">Real FCC pool: Element 3 (${Q.filter(q => q.p && q.e === 3).length})</button><button class="s" id="p1Go">Real FCC pool: Element 1 (${Q.filter(q => q.p && q.e === 1).length})</button>
  <button class="s" id="hGo">Hard Element 3 set (${Q.filter(q => q.h).length})</button>
  <button class="s" id="rm" ${ms ? "" : "disabled"}>Review missed (${ms})</button>
  <button class="s" id="rb" ${bl ? "" : "disabled"}>Blind spots (${bl})</button></div>
  <h2 style="margin-top:20px">Topic drill</h2>
  <div class="row"><select id="tEl"><option value="0">Both elements</option><option value="1">Element 1</option><option value="3">Element 3</option></select>
  <select id="tTop"></select><button class="s" id="tGo">Drill topic</button></div>
  <h2 style="margin-top:20px">Full mock exam</h2>
  <p class="tag">24 random Element 1 questions, or 100 Element 3 questions drawn one per key topic from the real FCC pool, like the real exam, no feedback until the end, like the real thing. 75% to pass.</p>
  <div class="row"><button class="s" id="m1">Mock: Element 1</button><button class="s" id="m3">Mock: Element 3</button></div>`;
  const fill = () => { $("#tTop").innerHTML = topicsOf(+$("#tEl").value).map(t => `<option>${esc(t)}</option>`).join(""); };
  $("#tEl").onchange = fill; fill();
  $("#sGo").onclick = () => smart(+$("#sEl").value, +$("#sN").value);
  $("#dGo").onclick = () => diag();
  $("#pGo").onclick = () => startSession({ title: "Real FCC Element 3 pool", qs: Q.filter(q => q.p && q.e === 3).sort((x, y) => prio(y) - prio(x)).slice(0, 40), feedback: true, requeue: true, e: 3 });
  $("#p1Go").onclick = () => startSession({ title: "Real FCC Element 1 pool", qs: Q.filter(q => q.p && q.e === 1).sort((x, y) => prio(y) - prio(x)).slice(0, 40), feedback: true, requeue: true, e: 1 });
  $("#hGo").onclick = () => startSession({ title: "Hard Element 3 set", qs: Q.filter(q => q.h).sort((x, y) => prio(y) - prio(x)), feedback: true, requeue: true, e: 3 });
  $("#rm").onclick = () => review("missed"); $("#rb").onclick = () => review("blind");
  $("#tGo").onclick = () => drillTopic($("#tTop").value);
  $("#m1").onclick = () => mock(1); $("#m3").onclick = () => mock(3);
}
function prio(q) {
  const r = rec(q), now = Date.now();
  if (!r || !r.seen) return 70 + (q.p ? 3 : 0) + Math.random() * 5;
  if (r.box === 0) return 100 + (r.blind ? 15 : 0) + Math.random() * 5;
  if (blind(q)) return 90 + Math.random() * 5;
  if (now >= (r.due || 0)) return 60 - r.box * 5 + Math.random() * 5;
  return 10 - r.box + Math.random() * 5;
}
function smart(e = 0, n = 15) {
  const l = Q.filter(q => !e || q.e === e).sort((a, b) => prio(b) - prio(a)).slice(0, n);
  startSession({ title: "Smart session", qs: shuffle(l), feedback: true, requeue: true, e });
}
function diag() {
  let l = []; topicsOf(0).forEach(t => l.push(...shuffle(Q.filter(q => q.t === t)).slice(0, 3)));
  startSession({ title: "Diagnostic", qs: shuffle(l), feedback: false, requeue: false, e: 0, diag: true });
}
function review(kind) {
  const l = Q.filter(kind === "blind" ? blind : missed);
  startSession({ title: kind === "blind" ? "Blind spots" : "Missed questions", qs: shuffle(l), feedback: true, requeue: true, e: 0 });
}
function drillTopic(t) {
  const l = Q.filter(q => q.t === t).sort((a, b) => prio(b) - prio(a));
  startSession({ title: "Drill: " + t, qs: l, feedback: true, requeue: true, e: 0 });
}
function mock(e) {
  startSession({ title: "Mock exam, Element " + e, qs: Q.some(q => q.p && q.e === e) ? Array.from({ length: e === 1 ? 24 : 100 }, (_, i) => pick(Q.filter(q => q.p && q.e === e && q.k === i + 1))).filter(Boolean) : shuffle(Q.filter(q => q.e === e)).slice(0, e === 1 ? 24 : 100), feedback: false, requeue: false, e, mock: true });
}

// ===== Session engine =====
let ses = null;
function startSession(o) {
  if (!o.qs.length) return;
  ses = Object.assign({}, o, { queue: o.qs.slice(), i: 0, first: {}, score: 0, total: o.qs.length, retries: {}, conf: 1, answered: false, t0: Date.now(), sure: { right: 0, wrong: 0 } });
  show("quiz"); renderQ();
}
function renderQ() {
  const q = ses.queue[ses.i]; ses.answered = false;
  const done = Object.keys(ses.first).length, isRetry = ses.first[q.q] !== undefined;
  const opts = shuffle([q.a, ...q.w]).sort((x, y) => lastish(x) - lastish(y));
  $("#quizBox").innerHTML = `<div class="tag">${esc(ses.title)} · ${done + (isRetry ? 0 : 1)}/${ses.total} · E${q.e} · ${esc(q.t)} ${isRetry ? '<b style="color:var(--bad)">· retry</b>' : ""}</div>
  ${bar(done / ses.total)}
  <h2 style="font-size:1.1rem;margin-top:12px">${esc(q.q)}</h2>
  ${q.f && typeof FIG !== "undefined" ? `<img src="${FIG[q.f]}" alt="Figure for this question" style="width:min(100%,420px);background:#fff;border:1px solid var(--line);border-radius:8px;padding:6px;margin-bottom:8px">` : ""}
  ${ses.feedback ? `<div class="row tag" id="conf">How sure? ${["Guess", "Think so", "Sure"].map((c, i) => `<button class="chip ${i === ses.conf ? "on" : ""}" data-c="${i}">${c}</button>`).join("")}</div>` : ""}
  <div id="opts"></div><div id="fb"></div>
  <div class="row"><button class="s" id="qQuit">${ses.feedback ? "End session" : "Quit"}</button><button class="p" id="qNext" style="display:none">Next →</button></div>`;
  opts.forEach((o, i) => {
    const b = document.createElement("button"); b.className = "opt"; b.innerHTML = `<span class="k">${i + 1}</span>`; b.append(o);
    b.onclick = () => answer(b, o, q); $("#opts").appendChild(b);
  });
  $$("#conf .chip").forEach(c => c.onclick = () => { ses.conf = +c.dataset.c; $$("#conf .chip").forEach(x => x.classList.toggle("on", x === c)); });
  $("#qQuit").onclick = () => finish(true);
  $("#qNext").onclick = next;
}
function answer(btn, o, q) {
  if (ses.answered) return; ses.answered = true;
  const ok = o === q.a, retry = ses.first[q.q] !== undefined, conf = ses.feedback ? ses.conf : 1;
  if (!retry) { ses.first[q.q] = ok ? 1 : 0; if (ok) ses.score++; if (ses.feedback) ses.sure[ok ? "right" : "wrong"] += conf === 2 ? 1 : 0; }
  if (ses.diag || ses.mock) { grade(q, ok, 1, false); btn.classList.add("pick"); setTimeout(next, 200); return; }
  grade(q, ok, conf, retry);
  $$(".opt").forEach(b => { if (b.lastChild.textContent === q.a) b.classList.add("ok"); b.disabled = true; });
  if (!ok) btn.classList.add("bad");
  let note = "";
  if (!ok && conf === 2) note = `<div class="blindnote">Blind spot: you were sure and it was wrong. Say the correct answer out loud once.</div>`;
  else if (ok && conf === 0 && !retry) note = `<div class="tag">Right but you guessed, so it stays in rotation.</div>`;
  if (q.v) note += `<div class="tag">Heads up: verify this one against your Mariners materials, it may be out of date or worded differently.</div>`;
  $("#fb").innerHTML = `<div class="exp"><b>${ok ? "Correct." : "Answer: " + esc(q.a)}</b> ${esc(q.x)}</div>${note}`;
  if (!ok && ses.requeue && (ses.retries[q.q] || 0) < 2) { ses.retries[q.q] = (ses.retries[q.q] || 0) + 1; ses.queue.splice(Math.min(ses.i + 4, ses.queue.length), 0, q); }
  $("#qNext").style.display = ""; $("#qNext").focus();
}
function next() { ses.i++; if (ses.i >= ses.queue.length) finish(false); else renderQ(); }
function finish(early) {
  const s = ses; ses = null;
  const keys = Object.keys(s.first), n = keys.length;
  if (!n) return renderMenu();
  const pct = Math.round(s.score / n * 100), secs = Math.round((Date.now() - s.t0) / 1000);
  if (s.mock || s.diag) { S.hist.push({ k: s.mock ? "mock" : "diag", e: s.e, s: s.score, n, t: Date.now() }); save(); }
  const by = {}; keys.forEach(k => { const q = Q.find(x => x.q === k); const o = by[q.t] || (by[q.t] = { t: q.t, e: q.e, r: 0, n: 0 }); o.n++; o.r += s.first[k]; });
  const rows = Object.values(by).sort((a, b) => a.r / a.n - b.r / b.n);
  const wrongQs = keys.filter(k => !s.first[k]).map(k => Q.find(x => x.q === k));
  const line = s.mock ? (pct >= 75 ? `<b style="color:var(--ok)">Passing score (75% needed).</b>` : `<b style="color:var(--bad)">Below 75%.</b> Drill the weak topics below, then retake.`) : "";
  const e1 = Q.filter(q => q.e === 1).length;
  $("#quizBox").innerHTML = `<h2>${s.score} / ${n} (${pct}%) <span class="tag">${Math.floor(secs / 60)}m ${secs % 60}s${early ? " · ended early" : ""}</span></h2>${line}
  ${s.sure.wrong ? `<p class="blindnote">${s.sure.wrong} blind spot${s.sure.wrong > 1 ? "s" : ""} this session (sure but wrong). They're queued first next time.</p>` : ""}
  <h3>By topic <span class="tag">weakest first</span></h3>
  ${rows.map(r => `<div class="trow"><div class="tn"><b>${esc(r.t)}</b> <span class="tag">${r.r}/${r.n}</span>${bar(r.r / r.n, heat(0.25 + 0.7 * r.r / r.n))}</div>${r.r < r.n ? `<button class="s sm" data-t="${esc(r.t)}">Drill</button>` : ""}</div>`).join("")}
  ${wrongQs.length ? `<h3>Missed (${wrongQs.length})</h3>` + wrongQs.map(q => `<div class="card"><b>${esc(q.q)}</b><br>Answer: ${esc(q.a)}<div class="exp">${esc(q.x)}</div></div>`).join("") : ""}
  <div class="row"><button class="p" id="again">Smart session</button><button class="s" id="menu">Menu</button><button class="s" id="notes">Read notes</button></div>`;
  $$("#quizBox [data-t]").forEach(b => b.onclick = () => drillTopic(b.dataset.t));
  $("#again").onclick = () => smart(s.e || 0); $("#menu").onclick = renderMenu;
  $("#notes").onclick = () => show(wrongQs[0] && wrongQs[0].e === 1 || (!wrongQs[0] && s.e === 1) ? "e1" : "e3");
}

// ===== Flashcards (Leitner, self-graded) =====
let deck = null;
function cardsStart() {
  if (!deck) $("#fcBox").innerHTML = `<div class="row"><select id="fcEl"><option value="0">Both elements</option><option value="1">Element 1</option><option value="3">Element 3</option></select>
  <label class="tag"><input type="checkbox" id="fcNew" checked> skip cards I know</label><button class="p" id="fcGo">Start deck</button></div>
  <p class="tag">Try to say the answer out loud <i>before</i> flipping. Then grade yourself honestly. "Again" cards return in a few cards, "Know it" cards leave the deck.</p>`, $("#fcGo").onclick = fcBuild;
}
function fcBuild() {
  const e = +$("#fcEl").value, skip = $("#fcNew").checked;
  let l = FACTS.filter(f => (!e || f[2] === e) && !(skip && (S.f[f[0]] || { box: 0 }).box >= 2));
  if (!l.length) l = FACTS.filter(f => !e || f[2] === e);
  deck = { q: shuffle(l), n: l.length, back: false, again: 0 }; fcDraw();
}
function fcDraw() {
  if (!deck.q.length) { const a = deck.again; deck = null; $("#fcBox").innerHTML = `<h2>Deck complete</h2><p>${a} "again" presses. Cards you marked known won't show next time unless you untick the box.</p><button class="p" onclick="cardsStart()">New deck</button>`; return cardsStart(); }
  const f = deck.q[0];
  $("#fcBox").innerHTML = `<div class="tag">${deck.q.length} left of ${deck.n}</div>
  <div class="card fc" id="fcCard">${deck.back ? `<div>${esc(f[1])}</div>` : `<div><div class="tag">Element ${f[2]}</div><b>${esc(f[0])}</b></div>`}</div>
  <div class="row">${deck.back ? `<button class="s" id="fcAg">Again (1)</button><button class="p" id="fcOk">Know it (2)</button>` : `<button class="p" id="fcFlip">Flip (space)</button>`}</div>`;
  const flip = () => { deck.back = true; fcDraw(); };
  if (!deck.back) { $("#fcFlip").onclick = $("#fcCard").onclick = flip; }
  else { $("#fcAg").onclick = () => fcGrade(false); $("#fcOk").onclick = () => fcGrade(true); }
}
function fcGrade(ok) {
  const f = deck.q.shift(), r = S.f[f[0]] || (S.f[f[0]] = { box: 0 });
  if (ok) r.box = Math.min(4, r.box + 1); else { r.box = 0; deck.again++; deck.q.splice(Math.min(3, deck.q.length), 0, f); }
  save(); deck.back = false; fcDraw();
}

// ===== Math drills =====
const fr = (v, u) => `${R(v)} ${u}`;
const MATH = {
  ohmV: { n: "Ohm's law: voltage", g() { const i = pick([0.5, 2, 3, 4, 5, 10]), r = pick([10, 22, 47, 100, 220, 470]); return { q: `${r} Ω carries ${i} A. Voltage across it?`, a: i * r, u: "V", s: `E = I × R = ${i} × ${r} = ${R(i * r)} V` }; } },
  ohmI: { n: "Ohm's law: current", g() { const e = pick([6, 12, 24, 120]), r = pick([100, 200, 240, 470, 1000]); return { q: `${e} V across ${r} Ω. Current in mA?`, a: e / r * 1000, u: "mA", s: `I = E/R = ${e}/${r} = ${R(e / r, 4)} A = ${R(e / r * 1000)} mA` }; } },
  pwr: { n: "Power", g() { const e = pick([10, 12, 24, 120]), r = pick([50, 100, 200, 600]); return { q: `${e} V across ${r} Ω. Power dissipated?`, a: e * e / r, u: "W", s: `P = E²/R = ${e * e}/${r} = ${R(e * e / r)} W` }; } },
  par: { n: "Parallel resistors", g() { const [a, b] = pick([[6, 3], [12, 4], [20, 5], [30, 15], [100, 100], [60, 20], [8, 8], [10, 40], [18, 9]]); return { q: `${a} Ω in parallel with ${b} Ω. Total?`, a: a * b / (a + b), u: "Ω", s: `(R1×R2)/(R1+R2) = ${a * b}/${a + b} = ${R(a * b / (a + b))} Ω` }; } },
  div: { n: "Voltage divider", g() { const v = pick([10, 12, 24]), a = pick([1, 2, 4, 10]), b = pick([1, 2, 3, 5]); return { q: `${v} V across R1 = ${a} kΩ in series with R2 = ${b} kΩ. Voltage across R2?`, a: v * b / (a + b), u: "V", s: `V = ${v} × ${b}/(${a}+${b}) = ${R(v * b / (a + b))} V` }; } },
  xl: { n: "Inductive reactance", g() { const f = pick([100, 1000, 10000]), l = pick([10, 100, 1000]); const x = 2 * Math.PI * f * 1e3 * l * 1e-6; return { q: `Inductor ${l} µH at ${f} kHz. XL?`, a: x, u: "Ω", s: `XL = 2πfL = 2π × ${f}e3 × ${l}e-6 = ${R(x)} Ω` }; } },
  xc: { n: "Capacitive reactance", g() { const f = pick([1, 7, 14, 30]), c = pick([100, 470, 1000]); const x = 1 / (2 * Math.PI * f * 1e6 * c * 1e-12); return { q: `Capacitor ${c} pF at ${f} MHz. XC?`, a: x, u: "Ω", s: `XC = 1/(2πfC) = 1/(2π × ${f}e6 × ${c}e-12) = ${R(x)} Ω` }; } },
  res: { n: "Resonant frequency", g() { const l = pick([1, 10, 25, 100]), c = pick([10, 100, 250, 1000]); const f = 1 / (2 * Math.PI * Math.sqrt(l * 1e-6 * c * 1e-12)) / 1e6; return { q: `L = ${l} µH and C = ${c} pF. Resonant frequency?`, a: f, u: "MHz", s: `f = 1/(2π√LC) = 1/(2π√(${l}e-6 × ${c}e-12)) = ${R(f)} MHz` }; } },
  dbp: { n: "Decibels (power)", g() { const r = pick([2, 4, 10, 100, 0.5, 0.1, 1000, 8]); const d = 10 * Math.log10(r); return { q: `Power changes by a factor of ${r}. How many dB?`, a: d, u: "dB", s: `dB = 10·log(${r}) = ${R(d)} dB` }; } },
  dbv: { n: "Decibels (voltage)", g() { const r = pick([2, 10, 100, 0.5, 4]); const d = 20 * Math.log10(r); return { q: `Voltage changes by a factor of ${r} (same impedance). How many dB?`, a: d, u: "dB", s: `dB = 20·log(${r}) = ${R(d)} dB` }; } },
  wl: { n: "Wavelength", g() { const f = pick([3, 7, 14, 30, 50, 150, 300, 156.8]); return { q: `Wavelength of ${f} MHz in meters?`, a: 300 / f, u: "m", s: `λ = 300/f = 300/${f} = ${R(300 / f)} m` }; } },
  xf: { n: "Transformer", g() { const vp = pick([120, 240]), [n1, n2] = pick([[10, 1], [5, 1], [1, 2], [20, 1], [4, 1]]); return { q: `Primary ${vp} V, turns ratio ${n1}:${n2} (primary:secondary). Secondary voltage?`, a: vp * n2 / n1, u: "V", s: `Vs = Vp × Ns/Np = ${vp} × ${n2}/${n1} = ${R(vp * n2 / n1)} V` }; } },
  tau: { n: "RC time constant", g() { const r = pick([1, 10, 47, 100]), c = pick([1, 10, 47, 100]); return { q: `R = ${r} kΩ, C = ${c} µF. Time constant in ms?`, a: r * c, u: "ms", s: `τ = RC = ${r}e3 × ${c}e-6 = ${r * c / 1000} s = ${r * c} ms` }; } },
  erp: { n: "ERP", g() { const p = pick([10, 50, 100]), l = pick([1, 3, 6]), g = pick([6, 9, 12]); const e = p * Math.pow(10, (g - l) / 10); return { q: `${p} W transmitter, ${l} dB line loss, ${g} dB antenna gain. ERP in watts?`, a: e, u: "W", s: `Net gain = ${g} − ${l} = ${g - l} dB → ×${R(Math.pow(10, (g - l) / 10))} → ${R(e)} W` }; } },
  swr: { n: "SWR", g() { const z = pick([25, 75, 100, 150, 200, 12.5]); const s = Math.max(z, 50) / Math.min(z, 50); return { q: `${z} Ω resistive load on 50 Ω line. SWR (first number of x:1)?`, a: s, u: ":1", s: `SWR = larger/smaller = ${Math.max(z, 50)}/${Math.min(z, 50)} = ${R(s)}:1` }; } },
  vpp: { n: "RMS to peak-to-peak", g() { const v = pick([12, 24, 120, 240]); const p = v * 2 * Math.SQRT2; return { q: `${v} V RMS sine wave. Peak-to-peak voltage?`, a: p, u: "V", s: `Vpp = 2 × 1.414 × ${v} = ${R(p)} V` }; } },
  bat: { n: "Battery life", g() { const ah = pick([50, 100, 200]), a = pick([2, 5, 10]); return { q: `${ah} Ah battery, ${a} A load. Hours (ideal)?`, a: ah / a, u: "h", s: `Hours = Ah/A = ${ah}/${a} = ${R(ah / a)} h` }; } }
};
let dr = { type: "mix", cur: null, done: false };
function renderDrill() {
  const st = S.m;
  $("#drillBox").innerHTML = `<div class="row"><select id="dType"><option value="mix">Mixed (weak types more often)</option>${Object.entries(MATH).map(([k, v]) => `<option value="${k}" ${dr.type === k ? "selected" : ""}>${v.n}</option>`).join("")}</select></div>
  <div id="dProb"></div>
  <details><summary class="tag">Your accuracy by type</summary>${Object.entries(MATH).map(([k, v]) => { const s = st[k] || { n: 0, ok: 0 }; return `<div class="trow"><div class="tn">${v.n} <span class="tag">${s.ok}/${s.n}</span>${bar(s.n ? s.ok / s.n : 0, heat(0.25 + 0.7 * (s.n ? s.ok / s.n : 0)))}</div></div>`; }).join("")}</details>`;
  $("#dType").onchange = e => { dr.type = e.target.value; nextProb(); };
  nextProb();
}
function nextProb() {
  let k = dr.type;
  if (k === "mix") { const ks = Object.keys(MATH), w = ks.map(x => { const s = S.m[x]; return s && s.n >= 2 ? 1.5 - s.ok / s.n + 0.2 : 1.2; }); let r = Math.random() * w.reduce((a, b) => a + b); k = ks.find((x, i) => (r -= w[i]) <= 0) || ks[0]; }
  dr.k = k; dr.cur = MATH[k].g(); dr.done = false;
  $("#dProb").innerHTML = `<div class="card"><div class="tag">${MATH[k].n}</div><h2 style="font-size:1.1rem">${esc(dr.cur.q)}</h2>
  <div class="row"><input id="dIn" type="number" step="any" inputmode="decimal" placeholder="Answer in ${esc(dr.cur.u)}" style="width:170px"><button class="p" id="dChk">Check</button></div><div id="dFb"></div></div>`;
  $("#dChk").onclick = chk; $("#dIn").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); dr.done ? nextProb() : chk(); } };
  $("#dIn").focus();
}
function chk() {
  if (dr.done) return nextProb();
  const v = parseFloat($("#dIn").value); if (isNaN(v)) return;
  const a = dr.cur.a, ok = Math.abs(v - a) <= Math.max(Math.abs(a) * 0.03, 0.02);
  const s = S.m[dr.k] || (S.m[dr.k] = { n: 0, ok: 0 }); s.n++; if (ok) s.ok++; save();
  dr.done = true;
  $("#dFb").innerHTML = `<div class="exp"><b>${ok ? "Correct." : "Answer: " + R(a) + " " + esc(dr.cur.u)}</b><br>${esc(dr.cur.s)}</div>`;
  $("#dChk").textContent = "Next problem (Enter)";
}

// ===== Calculators =====
const n = id => { const v = $("#" + id).value; return v === "" ? null : +v; };
const fmt = (x, u = "") => (Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-2 && x !== 0) ? x.toExponential(3) : +x.toFixed(4)) + " " + u;
function ohm() {
  let e = n("o_e"), i = n("o_i"), r = n("o_r");
  if (e != null && i != null) r = e / i; else if (e != null && r != null) i = e / r; else if (i != null && r != null) e = i * r;
  else return $("#o_out").textContent = "Enter any two values";
  $("#o_out").textContent = `E=${fmt(e, "V")}  I=${fmt(i, "A")}  R=${fmt(r, "Ω")}  P=${fmt(e * i, "W")}`;
}
function xr() {
  const f = n("x_f"), l = n("x_l"), c = n("x_c"); const o = [];
  if (f && l) o.push("XL = " + fmt(2 * Math.PI * f * l, "Ω"));
  if (f && c) o.push("XC = " + fmt(1 / (2 * Math.PI * f * c), "Ω"));
  $("#x_out").textContent = o.join("   ") || "Enter f and L and/or C";
}
function res() {
  const l = n("r_l"), c = n("r_c"); if (!l || !c) return $("#r_out").textContent = "Enter L and C";
  const f = 1 / (2 * Math.PI * Math.sqrt(l * 1e-6 * c * 1e-12));
  $("#r_out").textContent = f >= 1e6 ? fmt(f / 1e6, "MHz") : fmt(f / 1e3, "kHz");
}
function db() {
  const p = n("d_p"), v = n("d_v"), o = [];
  if (p) o.push("Power: " + fmt(10 * Math.log10(p), "dB")); if (v) o.push("Voltage: " + fmt(20 * Math.log10(v), "dB"));
  $("#d_out").textContent = o.join("   ") || "Enter a ratio";
}
function wl() { const f = n("w_f"); $("#w_out").textContent = f ? `${fmt(300 / f, "m")}  (half-wave ${fmt(150 / f, "m")})` : "Enter MHz"; }
function par() {
  const v = $("#p_v").value.split(",").map(Number).filter(x => x > 0);
  $("#p_out").textContent = v.length ? fmt(1 / v.reduce((a, b) => a + 1 / b, 0), "Ω") : "Enter values";
}

// ===== Keyboard =====
document.addEventListener("keydown", e => {
  if (e.target.matches("input,select,textarea") || e.metaKey || e.ctrlKey) return;
  if (cur === "quiz" && ses) {
    if (/^[1-4]$/.test(e.key) && !ses.answered) { const b = $$(".opt")[+e.key - 1]; if (b) b.click(); }
    else if ((e.key === "Enter" || e.key === " ") && ses.answered) { e.preventDefault(); next(); }
  } else if (cur === "cards" && deck) {
    if (e.key === " " && !deck.back) { e.preventDefault(); deck.back = true; fcDraw(); }
    else if (deck.back && e.key === "1") fcGrade(false); else if (deck.back && e.key === "2") fcGrade(true);
  }
});

$("#reset").onclick = () => { if (confirm("Erase all progress on this device?")) { S = { q: {}, f: {}, m: {}, hist: [] }; save(); renderHome(); } };
show("home");

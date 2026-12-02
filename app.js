import { startHero } from "./hero3d.js";

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast("Browser storage is full or blocked."); } } };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
const today = () => new Date().toISOString().slice(0, 10);
const LIMIT = 80;
let tt;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2600); }
function dl(name, text, type = "text/plain") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const pj = (t) => { t = t.replace(/```(?:json)?/g, "").trim(); const a = t.search(/[\[{]/), b = Math.max(t.lastIndexOf("]"), t.lastIndexOf("}")); return JSON.parse(t.slice(a, b + 1)); };

function md(src) { // small, safe Markdown renderer (input is escaped first)
  const L = esc(src || "").split("\n"); let o = "", list = "", tb = [];
  const inl = (t) => t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>").replace(/`([^`]+)`/g, "<code>$1</code>");
  const endL = () => { if (list) { o += `</${list}>`; list = ""; } };
  const endT = () => { if (!tb.length) return; const rows = tb.filter((r) => !/^\|?[\s:|-]+\|?$/.test(r)).map((r) => r.replace(/^\||\|$/g, "").split("|").map((c) => inl(c.trim()))); o += "<table>" + rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join("")}</tr>`).join("") + "</table>"; tb = []; };
  for (const raw of L) {
    const l = raw.trimEnd(); let m;
    if (/^\s*\|/.test(l)) { endL(); tb.push(l.trim()); continue; }
    endT();
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { endL(); const n = Math.min(m[1].length + 1, 4); o += `<h${n}>${inl(m[2])}</h${n}>`; }
    else if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (list !== "ul") { endL(); o += "<ul>"; list = "ul"; } o += `<li>${inl(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== "ol") { endL(); o += "<ol>"; list = "ol"; } o += `<li>${inl(m[1])}</li>`; }
    else if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { endL(); o += "<hr>"; }
    else if (!l.trim()) endL();
    else { endL(); o += `<p>${inl(l)}</p>`; }
  }
  endL(); endT(); return o;
}

/* ---------- AI client (calls the Netlify function; the key never reaches the browser) ---------- */
function updateMeter() {
  const u = LS.get("nh_usage", { d: "", n: 0 }), n = u.d === today() ? u.n : 0;
  $("#meter-t").textContent = `AI requests today: ${n} / ${LIMIT}`; $("#meter-b").style.width = Math.min(100, (n / LIMIT) * 100) + "%";
}
async function ai(feature, input, messages = []) {
  let u = LS.get("nh_usage", { d: "", n: 0 }); if (u.d !== today()) u = { d: today(), n: 0 };
  if (u.n >= LIMIT) throw new Error(`You've used today's ${LIMIT} AI requests on this browser. It resets tomorrow.`);
  let r; try { r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ feature, input, messages }) }); }
  catch { throw new Error("Can't reach the AI service. Check your internet, or deploy on Netlify so /api/ai exists."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status}). Is the site deployed with its function?`);
  u.n++; LS.set("nh_usage", u); updateMeter(); return j.text;
}

/* ---------- pages registry ---------- */
const PAGES = [
  ["dashboard", "Dashboard", "D", "#5146e5", ""],
  ["jobs", "Job Insight Chat", "J", "#7a6cff", "Save a job description and ask anything about it: skills, salary, how to stand out."],
  ["resume-builder", "Resume Builder", "R", "#10a37f", "Fill in your details, watch the ATS-friendly resume update, then save it as a PDF."],
  ["resume-studio", "Resume Studio", "S", "#e08a00", "Let AI write or tailor a resume and a cover letter for a specific role."],
  ["job-analyzer", "Job Analyzer", "A", "#e5484d", "See the must-haves behind a posting and how well your resume matches."],
  ["interview", "Interview Studio", "I", "#5146e5", "Mock interviews that adapt to your answers, with feedback after each one."],
  ["voice", "Voice Assistant", "V", "#0e8fb3", "Say your answers out loud and hear the interviewer reply."],
  ["career-coach", "Career Coach", "C", "#10a37f", "A 30/60/90-day plan from where you are to the role you want."],
  ["tracker", "Job Tracker", "T", "#e08a00", "A board for every application, from saved to offer. Drag cards between columns."],
  ["arena", "Coding Arena", "{}", "#14163a", "Practise JavaScript with public and hidden tests that run in your browser."],
  ["skills", "Skill Assessment", "Q", "#7a6cff", "Timed multiple-choice tests on any topic, scored with explanations."],
  ["recruiter", "Recruiter", "M", "#e5484d", "Rank candidates against a job with reasons you can explain to a team."],
  ["settings", "Settings", "⚙", "#5e6384", ""],
];
const FEATURES = PAGES.filter((p) => p[4]);
let cleanup = null;

function tiles(c) {
  c.innerHTML = FEATURES.map(([id, l, g, col, d]) => `<a class="tile" href="#/${id}"><div class="ic" style="background:${col}">${g}</div><h3>${l}</h3><p>${d}</p></a>`).join("");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  c.onpointermove = (e) => { const t = e.target.closest(".tile"); if (!t) return; const b = t.getBoundingClientRect(); const x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; t.style.transform = `rotateX(${-y * 12}deg) rotateY(${x * 14}deg) translateY(-4px)`; };
  c.onpointerout = (e) => { const t = e.target.closest(".tile"); if (t && !t.contains(e.relatedTarget)) t.style.transform = ""; };
}

/* ---------- router ---------- */
function route() {
  const p = location.hash.replace(/^#\/?/, "").split("?")[0];
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  $("#side").classList.remove("open");
  if (!Object.hasOwn(P, p)) { // landing (also handles #features / #how anchors)
    $("#app").hidden = true; $("#landing").hidden = false;
    if (!$("#tiles").children.length) tiles($("#tiles"));
    startHero(); if (p === "features" || p === "how") $("#" + p)?.scrollIntoView(); else scrollTo(0, 0);
    return;
  }
  $("#landing").hidden = true; $("#app").hidden = false;
  $("#nav").innerHTML = PAGES.map(([id, l, g, c]) => `<a href="#/${id}" class="${id === p ? "on" : ""}"><span class="chip" style="background:${c}">${g}</span>${l}</a>`).join("");
  updateMeter(); scrollTo(0, 0);
  const v = document.createElement("main"); v.id = "view"; $("#view").replaceWith(v); // fresh node = no stale listeners
  cleanup = P[p](v) || null;
}
$("#menu").onclick = () => $("#side").classList.toggle("open");
addEventListener("hashchange", route);

/* ---------- dashboard ---------- */
const P = {};
P.dashboard = (el) => {
  const name = LS.get("nh_name", ""), jds = LS.get("nh_jds", []), jobs = LS.get("nh_jobs", []), R = LS.get("nh_resume", null);
  const h = new Date().getHours(), g = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const done = R ? [R.fullName, R.email, R.phone, R.summary, R.education?.[0]?.school, R.experience?.[0]?.company, R.projects?.[0]?.name, Object.values(R.skills || {}).join("")].filter(Boolean).length : 0;
  const u = LS.get("nh_usage", { d: "", n: 0 });
  el.innerHTML = `<h1>${g}${name ? ", " + esc(name) : ""}.</h1><p class="sub">Here's where your search stands. Pick up where you left off, or start something new.</p>
  <div class="stats"><div class="card stat"><b>${jds.length}</b><span>saved jobs</span></div><div class="card stat"><b>${jobs.length}</b><span>applications tracked</span></div><div class="card stat"><b>${Math.round((done / 8) * 100)}%</b><span>resume filled in</span></div><div class="card stat"><b>${u.d === today() ? u.n : 0}</b><span>AI requests today</span></div></div>
  <div class="tiles" id="t"></div>`;
  tiles($("#t", el));
};

/* ---------- job insight chat ---------- */
const CHIPS = ["Summarize the job description", "What skills are needed?", "How can I stand out?", "Draft a cover letter", "Draft a resume for this role", "What should I ask in the interview?", "How do I tailor my resume?", "What are the challenges here?"];
P.jobs = (el) => {
  let jds = LS.get("nh_jds", []), cur = LS.get("nh_curjd", jds[0]?.id), busy = false;
  el.innerHTML = `<h1>Job Insight Chat</h1><p class="sub">Paste a job description once, then ask anything about it. Your saved jobs also show up in the resume tools.</p>
  <div class="gside"><div><div class="card"><label class="f" for="jt">Job description</label><textarea id="jt" class="inp" rows="7" placeholder="Paste the job title and the full description"></textarea><div class="row" style="margin-top:.6rem"><button class="btn" id="add">Save and analyse</button></div><div id="err"></div></div><div class="jl" id="jl"></div></div><div class="card" id="cc"></div></div>`;
  const save = () => LS.set("nh_jds", jds), job = () => jds.find((j) => j.id === cur);
  const list = () => { $("#jl", el).innerHTML = jds.map((j) => `<button data-id="${j.id}" class="${j.id === cur ? "on" : ""}">${esc(j.title)}<small>${esc(j.company || "Saved job")}</small></button>`).join(""); };
  const chat = () => {
    const j = job(); const c = $("#cc", el);
    if (!j) { c.innerHTML = `<h3>No job selected</h3><p class="sub" style="margin-bottom:0">Paste a job description on the left to start a conversation about it.</p>`; return; }
    c.innerHTML = `<div class="row" style="justify-content:space-between"><h3>${esc(j.title)}</h3><button class="btn2" id="del">Delete</button></div>${j.summary ? `<details style="margin:.6rem 0"><summary><b>Role summary</b></summary><div class="md">${md(j.summary)}</div></details>` : ""}
    <div class="chips">${CHIPS.map((x) => `<button>${x}</button>`).join("")}</div><div class="chat" id="ch">${j.msgs.map((m) => `<div class="msg ${m.role === "user" ? "u" : ""} md">${md(m.content)}</div>`).join("") || `<p class="sub">Ask a question or tap a suggestion above.</p>`}${busy ? `<div class="msg">Thinking…</div>` : ""}</div>
    <div class="row" style="margin-top:.7rem"><input class="inp" id="q" placeholder="Ask about this job" aria-label="Your question"><button class="btn" id="send" ${busy ? "disabled" : ""}>Send</button></div>`;
    const ch = $("#ch", el); ch.scrollTop = ch.scrollHeight;
  };
  const send = async (text) => {
    const j = job(); if (!j || !text.trim() || busy) return;
    j.msgs.push({ role: "user", content: text }); save(); busy = true; chat();
    try { j.msgs.push({ role: "assistant", content: await ai("jd_chat", j.text, j.msgs.slice(-12)) }); } catch (e) { j.msgs.pop(); toast(e.message); }
    busy = false; save(); chat();
  };
  el.addEventListener("click", async (e) => {
    const t = e.target;
    if (t.closest("#jl button")) { cur = t.closest("button").dataset.id; LS.set("nh_curjd", cur); list(); chat(); }
    else if (t.id === "del") { if (confirm("Delete this job and its chat?")) { jds = jds.filter((j) => j.id !== cur); cur = jds[0]?.id; save(); list(); chat(); } }
    else if (t.closest(".chips button")) send(t.textContent);
    else if (t.id === "send") { const q = $("#q", el); send(q.value); q.value = ""; }
    else if (t.id === "add") {
      const text = $("#jt", el).value.trim(); if (text.length < 30) { $("#err", el).innerHTML = `<p class="err">Paste the full job description (at least a few lines).</p>`; return; }
      $("#err", el).innerHTML = ""; t.disabled = true; t.textContent = "Reading the job…";
      let rec = { id: uid(), title: text.split("\n")[0].slice(0, 60), company: "", text, summary: "", msgs: [] };
      try { const r = pj(await ai("jd_process", text)); rec.title = r.title || rec.title; rec.company = r.company || ""; rec.summary = r.summary || ""; } catch (er) { $("#err", el).innerHTML = `<p class="err">Saved, but the AI summary failed: ${esc(er.message)}</p>`; }
      jds.unshift(rec); cur = rec.id; LS.set("nh_curjd", cur); save(); $("#jt", el).value = ""; t.disabled = false; t.textContent = "Save and analyse"; list(); chat();
    }
  });
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "q") { send(e.target.value); e.target.value = ""; } });
  list(); chat();
};

/* ---------- resume builder ---------- */
const BL = {
  education: () => ({ id: uid(), school: "", degree: "", field: "", startDate: "", endDate: "", gpa: "", location: "" }),
  experience: () => ({ id: uid(), company: "", role: "", startDate: "", endDate: "", location: "", bullets: ["", ""] }),
  projects: () => ({ id: uid(), name: "", techStack: "", liveUrl: "", githubUrl: "", bullets: ["", ""] }),
};
const blankR = () => ({ fullName: "", email: "", phone: "", linkedin: "", github: "", location: "", summary: "", education: [BL.education()], experience: [BL.experience()], projects: [BL.projects()], skills: { languages: "", frameworks: "", tools: "", databases: "" } });
const getR = () => LS.get("nh_resume", null) || blankR();
const setP = (o, p, v) => { const k = p.split("."); let t = o; k.slice(0, -1).forEach((x) => (t = t[x])); t[k.at(-1)] = v; };
function resumeText(R) {
  const d = (a, b) => [a, b].filter(Boolean).join(" - "), L = [R.fullName, [R.email, R.phone, R.location, R.linkedin, R.github].filter(Boolean).join(" | "), "", R.summary && "SUMMARY\n" + R.summary];
  L.push("\nEDUCATION", ...R.education.filter((e) => e.school).map((e) => `${e.school}, ${[e.degree, e.field].filter(Boolean).join(" in ")} (${d(e.startDate, e.endDate)}) ${e.gpa}`));
  L.push("\nEXPERIENCE", ...R.experience.filter((e) => e.company).map((e) => `${e.role}, ${e.company} (${d(e.startDate, e.endDate)})\n${e.bullets.filter(Boolean).map((b) => "- " + b).join("\n")}`));
  L.push("\nPROJECTS", ...R.projects.filter((e) => e.name).map((e) => `${e.name} (${e.techStack})\n${e.bullets.filter(Boolean).map((b) => "- " + b).join("\n")}`));
  L.push("\nSKILLS", ...Object.entries(R.skills).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`));
  return L.filter((x) => x !== false && x !== undefined).join("\n").trim();
}
P["resume-builder"] = (el) => {
  let R = getR(), undo = null; const jds = LS.get("nh_jds", []);
  const I = (p, l, v, ph = "") => `<div><label class="f">${l}</label><input class="inp" data-p="${p}" value="${esc(v)}" placeholder="${esc(ph)}"></div>`;
  const T = (p, l, v, rows = 3, arr) => `<div><label class="f">${l}${arr ? " (one per line)" : ""}</label><textarea class="inp" rows="${rows}" data-p="${p}" ${arr ? "data-arr" : ""}>${esc(arr ? v.join("\n") : v)}</textarea></div>`;
  el.innerHTML = `<h1>Resume Builder</h1><p class="sub">A clean single-column layout that applicant tracking systems read well. Everything saves automatically in this browser.</p>
  <div class="card noprint" style="margin-bottom:1.2rem"><div class="row"><select id="jsel" class="inp" aria-label="Tailor to a saved job"><option value="">Polish without a target job</option>${jds.map((j) => `<option value="${j.id}">Tailor to: ${esc(j.title)}</option>`).join("")}</select><button class="btn" id="pol">Polish with AI</button><button class="btn2" id="undo" hidden>Undo</button><button class="btn2" id="pr">Print or save PDF</button><button class="btn2" id="clr">Clear</button></div><div id="err"></div></div>
  <div class="grid2"><div class="card noprint" id="fm"></div><div><div class="paper printable" id="pv"></div></div></div>`;
  const form = () => {
    $("#fm", el).innerHTML = `<div class="grid2">${I("fullName", "Full name", R.fullName)}${I("email", "Email", R.email)}${I("phone", "Phone", R.phone)}${I("location", "Location", R.location, "City, Country")}${I("linkedin", "LinkedIn", R.linkedin)}${I("github", "GitHub", R.github)}</div>${T("summary", "Summary", R.summary, 3)}
    <h3 style="margin-top:1.2rem">Education</h3>${R.education.map((e, i) => `<div class="ent"><div class="grid2">${I(`education.${i}.school`, "School", e.school)}${I(`education.${i}.degree`, "Degree", e.degree)}${I(`education.${i}.field`, "Field", e.field)}${I(`education.${i}.gpa`, "GPA or %", e.gpa)}${I(`education.${i}.startDate`, "Start", e.startDate)}${I(`education.${i}.endDate`, "End", e.endDate)}</div>${I(`education.${i}.location`, "Location", e.location)}<button class="btn2" style="margin-top:.6rem" data-del="education.${i}">Remove</button></div>`).join("")}<button class="btn2" data-add="education">Add education</button>
    <h3 style="margin-top:1.2rem">Experience</h3>${R.experience.map((e, i) => `<div class="ent"><div class="grid2">${I(`experience.${i}.role`, "Role", e.role)}${I(`experience.${i}.company`, "Company", e.company)}${I(`experience.${i}.startDate`, "Start", e.startDate)}${I(`experience.${i}.endDate`, "End", e.endDate)}</div>${I(`experience.${i}.location`, "Location", e.location)}${T(`experience.${i}.bullets`, "Achievements", e.bullets, 4, 1)}<button class="btn2" style="margin-top:.6rem" data-del="experience.${i}">Remove</button></div>`).join("")}<button class="btn2" data-add="experience">Add experience</button>
    <h3 style="margin-top:1.2rem">Projects</h3>${R.projects.map((e, i) => `<div class="ent"><div class="grid2">${I(`projects.${i}.name`, "Project", e.name)}${I(`projects.${i}.techStack`, "Tech stack", e.techStack)}${I(`projects.${i}.liveUrl`, "Live link", e.liveUrl)}${I(`projects.${i}.githubUrl`, "Code link", e.githubUrl)}</div>${T(`projects.${i}.bullets`, "What you built", e.bullets, 3, 1)}<button class="btn2" style="margin-top:.6rem" data-del="projects.${i}">Remove</button></div>`).join("")}<button class="btn2" data-add="projects">Add project</button>
    <h3 style="margin-top:1.2rem">Skills</h3><div class="grid2">${I("skills.languages", "Languages", R.skills.languages)}${I("skills.frameworks", "Frameworks", R.skills.frameworks)}${I("skills.tools", "Tools", R.skills.tools)}${I("skills.databases", "Databases", R.skills.databases)}</div>`;
  };
  const prev = () => {
    const d = (a, b) => [a, b].filter(Boolean).join(" – "), S = (t, h) => (h ? `<h4>${t}</h4>${h}` : ""), ul = (b) => `<ul>${b.filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    $("#pv", el).innerHTML = `<h2>${esc(R.fullName || "Your Name")}</h2><div class="ct">${[R.location, R.email, R.phone, R.linkedin, R.github].filter(Boolean).map(esc).join(" | ")}</div>${S("Summary", R.summary && `<div>${esc(R.summary)}</div>`)}
    ${S("Education", R.education.filter((e) => e.school).map((e) => `<div class="l"><b>${esc(e.school)}</b><span>${esc(d(e.startDate, e.endDate))}</span></div><div class="l"><span>${esc([e.degree, e.field].filter(Boolean).join(", "))}</span><span>${esc([e.location, e.gpa].filter(Boolean).join(" · "))}</span></div>`).join(""))}
    ${S("Experience", R.experience.filter((e) => e.company || e.role).map((e) => `<div class="l"><b>${esc(e.role)}</b><span>${esc(d(e.startDate, e.endDate))}</span></div><div class="l"><i>${esc(e.company)}</i><span>${esc(e.location)}</span></div>${ul(e.bullets)}`).join(""))}
    ${S("Projects", R.projects.filter((e) => e.name).map((e) => `<div class="l"><b>${esc(e.name)}${e.techStack ? ` <span style="font-weight:400">| ${esc(e.techStack)}</span>` : ""}</b><span>${esc([e.liveUrl, e.githubUrl].filter(Boolean).join(" · "))}</span></div>${ul(e.bullets)}`).join(""))}
    ${S("Skills", Object.entries(R.skills).filter(([, v]) => v).map(([k, v]) => `<div><b>${k[0].toUpperCase() + k.slice(1)}:</b> ${esc(v)}</div>`).join(""))}`;
  };
  const save = () => LS.set("nh_resume", R);
  el.addEventListener("input", (e) => { const p = e.target.dataset.p; if (!p) return; setP(R, p, e.target.hasAttribute("data-arr") ? e.target.value.split("\n") : e.target.value); save(); prev(); });
  el.addEventListener("click", async (e) => {
    const t = e.target, a = t.dataset.add, d = t.dataset.del;
    if (a) { R[a].push(BL[a]()); save(); form(); prev(); }
    else if (d) { const [k, i] = d.split("."); if (R[k].length > 1) R[k].splice(+i, 1); else R[k][0] = BL[k](); save(); form(); prev(); }
    else if (t.id === "pr") print();
    else if (t.id === "clr") { if (confirm("Clear the whole resume?")) { R = blankR(); save(); form(); prev(); } }
    else if (t.id === "undo") { R = undo; undo = null; t.hidden = true; save(); form(); prev(); }
    else if (t.id === "pol") {
      const j = jds.find((x) => x.id === $("#jsel", el).value); $("#err", el).innerHTML = ""; t.disabled = true; t.textContent = "Polishing…";
      try {
        const n = pj(await ai("resume_improve", JSON.stringify({ resume: R, jd: j ? j.text.slice(0, 6000) : "" })));
        undo = JSON.parse(JSON.stringify(R));
        if (typeof n.summary === "string") R.summary = n.summary;
        for (const k of ["experience", "projects"]) (n[k] || []).forEach((x, i) => { if (R[k][i] && Array.isArray(x.bullets)) R[k][i].bullets = x.bullets.map(String); });
        save(); form(); prev(); $("#undo", el).hidden = false; toast("Resume polished. Undo is available.");
      } catch (er) { $("#err", el).innerHTML = `<p class="err">${esc(er.message)}</p>`; }
      t.disabled = false; t.textContent = "Polish with AI";
    }
  });
  form(); prev();
};

/* ---------- AI tools (Resume Studio, Job Analyzer, Career Coach, Recruiter) ---------- */
const JDF = { n: "jd", l: "Job description", rows: 8, ph: "Paste the job description", jd: 1 };
const RESF = { n: "resume", l: "Your resume", rows: 10, ph: "Paste your resume text, or use the button above", res: 1 };
const SPECS = {
  "resume-studio": { title: "Resume Studio", desc: "Write a resume from scratch, tailor the one you have, or draft a cover letter.", tabs: [
    { k: "Write a resume", f: "resume_generate", fields: [{ n: "about", l: "About you", rows: 9, ph: "Education, experience, projects, skills, achievements. Rough notes are fine." }, { ...JDF, l: "Target job", opt: 1 }] },
    { k: "Tailor my resume", f: "resume_optimize", fields: [RESF, JDF] },
    { k: "Cover letter", f: "cover_letter", fields: [RESF, JDF, { n: "tone", l: "Tone", ph: "Confident but friendly", opt: 1 }] }] },
  "job-analyzer": { title: "Job Analyzer", desc: "Break a posting into must-haves and keywords. Add your resume to get a match score and gaps.", tabs: [{ k: "", f: "job_analyze", fields: [JDF, { ...RESF, opt: 1 }] }] },
  "career-coach": { title: "Career Coach", desc: "Tell us where you are and where you're heading. You'll get a plan you can start this week.", tabs: [{ k: "", f: "career_roadmap", fields: [{ n: "role", l: "Target role", ph: "Full-stack developer" }, { n: "skills", l: "Skills you have now", rows: 4, ph: "HTML, CSS, JavaScript, a little React…" }, { n: "time", l: "Time you can give", ph: "3 months, 2 hours a day" }, { n: "notes", l: "Anything else", rows: 3, opt: 1 }] }] },
  recruiter: { title: "Recruiter", desc: "Compare candidates against one job. Scores come with reasons, and personal details are ignored.", tabs: [{ k: "", f: "recruiter_match", fields: [JDF, { n: "cands", l: "Candidates", rows: 12, ph: "Paste each candidate's resume. Put a line with --- between candidates." }] }] },
};
function tool(el, id) {
  const S = SPECS[id], vals = S.tabs.map(() => ({})); let ti = 0, busy = false, out = "", err = "";
  const draw = () => {
    const T = S.tabs[ti], v = vals[ti], jds = LS.get("nh_jds", []);
    el.innerHTML = `<h1>${S.title}</h1><p class="sub">${S.desc}</p>${S.tabs.length > 1 ? `<div class="tabs noprint">${S.tabs.map((t, i) => `<button class="btn2 ${i === ti ? "on" : ""}" data-t="${i}">${t.k}</button>`).join("")}</div>` : ""}
    <div class="card noprint"><div class="row">${T.fields.some((f) => f.jd) && jds.length ? `<select id="pj" class="inp" style="max-width:320px" aria-label="Insert a saved job"><option value="">Insert a saved job…</option>${jds.map((j) => `<option value="${j.id}">${esc(j.title)}</option>`).join("")}</select>` : ""}${T.fields.some((f) => f.res) ? `<button class="btn2" id="pr0">Insert my builder resume</button>` : ""}</div>
    ${T.fields.map((f) => `<label class="f" for="f_${f.n}">${f.l}${f.opt ? " (optional)" : ""}</label>${f.rows ? `<textarea id="f_${f.n}" class="inp" rows="${f.rows}" placeholder="${esc(f.ph || "")}">${esc(v[f.n] || "")}</textarea>` : `<input id="f_${f.n}" class="inp" placeholder="${esc(f.ph || "")}" value="${esc(v[f.n] || "")}">`}`).join("")}
    <div class="row" style="margin-top:1rem"><button class="btn" id="go" ${busy ? "disabled" : ""}>${busy ? "Working…" : "Generate"}</button></div></div>${err ? `<p class="err">${esc(err)}</p>` : ""}
    ${out ? `<div class="out"><div class="row noprint" style="margin-bottom:.6rem"><button class="btn2" id="cp">Copy</button><button class="btn2" id="dm">Download .md</button><button class="btn2" id="pp">Print or save PDF</button></div><article class="card md printable">${md(out)}</article><p class="sub noprint" style="font-size:.85rem">AI can make mistakes. Check every fact before you use it.</p></div>` : ""}`;
  };
  const setF = (n, val) => { vals[ti][n] = val; const x = $("#f_" + n, el); if (x) x.value = val; };
  el.addEventListener("input", (e) => { if (e.target.id?.startsWith("f_")) vals[ti][e.target.id.slice(2)] = e.target.value; });
  el.addEventListener("change", (e) => { if (e.target.id === "pj" && e.target.value) { setF("jd", LS.get("nh_jds", []).find((j) => j.id === e.target.value)?.text || ""); e.target.value = ""; } });
  el.addEventListener("click", async (e) => {
    const t = e.target;
    if (t.dataset.t) { ti = +t.dataset.t; out = err = ""; draw(); }
    else if (t.id === "pr0") { const R = getR(); setF("resume", R.fullName || R.summary ? resumeText(R) : ""); if (!R.fullName) toast("Your builder resume is empty. Fill it in first, or paste text."); }
    else if (t.id === "cp") { navigator.clipboard?.writeText(out); toast("Copied"); }
    else if (t.id === "dm") dl(id + ".md", out, "text/markdown");
    else if (t.id === "pp") print();
    else if (t.id === "go") {
      const T = S.tabs[ti], miss = T.fields.find((f) => !f.opt && !(vals[ti][f.n] || "").trim()); err = ""; out = "";
      if (miss) { err = `Please fill in: ${miss.l}`; return draw(); }
      busy = true; draw();
      try { out = await ai(T.f, T.fields.map((f) => `## ${f.l}\n${vals[ti][f.n] || ""}`).join("\n\n")); } catch (er) { err = er.message; }
      busy = false; draw();
    }
  });
  draw();
}
for (const id of Object.keys(SPECS)) P[id] = (el) => tool(el, id);

/* ---------- interview studio + voice assistant ---------- */
function chatPage(el, title, voice) {
  const TYPES = ["Technical (React/JS)", "Backend (Node/Express)", "Database (SQL/NoSQL)", "HR", "Behavioural (STAR)", "Project-based"];
  let type = TYPES[0], msgs = [], busy = false, speak = voice, rec = null, listening = false;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  el.innerHTML = `<h1>${title}</h1><p class="sub">${voice ? "Press the mic, answer out loud, and the interviewer replies in your speakers. Works best in Chrome or Edge." : "Pick a style and start. The interviewer asks one question at a time and tells you how you did."} Nothing is recorded or stored.</p>
  <div class="row"><select id="ty" class="inp" style="max-width:260px" aria-label="Interview type">${TYPES.map((t) => `<option>${t}</option>`).join("")}</select><button class="btn" id="st">Start interview</button><button class="btn2" id="end" disabled>End and score me</button><button class="btn2" id="rs">Reset</button><label><input type="checkbox" id="sp" ${speak ? "checked" : ""}> Speak replies</label></div>
  <div class="card" style="margin-top:1rem"><div class="chat" id="ch"></div><p id="er"></p><div class="row" style="margin-top:.7rem"><input class="inp" id="in" placeholder="Type your answer" aria-label="Your answer" disabled><button class="btn" id="sd" disabled>Send</button>${voice ? `<button class="btn2" id="mic" disabled>Mic</button>` : ""}</div></div>`;
  const draw = () => {
    $("#ch", el).innerHTML = msgs.map((m) => `<div class="msg ${m.role === "user" ? "u" : ""} md">${md(m.content)}</div>`).join("") + (busy ? `<div class="msg">Thinking…</div>` : "") || `<p class="sub">Choose a style and press Start.</p>`;
    $("#ch", el).scrollTop = 1e9; const on = msgs.length > 0;
    $("#st", el).disabled = on || busy; $("#end", el).disabled = !on || busy; $("#in", el).disabled = !on || busy; $("#sd", el).disabled = !on || busy; if (voice) $("#mic", el).disabled = !on || busy;
  };
  const turn = async (text) => {
    $("#er", el).innerHTML = ""; if (text) msgs.push({ role: "user", content: text }); busy = true; draw();
    try { const r = await ai("interview", "Interview type: " + type, msgs); msgs.push({ role: "assistant", content: r }); if (speak && "speechSynthesis" in window) speechSynthesis.speak(new SpeechSynthesisUtterance(r.replace(/[*#_`|>-]/g, ""))); }
    catch (e) { $("#er", el).innerHTML = `<p class="err">${esc(e.message)}</p>`; if (text) msgs.pop(); }
    busy = false; draw();
  };
  const sendIn = () => { const i = $("#in", el), v = i.value.trim(); if (v && !busy) { i.value = ""; turn(v); } };
  el.addEventListener("click", (e) => {
    const id = e.target.id;
    if (id === "st") turn(""); else if (id === "sd") sendIn();
    else if (id === "end") turn("Please end the interview now and give me my scorecard and top improvements.");
    else if (id === "rs") { msgs = []; speechSynthesis?.cancel(); rec?.stop(); draw(); }
    else if (id === "mic") {
      if (!SR) return ($("#er", el).innerHTML = `<p class="err">Speech recognition isn't supported in this browser. Use Chrome or Edge, or type your answer.</p>`);
      if (listening) return rec.stop();
      speechSynthesis?.cancel(); rec = new SR(); rec.lang = "en-US"; rec.interimResults = false;
      rec.onresult = (ev) => turn(ev.results[0][0].transcript); rec.onerror = (ev) => ($("#er", el).innerHTML = `<p class="err">Microphone problem: ${esc(ev.error)}. Allow microphone access and try again.</p>`);
      rec.onend = () => { listening = false; e.target.textContent = "Mic"; }; listening = true; e.target.textContent = "Listening… tap to stop"; rec.start();
    }
  });
  el.addEventListener("change", (e) => { if (e.target.id === "ty") type = e.target.value; if (e.target.id === "sp") { speak = e.target.checked; if (!speak) speechSynthesis?.cancel(); } });
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "in") sendIn(); });
  draw();
  return () => { try { speechSynthesis.cancel(); rec?.stop(); } catch {} };
}
P.interview = (el) => chatPage(el, "Interview Studio", false);
P.voice = (el) => chatPage(el, "Voice Assistant", true);

/* ---------- job tracker ---------- */
const STAGES = ["Saved", "Applied", "Shortlisted", "Interview", "Offer", "Accepted", "Rejected", "Withdrawn"];
P.tracker = (el) => {
  let jobs = LS.get("nh_jobs", []); const save = () => LS.set("nh_jobs", jobs);
  el.innerHTML = `<h1>Job Tracker</h1><p class="sub">Drag a card to a new column, or use the menu on the card. Saved in this browser.</p>
  <div class="card"><div class="row"><input class="inp" id="co" placeholder="Company" aria-label="Company"><input class="inp" id="ro" placeholder="Role" aria-label="Role"><input class="inp" id="no" placeholder="Notes" aria-label="Notes"><input class="inp" id="fu" type="date" aria-label="Follow-up date"><button class="btn" id="add">Add job</button></div></div><div class="kan" id="kb" style="margin-top:1.2rem"></div>`;
  const draw = () => {
    $("#kb", el).innerHTML = STAGES.map((s) => `<div class="col" data-s="${s}"><h3>${s} <span style="color:var(--mut)">(${jobs.filter((j) => j.status === s).length})</span></h3>${jobs.filter((j) => j.status === s).map((j) => `<div class="job" draggable="true" data-id="${j.id}"><b>${esc(j.role)}</b><small>${esc(j.company)}</small>${j.notes ? `<small>${esc(j.notes)}</small>` : ""}${j.followUp ? `<small class="${j.followUp <= today() ? "late" : ""}">Follow up: ${esc(j.followUp)}</small>` : ""}<div class="row" style="margin-top:.4rem"><select class="inp" data-mv="${j.id}" style="padding:.2rem .4rem;font-size:.8rem" aria-label="Move to">${STAGES.map((x) => `<option ${x === s ? "selected" : ""}>${x}</option>`).join("")}</select><button class="btn2" data-rm="${j.id}" style="padding:.2rem .6rem" aria-label="Delete">×</button></div></div>`).join("")}</div>`).join("");
  };
  el.addEventListener("click", (e) => {
    const t = e.target;
    if (t.id === "add") { const co = $("#co", el).value.trim(), ro = $("#ro", el).value.trim(); if (!co || !ro) return toast("Add a company and a role."); jobs.push({ id: uid(), company: co, role: ro, notes: $("#no", el).value.trim(), followUp: $("#fu", el).value, status: "Saved" }); ["co", "ro", "no", "fu"].forEach((i) => ($("#" + i, el).value = "")); save(); draw(); }
    else if (t.dataset.rm) { jobs = jobs.filter((j) => j.id !== t.dataset.rm); save(); draw(); }
  });
  el.addEventListener("change", (e) => { const id = e.target.dataset.mv; if (id) { jobs.find((j) => j.id === id).status = e.target.value; save(); draw(); } });
  el.addEventListener("dragstart", (e) => { const j = e.target.closest(".job"); if (j) e.dataTransfer.setData("text/plain", j.dataset.id); });
  el.addEventListener("dragover", (e) => { const c = e.target.closest(".col"); if (c) { e.preventDefault(); c.classList.add("over"); } });
  el.addEventListener("dragleave", (e) => e.target.closest(".col")?.classList.remove("over"));
  el.addEventListener("drop", (e) => { const c = e.target.closest(".col"); if (!c) return; e.preventDefault(); const j = jobs.find((x) => x.id === e.dataTransfer.getData("text/plain")); if (j) { j.status = c.dataset.s; save(); } draw(); });
  draw();
};

/* ---------- coding arena ---------- */
const fb = (n) => Array.from({ length: n }, (_, i) => ((i + 1) % 15 ? ((i + 1) % 3 ? ((i + 1) % 5 ? String(i + 1) : "Buzz") : "Fizz") : "FizzBuzz"));
const PROBS = [
  { t: "Two Sum", d: "solve(nums, target) returns the indices [i, j] (i < j) of two numbers that add up to target.", s: "function solve(nums, target) {\n  \n}", tests: [[[[2, 7, 11, 15], 9], [0, 1]], [[[3, 2, 4], 6], [1, 2]], [[[3, 3], 6], [0, 1]], [[[1, 5, 9, 14], 23], [2, 3]]] },
  { t: "Reverse String", d: "solve(s) returns the string reversed.", s: "function solve(s) {\n  \n}", tests: [[["hello"], "olleh"], [[""], ""], [["ab"], "ba"], [["racecar!"], "!racecar"]] },
  { t: "Valid Parentheses", d: "solve(s) returns true if the brackets ()[]{} are balanced.", s: "function solve(s) {\n  \n}", tests: [[["()[]{}"], true], [["(]"], false], [["([)]"], false], [["{[]}"], true]] },
  { t: "FizzBuzz", d: "solve(n) returns an array of strings for 1..n: Fizz for multiples of 3, Buzz for 5, FizzBuzz for both.", s: "function solve(n) {\n  \n}", tests: [[[1], fb(1)], [[3], fb(3)], [[5], fb(5)], [[15], fb(15)]] },
  { t: "Max Subarray", d: "solve(nums) returns the largest sum of any contiguous subarray.", s: "function solve(nums) {\n  \n}", tests: [[[[-2, 1, -3, 4, -1, 2, 1, -5, 4]], 6], [[[1]], 1], [[[5, 4, -1, 7, 8]], 23], [[[-3, -2, -1]], -1]] },
  { t: "Fibonacci", d: "solve(n) returns the nth Fibonacci number (fib(0)=0, fib(1)=1).", s: "function solve(n) {\n  \n}", tests: [[[0], 0], [[1], 1], [[10], 55], [[20], 6765]] },
];
const WORKER = `onmessage=e=>{try{const f=new Function(e.data.code+';return solve;')();const r=e.data.tests.map(([a,x])=>{try{return JSON.stringify(f(...JSON.parse(JSON.stringify(a))))===JSON.stringify(x)}catch(_){return false}});postMessage({r})}catch(err){postMessage({error:String(err)})}}`;
P.arena = (el) => {
  let i = 0, hist = [], w = null; const code = PROBS.map((p) => p.s);
  el.innerHTML = `<h1>Coding Arena</h1><p class="sub">Your JavaScript runs in an isolated browser worker with a 3 second limit. The first two tests are public, the rest are hidden.</p><div class="tabs" id="pb">${PROBS.map((p, k) => `<button class="btn2" data-i="${k}">${p.t}</button>`).join("")}</div>
  <div class="card"><p id="pd"></p><textarea id="cd" class="inp" rows="11" spellcheck="false" style="font-family:ui-monospace,Menlo,Consolas,monospace" aria-label="Code editor"></textarea><div class="row" style="margin-top:.7rem"><button class="btn" id="run">Run tests</button><button class="btn2" id="hint">Ask for a hint</button></div><pre class="res" id="rs" hidden></pre><div class="md" id="hi"></div></div><div id="hs" class="sub"></div>`;
  const pick = (k, init) => { if (!init) code[i] = $("#cd", el).value; i = k; $("#cd", el).value = code[i]; $("#pd", el).textContent = PROBS[i].d; $("#rs", el).hidden = true; $("#hi", el).innerHTML = ""; $$("#pb button", el).forEach((b, x) => b.classList.toggle("on", x === i)); };
  el.addEventListener("click", async (e) => {
    const t = e.target;
    if (t.dataset.i) pick(+t.dataset.i);
    else if (t.id === "run") {
      const P0 = PROBS[i], rs = $("#rs", el); rs.hidden = false; rs.textContent = "Running…"; w?.terminate();
      w = new Worker(URL.createObjectURL(new Blob([WORKER]))); const to = setTimeout(() => { w.terminate(); rs.textContent = "Time limit exceeded (3s). Check for an infinite loop."; }, 3000);
      w.onmessage = (m) => { clearTimeout(to); w.terminate(); if (m.data.error) return (rs.textContent = "Error: " + m.data.error); const r = m.data.r, ok = r.filter(Boolean).length, sum = `${P0.t}: ${ok}/${r.length} passed`; rs.textContent = r.map((x, k) => (k < 2 ? `Public test ${k + 1}: ` : `Hidden test ${k - 1}: `) + (x ? "pass" : "fail")).join("\n") + "\n\n" + sum; hist.unshift(sum); $("#hs", el).innerHTML = "<b>This session</b><br>" + hist.slice(0, 8).map(esc).join("<br>"); };
      w.onerror = (m) => { clearTimeout(to); w.terminate(); rs.textContent = "Error: " + m.message; };
      w.postMessage({ code: $("#cd", el).value, tests: P0.tests });
    } else if (t.id === "hint") {
      t.disabled = true; t.textContent = "Thinking…";
      try { $("#hi", el).innerHTML = md(await ai("code_hint", `Problem: ${PROBS[i].d}\n\nMy code:\n${$("#cd", el).value}`)); } catch (er) { $("#hi", el).innerHTML = `<p class="err">${esc(er.message)}</p>`; }
      t.disabled = false; t.textContent = "Ask for a hint";
    }
  });
  pick(0, 1); return () => w?.terminate();
};

/* ---------- skill assessment ---------- */
P.skills = (el) => {
  let qs = [], ans = [], done = false, left = 0, busy = false, err = "", iv = null, topic = "JavaScript", lvl = "Medium";
  const draw = () => {
    el.innerHTML = `<h1>Skill Assessment</h1><p class="sub">Five fresh questions on any topic, one minute each. Pick a topic you want to be sharper on.</p>
    <div class="row"><input class="inp" id="tp" value="${esc(topic)}" style="max-width:280px" aria-label="Topic"><select class="inp" id="lv" style="max-width:140px" aria-label="Difficulty">${["Easy", "Medium", "Hard"].map((x) => `<option ${x === lvl ? "selected" : ""}>${x}</option>`).join("")}</select><button class="btn" id="go" ${busy ? "disabled" : ""}>${busy ? "Writing questions…" : "Start 5-question test"}</button></div>${err ? `<p class="err">${esc(err)}</p>` : ""}
    ${qs.length ? `<div style="margin-top:1rem">${done ? `<h2>Score: ${qs.filter((q, i) => ans[i] === q.answer).length}/${qs.length}</h2>` : `<p class="sub">Time left: <b id="tm"></b></p>`}${qs.map((q, i) => `<div class="card" style="margin-bottom:.9rem"><b>${i + 1}. ${esc(q.q)}</b>${q.options.map((o, k) => `<label class="opt ${done && k === q.answer ? "ok" : done && ans[i] === k ? "bad" : ""}"><input type="radio" name="q${i}" data-q="${i}" data-k="${k}" ${ans[i] === k ? "checked" : ""} ${done ? "disabled" : ""}> ${esc(o)}</label>`).join("")}${done ? `<p class="sub" style="margin:.5rem 0 0">${esc(q.explain || "")}</p>` : ""}</div>`).join("")}${done ? "" : `<button class="btn" id="sb">Submit answers</button>`}</div>` : ""}`;
    tick();
  };
  const tick = () => { const n = $("#tm", el); if (n) n.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; };
  const finish = () => { clearInterval(iv); done = true; draw(); scrollTo(0, 0); };
  el.addEventListener("input", (e) => { topic = e.target.id === "tp" ? e.target.value : topic; });
  el.addEventListener("change", (e) => { if (e.target.id === "lv") lvl = e.target.value; if (e.target.dataset.q) ans[+e.target.dataset.q] = +e.target.dataset.k; });
  el.addEventListener("click", async (e) => {
    if (e.target.id === "sb") finish();
    else if (e.target.id === "go") {
      if (!topic.trim()) return; busy = true; err = ""; qs = []; clearInterval(iv); draw();
      try {
        const q = pj(await ai("assessment", `Topic: ${topic}\nDifficulty: ${lvl}\nCount: 5`));
        if (!Array.isArray(q) || !q.length || !q.every((x) => x.q && Array.isArray(x.options) && Number.isInteger(x.answer))) throw new Error("The AI returned unusable questions. Please try again.");
        qs = q.slice(0, 5); ans = qs.map(() => -1); done = false; left = qs.length * 60;
        iv = setInterval(() => { if (--left <= 0) { left = 0; finish(); } else tick(); }, 1000);
      } catch (er) { err = er.message; }
      busy = false; draw();
    }
  });
  draw(); return () => clearInterval(iv);
};

/* ---------- settings ---------- */
P.settings = (el) => {
  el.innerHTML = `<h1>Settings</h1><p class="sub">Your data lives in this browser only. Export a backup before clearing your browser data or switching devices.</p>
  <div class="card"><label class="f" for="nm">Your first name (used in greetings)</label><input id="nm" class="inp" style="max-width:320px" value="${esc(LS.get("nh_name", ""))}"></div>
  <div class="card" style="margin-top:1rem"><h3>AI connection</h3><p class="sub" id="st" style="margin:.4rem 0">Not checked yet.</p><button class="btn2" id="ck">Check connection</button></div>
  <div class="card" style="margin-top:1rem"><h3>Your data</h3><div class="row" style="margin-top:.6rem"><button class="btn2" id="ex">Export backup</button><label class="btn2" style="cursor:pointer">Import backup<input type="file" id="im" accept="application/json" hidden></label><button class="btn2" id="cl" style="color:var(--red)">Delete everything</button></div></div>`;
  el.addEventListener("input", (e) => { if (e.target.id === "nm") LS.set("nh_name", e.target.value.trim()); });
  el.addEventListener("change", async (e) => { if (e.target.id !== "im") return; try { const o = JSON.parse(await e.target.files[0].text()); Object.entries(o).forEach(([k, v]) => k.startsWith("nh_") && LS.set(k, v)); toast("Backup restored"); route(); } catch { toast("That file isn't a valid backup."); } });
  el.addEventListener("click", async (e) => {
    const id = e.target.id;
    if (id === "ex") { const o = {}; Object.keys(localStorage).filter((k) => k.startsWith("nh_")).forEach((k) => (o[k] = LS.get(k))); dl("nextric-hire-backup.json", JSON.stringify(o, null, 1), "application/json"); }
    else if (id === "cl") { if (confirm("Delete all saved jobs, resumes and tracker cards from this browser?")) { Object.keys(localStorage).filter((k) => k.startsWith("nh_")).forEach((k) => localStorage.removeItem(k)); toast("Everything deleted"); route(); } }
    else if (id === "ck") {
      const s = $("#st", el); s.textContent = "Checking…";
      try { const j = await (await fetch("/api/ai")).json(); s.textContent = j.configured ? `Connected. Model: ${j.model}.` : "The function is running but GEMINI_API_KEY is missing. Add it in Netlify environment variables and redeploy."; }
      catch { s.textContent = "No AI function found. This only works on a Netlify deployment (or netlify dev)."; }
    }
  });
};

route();

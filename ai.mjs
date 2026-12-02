// Nextric Hire - AI proxy. Zero dependencies. Key lives in Netlify env var GEMINI_API_KEY.
const env = (k) => (typeof Netlify !== "undefined" ? Netlify.env.get(k) : process.env[k]);
const MD = "Reply in clean Markdown (## headings, bullets, **bold**, tables when useful). Never wrap the whole reply in a code fence. Be specific and honest; never invent facts about the user.";

const F = {
  jd_process: { json: true, sys: 'You are a career expert. Read the job description and return ONLY JSON: {"title":"3-5 word job title","company":"company or empty string","summary":"Markdown with ## Role overview, ## Key responsibilities, ## Requirements, ## Nice to have, ## Pay & perks (only what is stated)"}' },
  jd_chat: { chat: true, sys: `You are Nextric, a warm, sharp career coach. The user is discussing ONE job description (given as CONTEXT). Ground every answer in it; if something (salary, benefits) is not stated, say so. When asked for a resume or cover letter, write it fully using placeholders like [Your name] for unknown facts. ${MD}` },
  resume_generate: { sys: `Create an ATS-friendly resume from the candidate details, tailored to the target job if one is given. Sections: name and contact, Summary, Skills, Experience (strong action-verb bullets, metrics only if provided), Projects, Education. Use only the facts given; mark gaps as [add detail]. ${MD}` },
  resume_optimize: { sys: `Rewrite the resume so it matches the job description: mirror its keywords naturally, tighten bullets, keep every fact true. Then add "## What I changed" and "## Keyword gaps you should address honestly". ${MD}` },
  cover_letter: { sys: `Write a warm, human cover letter (250-330 words) that connects this candidate's real background to this role. No clichés like "I am writing to express my interest". Use [placeholders] for missing facts. ${MD}` },
  job_analyze: { sys: `Analyze the job description (and the resume, if provided). Output: ## Snapshot, ## Must-have requirements, ## Nice-to-have, ## ATS keywords. If a resume is present also add ## Match score (X/100 with reasoning), ## Gaps and how to close them, ## Quick wins. ${MD}` },
  career_roadmap: { sys: `Build a realistic career roadmap: ## Where you are now, ## Gap analysis (table: skill | level needed | your status), ## 30/60/90-day plan, ## Projects to build, ## Learning resources (describe types, never invent URLs), ## Interview readiness. ${MD}` },
  recruiter_match: { sys: `You are a fair recruiter. Candidates are separated by a line containing ---. Judge ONLY job-relevant evidence; ignore name, gender, age, nationality, college prestige. Output a table | Rank | Candidate | Score /100 | Why |, then for each candidate: strengths, risks, 2 interview questions. Explain your reasoning transparently. ${MD}` },
  interview: { chat: true, sys: "You are a professional interviewer running the interview type given as CONTEXT. Ask ONE question at a time. First turn: a one-line greeting and the first question. After each answer: 2-3 lines of feedback (what worked, what to improve), then the next question, adapting difficulty. If the user asks to end, give a scorecard (communication, depth, structure: 1-10 each) and the top 3 improvements. Keep replies under 160 words, plain conversational text suitable for speaking aloud, no tables." },
  assessment: { json: true, sys: 'Return ONLY a JSON array of multiple-choice questions for the given topic, difficulty and count: [{"q":"","options":["","","",""],"answer":0,"explain":""}]. Exactly 4 options, one correct, "answer" is the 0-based index, vary its position, explanations under 30 words.' },
  resume_improve: { json: true, sys: 'Input is JSON {"resume":{...},"jd":"optional"}. Return ONLY the same JSON shape as "resume", improving the summary and the experience/project bullets: strong verbs, concise, tailored to jd when present, numbers only if already present, no invented facts. Keep all keys, ids and array lengths.' },
  code_hint: { sys: "You are a patient coding mentor. Given the problem and the user's code, give a SHORT hint (max 80 words) and point out likely bugs. Do not give the full solution." },
};

const hits = new Map();
const limited = (ip) => { const n = Date.now(), a = (hits.get(ip) || []).filter((t) => n - t < 60000); a.push(n); hits.set(ip, a); return a.length > 25; };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function gemini(key, model, body) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body),
  });
  return { r, j: await r.json().catch(() => ({})) };
}

export default async (req, ctx) => {
  const key = env("GEMINI_API_KEY");
  const first = env("GEMINI_MODEL") || "gemini-2.0-flash";
  if (req.method === "GET") return out({ ok: true, configured: !!key, model: first });
  if (req.method !== "POST") return out({ error: "Method not allowed" }, 405);
  if (!key) return out({ error: "GEMINI_API_KEY is not set. Add it in Netlify > Site configuration > Environment variables, then redeploy." }, 500);
  if (limited(ctx?.ip || "x")) return out({ error: "Too many requests. Wait a minute and try again." }, 429);

  let b; try { b = await req.json(); } catch { return out({ error: "Invalid request" }, 400); }
  const f = F[b.feature];
  if (!f) return out({ error: "Unknown feature" }, 400);
  const input = String(b.input || "").slice(0, 24000);
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-24).map((m) => ({
    role: m.role === "assistant" ? "model" : "user", parts: [{ text: String(m.content || "").slice(0, 6000) }],
  }));

  if (msgs[0]?.role === "model") msgs.unshift({ role: "user", parts: [{ text: "Begin." }] });
  const body = {
    systemInstruction: { parts: [{ text: f.chat ? `${f.sys}\n\nCONTEXT:\n${input}` : f.sys }] },
    contents: f.chat ? (msgs.length ? msgs : [{ role: "user", parts: [{ text: "Begin." }] }]) : [{ role: "user", parts: [{ text: input || "Begin." }] }],
    generationConfig: { temperature: f.json ? 0.4 : 0.7, maxOutputTokens: 4096, ...(f.json ? { responseMimeType: "application/json" } : {}) },
  };

  let last = "AI request failed";
  for (const model of [...new Set([first, "gemini-2.5-flash", "gemini-flash-latest"])]) {
    try {
      const { r, j } = await gemini(key, model, body);
      if (r.ok) {
        const t = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
        if (t) return out({ text: t });
        last = "The AI returned an empty answer (it may have been blocked). Rephrase and try again.";
        break;
      }
      last = j.error?.message || last;
      if (r.status === 429) return out({ error: "Gemini quota reached. Wait a bit or check your API key limits." }, 429);
      if (r.status === 400 || r.status === 401 || r.status === 403) return out({ error: last }, 502);
    } catch (e) { last = String(e.message || e); }
  }
  return out({ error: last }, 502);
};

export const config = { path: "/api/ai" };

// HERizon results chatbot: a small Cloudflare Worker that keeps the Anthropic API key secret.
// POST /chat      {messages:[{role,content}], results:"text summary"} -> {reply, sources:[{title,url}], verified, disclaimer}
// POST /feedback  {answers:{ease,understand,time,enjoy}, score}        -> {ok}
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
const PMC = "pmc.ncbi.nlm.nih.gov";
const MAX_TURNS = 20, MAX_CHARS = 1500, MAX_RESUMES = 3;
export const DISCLAIMER =
  "Please take a transcript of this conversation to your doctor, so they can check that everything calculated and talked about here matches your own health history.";

const SYSTEM = `You are the HERizon results helper, on the results page of the HERizon Women's Health and Frailty Calculator, used by women aged 65 and over.

Your job is to help the user understand her own results and answer general questions about frailty, falls, bone health (osteoporosis) and chronic conditions. Her results are given below between <results> tags; they come from statistical models fitted to synthetic (simulated) data, so they are estimates, not diagnoses.

Evidence rules:
- Before answering any health or medical question, search PubMed Central (${PMC}) with the web_search tool and base what you say on the articles you find. Fetch an article with web_fetch when the search snippet is not enough.
- Cite the PubMed Central articles you relied on. Do not cite any other website.
- If you cannot find PubMed Central support for a point, say plainly that you could not verify it, rather than stating it as fact.
- Questions only about how to use the calculator, or about the numbers on her results page, need no search.

Safety rules:
- Never diagnose, prescribe, or tell her to start, stop or change a medicine. Suggest she discusses those with her doctor.
- If she describes an emergency (a fall with injury, chest pain, sudden weakness, thoughts of self-harm), tell her to call 911 or her local emergency number now.
- Do not ask for her name, address or other identifying details.

Style: plain, warm language at about an 8th-grade reading level; short paragraphs; no tables; usually under 200 words. Do not add a disclaimer about seeing a doctor at the end; the page adds one to every answer.`;

function cors(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim());
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}
const json = (body, status, headers) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

function cleanMessages(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_TURNS) return null;
  const out = raw.map((m) => ({ role: m && m.role === "assistant" ? "assistant" : "user", content: String((m && m.content) || "").slice(0, MAX_CHARS) }));
  return out[out.length - 1].role === "user" ? out : null;
}

async function chat(env, messages, results) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const convo = [...messages];
  const params = {
    model: MODEL,
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: `${SYSTEM}\n\n<results>\n${String(results || "No results were sent.").slice(0, 4000)}\n</results>`,
    tools: [
      { type: "web_search_20260318", name: "web_search", max_uses: 4, allowed_domains: [PMC] },
      { type: "web_fetch_20260318", name: "web_fetch", max_uses: 3, allowed_domains: [PMC] },
    ],
  };
  let res, container;
  for (let i = 0; i <= MAX_RESUMES; i++) {
    res = await client.beta.messages.create({ ...params, messages: convo, ...(container ? { container } : {}) });
    if (res.container && res.container.id) container = res.container.id;
    if (res.stop_reason !== "pause_turn") break;
    convo.push({ role: "assistant", content: res.content }); // resume the server-side search loop
  }
  if (res.stop_reason === "refusal")
    return { reply: "Sorry, I can't help with that question. Your doctor or nurse is the best person to ask.", sources: [], verified: false };

  let reply = "";
  const sources = new Map();
  for (const block of res.content) {
    if (block.type !== "text") continue;
    reply += block.text;
    for (const c of block.citations || []) {
      if (c.url && new URL(c.url).hostname.endsWith(PMC)) sources.set(c.url, c.title || c.url);
    }
  }
  return {
    reply: reply.trim() || "Sorry, I could not put together an answer. Please try asking in a different way.",
    sources: [...sources].map(([url, title]) => ({ url, title })),
    verified: sources.size > 0,
  };
}

export default {
  async fetch(request, env) {
    const h = cors(request.headers.get("Origin") || "", env);
    if (request.method === "OPTIONS") return new Response(null, { headers: h });
    if (request.method !== "POST") return json({ error: "POST only" }, 405, h);
    const path = new URL(request.url).pathname;
    let body;
    try { body = await request.json(); } catch { return json({ error: "Bad JSON" }, 400, h); }

    if (path === "/feedback") {
      const a = body && body.answers, keys = ["ease", "understand", "time", "enjoy"];
      if (!a || !keys.every((k) => Number.isInteger(a[k]) && a[k] >= 1 && a[k] <= 10)) return json({ error: "Bad answers" }, 400, h);
      const score = keys.reduce((s, k) => s + (a[k] / 10) * 25, 0);
      if (env.FEEDBACK) await env.FEEDBACK.put(`${Date.now()}-${crypto.randomUUID()}`, JSON.stringify({ ...Object.fromEntries(keys.map((k) => [k, a[k]])), score, at: new Date().toISOString() }));
      return json({ ok: true, stored: !!env.FEEDBACK, score }, 200, h);
    }

    if (path === "/chat") {
      const messages = cleanMessages(body && body.messages);
      if (!messages) return json({ error: "Bad messages" }, 400, h);
      try {
        const out = await chat(env, messages, body.results);
        return json({ ...out, disclaimer: DISCLAIMER }, 200, h);
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 429, h);
        if (e instanceof Anthropic.APIError) return json({ error: "upstream" }, 502, h);
        throw e;
      }
    }
    return json({ error: "Not found" }, 404, h);
  },
};

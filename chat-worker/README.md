# HERizon results chatbot server

The calculator site is static (GitHub Pages), so it cannot hold a secret. This small Cloudflare Worker holds the team's Anthropic API key and answers questions from the "Ask about your results" box on the results screen. It can also store the optional feedback-survey answers.

What it does on each question:

- Sends the question, the earlier conversation and a text summary of the user's results to Claude (`claude-opus-5-5`).
- Lets Claude search and read **only** `pmc.ncbi.nlm.nih.gov` (PubMed Central). The search and fetch tools are restricted to that domain, so no other site can be cited.
- Returns the answer, the PubMed Central articles it cited, and whether at least one was cited. The page marks answers with no PubMed Central citation as unverified.
- The page adds the "take a transcript to your doctor" disclaimer under every answer, and the **Download transcript** button saves the results and the whole conversation as a text file.

## Deploy (about 10 minutes, free Cloudflare plan)

1. Create a free Cloudflare account, and an Anthropic API key at https://platform.claude.com (Settings, API keys). Set a monthly spend limit there.
2. From this folder:
   ```bash
   npm install
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY   # paste the key when asked; it is never stored in the repo
   npx wrangler deploy
   ```
   Wrangler prints the address, for example `https://herizon-chat.<your-account>.workers.dev`.
3. In `prototype/calculator.html`, set `const CHAT_URL="https://herizon-chat.<your-account>.workers.dev";` and merge.
4. If the site moves to another address, add it to `ALLOWED_ORIGINS` in `wrangler.toml` and deploy again.

### Storing feedback answers (optional)

```bash
npx wrangler kv namespace create FEEDBACK
```

Paste the id it prints into the commented `[[kv_namespaces]]` block in `wrangler.toml`, uncomment it, and deploy again. Each submission is stored as `{ease, understand, time, enjoy, score, at}`. Read them with `npx wrangler kv key list --binding FEEDBACK` and `npx wrangler kv key get <key> --binding FEEDBACK`. Without this, answers are kept only in each visitor's own browser.

## Costs and limits

- Each question is one Claude request plus up to 4 PubMed Central searches and 3 article fetches. Web search is billed per search on top of tokens.
- Conversations are capped at 20 messages of 1,500 characters each.
- Consider adding a Cloudflare rate-limiting rule on the Worker route before sharing the site widely.

## Privacy

The results summary sent to Claude includes age band, answers that went into the models and the estimates. No name or contact details are collected. Review this with your team's data-protection requirements before real patients use it.

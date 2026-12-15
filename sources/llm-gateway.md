# What is an LLM gateway

Page: `site/explain/llm-gateway.njk`. Drawings: `scripts/diagrams/gateway-scenes.mjs`.

No papers: the sources are product documentation, read on 2026-12-11. Docs
change, so check the passages again before editing a slide.

| # | Slide | Claim | Source | Passage |
|---|---|---|---|---|
| 1 | Many providers | Each provider has its own API, keys and bill. Every app wires each one. | https://docs.netlify.com/build/ai-gateway/overview/ ; https://docs.litellm.ai/docs/ ; https://developers.cloudflare.com/ai-gateway/features/unified-billing/ | Netlify, what the gateway removes the need to do: "Open an account with each provider you want to use." / "Maintain a separate credit balance with each provider." / "Copy the API key from each provider to your projects". LiteLLM: "with no API to re-learn for each one". Cloudflare: "receive a single Cloudflare bill". Read on 2026-12-15. |
| 2 | One endpoint | A gateway sits between apps and providers, one format in, the right provider out. LiteLLM is self-hosted with one OpenAI-compatible endpoint. | https://docs.litellm.ai/docs/simple_proxy | "The LiteLLM AI Gateway is a self-hosted server. It gives your applications one OpenAI-compatible endpoint for 100+ LLM providers, MCP tools, and A2A agents. Your applications send requests to the gateway." |
| 3 | Virtual keys | Provider keys stay in the gateway. Each team gets its own key, which decides its models. | https://docs.litellm.ai/docs/simple_proxy and https://docs.litellm.ai/docs/proxy/virtual_keys | "Each key has its models, budgets, and rate limits." / "Track Spend, and control model access via virtual keys" |
| 4 | Budgets and rate limits | A key carries a budget and a rate limit. A team over budget is blocked at the gateway. | https://docs.litellm.ai/docs/proxy/team_budgets | "a member or key with room left is still blocked once the team runs out." |
| 5 | Spend and logs | Every request is logged and costed, readable per key, user and team. | https://docs.litellm.ai/docs/proxy/cost_tracking | "Track spend for keys, users, and teams across 100+ LLMs." |
| 6 | Fallbacks | A failed call is retried, then sent to another model. | https://docs.litellm.ai/docs/proxy/reliability | "If a call fails after num_retries, LiteLLM falls back to another model group, so a failing model or provider automatically fails over to a healthy backup." |
| 7 | Load balancing | One model on several deployments, picked by load, latency or cost. | https://docs.litellm.ai/docs/routing | "Load-balance across multiple deployments (e.g. Azure/OpenAI)" / "Routing Strategies - Weighted Pick, Rate Limit Aware, Least Busy, Latency Based, Cost Based" |
| 8 | Caching | The same request twice gets the stored answer. | https://docs.litellm.ai/docs/proxy/caching | "When you make the same request twice, the cached response is returned instead of calling the LLM API again." |
| 8 | Caching | Not the same as prompt caching, which happens inside the provider. | https://docs.litellm.ai/docs/proxy/caching | The page sends prompt caching readers elsewhere: "For OpenAI/Anthropic Prompt Caching, go here". The wording on the slide is ours. |
| 9 | Agents | Every agent call goes through the gateway, where it can be seen, capped and switched without changing the agent. | https://docs.litellm.ai/docs/simple_proxy ; https://developers.cloudflare.com/ai-gateway/features/routing/dynamic-routing/ | "Each key has its models, budgets, and rate limits." / "Logging. Send logs and metrics to Langfuse, Datadog, OpenTelemetry, Prometheus, and other tools." / "Load balancing, fallbacks, and retries move traffic between deployments" / "iterate without touching application code". The docs say application, the slide says agent. The LiteLLM line "You do not change the client code." was dropped on 2026-12-15. Read on 2026-12-15. |
| 10 | Read further | LiteLLM docs, and Cloudflare AI Gateway as a second example. | https://developers.cloudflare.com/ai-gateway/ | "control how your application scales with features such as caching, rate limiting, as well as request retries, model fallback, and more." |

## Arabic translation

`site/ar/explain/llm-gateway.njk` translates the same 10 slides into Arabic. It
makes no claim the English slides do not make, so the rows above cover it. The
translation was written by Claude on 2026-12-12 and is not yet reviewed by
Aymen. Technical terms follow the term table in `.claude/skills/translating/SKILL.md` (2026-12-14): the Arabic word, with the English in brackets on first use. Here that gives البوابة, نقطة نهاية, المفاتيح الافتراضية, حدود المعدّل, البدائل الاحتياطية, موازنة الأحمال and التخزين المؤقت, in the drawings too. API, prompt caching and the product names LiteLLM, OpenAI, Azure and Cloudflare stay in English. The link titles under "Read further" stay in
English. "Code" is الكود, the word developers say, not الشيفرة (Aymen,
2026-12-12). The word does not occur in this course.

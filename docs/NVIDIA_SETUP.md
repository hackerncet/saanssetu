# NVIDIA Nemotron in SaansSetu

SaansSetu now integrates NVIDIA's **hosted NVIDIA Build / NIM Chat Completions API**, not a local GPU installation. Its server-only token is never stored in the public browser build.

## Obtain a developer key

1. Sign in at [NVIDIA Build](https://build.nvidia.com/) and select a Nemotron model with hosted API access.
2. Generate your personal API key in [API Keys](https://build.nvidia.com/settings/api-keys).
3. Do not share the key in a ChatGPT message, source code, frontend configuration or GitHub issue.

NVIDIA Build free endpoints may have restrictions, quota limits, country/account eligibility and model availability requirements. A free API key is not a promise of unlimited production inference.

## Configure the production site

The public SaansSetu site runs on **Cloudflare Pages**. A repository `.env` file does not automatically configure deployed Cloudflare Pages Workers.

1. In your Cloudflare dashboard open **Workers & Pages → saanssetu → Settings → Variables and Secrets** (the exact menu name may vary).
2. Add a **Secret**, scoped to **Production**, called `NVIDIA_API_KEY` and paste your actual NVIDIA Build key there.
3. Set `NVIDIA_MODEL` as a non-secret variable to `nvidia/nemotron-3-super-120b-a12b` (or another available `nvidia/nemotron-*` hosted model).
4. Set `AI_PROVIDER` to `auto` (recommended) so a configured NVIDIA provider is preferred and existing Cloudflare Workers AI is the fallback.
5. Redeploy the Pages application, if required by Cloudflare for configuration changes. Preview deployments need their **own** configured variables/secrets.

**No secret needs to be provided to the SaansSetu source repository.**

## Local development

Using Node.js 22 or newer:

```bash
npm install
cp .env.example .env
# Open .env and paste your NVIDIA_API_KEY locally.
npm run dev
# http://localhost:8788
```

The local dev server imports the generated Worker and binds environment variables securely from the Node process. `npm run build` produces the self-contained Pages Worker for direct upload.

## Provider selection and response contract

- **NVIDIA configured:** SaansSetu sends a bounded context to `POST https://integrate.api.nvidia.com/v1/chat/completions` with a server-only Bearer token.
- **NVIDIA failed or not configured:** the existing Cloudflare Workers AI provider is used when available; the frontend explicitly switches to local rule-based guidance if neither can respond.
- **AI_PROVIDER=cloudflare:** explicitly disables NVIDIA requests.
- The server response contains `answer`, `source`, and `model`, never provider credentials.
- The app must display the actual provider when responding and must not claim NVIDIA is live without the secret and a successful inference response.

## Security and operations

Treat the trial/free key as a private production secret, rotate if leaked, and use Cloudflare WAF or distributed rate limits before large public traffic. The Worker currently has per-isolate input and rate checks; those alone are not a global abuse-control policy.

Use a fixed, verified NVIDIA API host and a validated model ID. Never allow clients to supply their own endpoint or arbitrary model name. Avoid sharing medical history in chat.

## Official references

- [NVIDIA NIM LLM API reference](https://docs.api.nvidia.com/nim/reference/llm-apis)
- [Nemotron 3 Super hosted API reference](https://build.nvidia.com/nvidia/nemotron-3-super-120b-a12b/apireference)
- [Cloudflare Pages environment variables](https://developers.cloudflare.com/pages/functions/bindings/#environment-variables)

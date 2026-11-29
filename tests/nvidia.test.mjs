import test from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/_worker.js";

const URL = "https://saanssetu.pages.dev/api/chat";
const KEY = "test-only-injected-token";
const question = "How can a family avoid outdoor smoke and pollution?";
const payload = (extra = {}) => ({
  question,
  city: "Delhi",
  aqi: 171,
  profiles: { children: true, elderly: false, sensitive: true },
  ...extra,
});
let requestId = 0;
const request = (body = payload()) => new Request(URL, {
  method: "POST",
  headers: { "content-type": "application/json", "CF-Connecting-IP": `nvidia-test-${++requestId}` },
  body: JSON.stringify(body),
});
const response = (output, status = 200) => new Response(JSON.stringify(output), {
  status,
  headers: { "content-type": "application/json" },
});

/**
 * Override fetch for only this isolated Node test file.
 * Restores the original provider for each scenario, even on assertion failure.
 */
async function withFetch(implementation, callback) {
  const original = globalThis.fetch;
  globalThis.fetch = implementation;
  try {
    return await callback();
  } finally {
    globalThis.fetch = original;
  }
}

test("NVIDIA Nemotron succeeds using only the server-side token", async () => {
  let calls = 0;
  await withFetch(async (url, options) => {
    calls++;
    assert.equal(url, "https://integrate.api.nvidia.com/v1/chat/completions");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, `Bearer ${KEY}`);
    assert.equal(options.headers["Content-Type"], "application/json");
    const sent = JSON.parse(options.body);
    assert.equal(sent.model, "nvidia/nemotron-3-super-120b-a12b");
    assert.equal(sent.max_tokens, 450);
    assert.equal(sent.stream, false);
    assert.equal(sent.messages.length, 2);
    assert.match(sent.messages[1].content, /Delhi/);
    assert.match(sent.messages[1].content, /171/);
    assert.match(sent.messages[1].content, /children, sensitive/);
    return response({choices:[{message:{content:"Prefer indoor play and check official air alerts."}}]});
  },async()=>{
    const result = await worker.fetch(request(),{
      NVIDIA_API_KEY: KEY,
      AI:{run(){throw Error("Cloudflare fallback must not execute");}},
    });
    assert.equal(result.status,200);
    const body = await result.json();
    assert.equal(body.source, "NVIDIA NIM");
    assert.equal(body.model, "nvidia/nemotron-3-super-120b-a12b");
    assert.match(body.answer,/indoor play/);
    assert.ok(!JSON.stringify(body).includes(KEY));
  });
  assert.equal(calls,1);
});

test("NVIDIA model is configurable within Nemotron allowlist", async()=>{
  await withFetch(async (_url,options)=>{
    assert.equal(JSON.parse(options.body).model,"nvidia/nemotron-3-nano-30b-a3b");
    return response({choices:[{message:{content:"Use a certified HEPA filter."}}]});
  },async()=>{
    const r=await worker.fetch(request(),{
      NVIDIA_API_KEY:KEY,NVIDIA_MODEL:"nvidia/nemotron-3-nano-30b-a3b",
    });
    assert.equal(r.status,200);
    assert.equal((await r.json()).model,"nvidia/nemotron-3-nano-30b-a3b");
  });
});

test("invalid model ID is ignored, preventing arbitrary model injection",async()=>{
  await withFetch(async (_url,options)=>{
    assert.equal(JSON.parse(options.body).model,"nvidia/nemotron-3-super-120b-a12b");
    return response({choices:[{message:{content:"Reduce outdoor exertion."}}]});
  },async()=>{
    const r=await worker.fetch(request({ ...payload(), city:"São Paulo;<script>" }),{
      NVIDIA_API_KEY:KEY,NVIDIA_MODEL:"https://evil.example/model",
    });
    assert.equal(r.status,200);
    assert.equal((await r.json()).source,"NVIDIA NIM");
  });
});

test("upstream non-200 falls back to the existing Cloudflare model", async()=>{
  await withFetch(async()=>response({error:"invalid key"},401),async()=>{
    let calls=0;
    const result=await worker.fetch(request(),{
      NVIDIA_API_KEY:KEY,
      AI:{async run(model){calls++;assert.match(model,/gemma-4/);
        return {choices:[{message:{content:"Cloudflare fallback response."}}]};}},
    });
    assert.equal(result.status,200);
    assert.equal(calls,1);
    const body=await result.json();
    assert.equal(body.source,"Cloudflare Workers AI");
    assert.match(body.answer,/Cloudflare fallback/);
    assert.ok(!JSON.stringify(body).includes(KEY));
  });
});

test("invalid JSON or empty NVIDIA content falls back without leaking upstream",async()=>{
  await withFetch(async()=>new Response("not JSON",{status:200}),async()=>{
    const r=await worker.fetch(request(),{NVIDIA_API_KEY:KEY,AI:{async run(){
      return {choices:[{message:{content:"Safe backup."}}]};
    }}});
    assert.equal(r.status,200);
    assert.match((await r.json()).answer,/Safe backup/);
  });
  await withFetch(async()=>response({choices:[{message:{content:"  "}}]}),async()=>{
    const r=await worker.fetch(request(),{NVIDIA_API_KEY:KEY,AI:{async run(){
      return {choices:[{message:{content:"Cloudflare still works."}}]};
    }}});
    assert.equal(r.status,200);
    assert.match((await r.json()).answer,/Cloudflare still works/);
  });
});

test("NVIDIA network rejection fails gracefully without Cloudflare binding",async()=>{
  await withFetch(async()=>{throw new Error("NVIDIA unavailable");},async()=>{
    const result=await worker.fetch(request(),{NVIDIA_API_KEY:KEY});
    assert.equal(result.status,503);
    const body=await result.json();
    assert.deepEqual(Object.keys(body),["error"]);
    assert.ok(!JSON.stringify(body).includes(KEY));
  });
});

test("upstream oversized message is rejected with safe backup",async()=>{
  await withFetch(async()=>new Response("x".repeat(50002)),async()=>{
    const r=await worker.fetch(request(),{
      NVIDIA_API_KEY:KEY,
      AI:{async run(){return {choices:[{message:{content:"Fallback after oversized reply."}}]};}},
    });
    assert.equal(r.status,200);
    assert.match((await r.json()).answer,/oversized reply/);
  });
});

test("cloudflare-only override never calls NVIDIA even when secret exists",async()=>{
  await withFetch(async()=>{throw Error("NVIDIA should be disabled");},async()=>{
    const r=await worker.fetch(request(),{
      NVIDIA_API_KEY:KEY,
      AI_PROVIDER:"cloudflare",
      AI:{async run(){return {choices:[{message:{content:"Selected Cloudflare."}}]};}},
    });
    assert.equal(r.status,200);
    const body=await r.json();
    assert.equal(body.source,"Cloudflare Workers AI");
  });
});

test("valid upstream output cannot exceed the bounded answer length",async()=>{
  await withFetch(async()=>response({choices:[{message:{content:"x".repeat(6000)}}]}),async()=>{
    const r=await worker.fetch(request(),{NVIDIA_API_KEY:KEY});
    assert.equal(r.status,200);
    assert.equal((await r.json()).answer.length,2200);
  });
});

test("without NVIDIA key, existing Cloudflare behavior remains unchanged",async()=>{
  const r=await worker.fetch(request(),{
    AI:{async run(model,params){
      assert.match(model,/gemma-4/);
      assert.equal(params.max_tokens,450);
      assert.equal(params.chat_template_kwargs.enable_thinking,false);
      return {choices:[{message:{content:"Cloudflare defaults preserved."}}]};
    }},
  });
  assert.equal(r.status,200);
  assert.match((await r.json()).answer,/defaults preserved/);
});


test("international city names are preserved and malformed city names have a safe fallback", async () => {
  for (const [city, expected] of [["ಬೆಂಗಳೂರು", "ಬೆಂಗಳೂರು"], ["<>;", "selected city"]]) {
    const r = await worker.fetch(request(payload({ city })), {
      AI: { async run(_model, params) {
        assert.ok(params.messages[1].content.includes(`Selected city: ${expected};`));
        return { response: "Check the forecast and use clean indoor air." };
      }},
    });
    assert.equal(r.status, 200);
  }
});


test("Cloudflare inference timeout returns an explicit unavailable response", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let markStarted;
  const started = new Promise(resolve => { markStarted = resolve; });
  const pending = worker.fetch(request(), {
    AI: { run() { markStarted(); return new Promise(() => {}); } },
  });
  await started;
  t.mock.timers.tick(12000);
  assert.equal((await pending).status, 503);
});

test("NVIDIA timeout aborts the upstream request and enables real provider fallback", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let markStarted;
  const started = new Promise(resolve => { markStarted = resolve; });
  await withFetch(async (_url, { signal }) => {
    markStarted();
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(new Error("Aborted")), { once: true });
    });
  }, async () => {
    const pending = worker.fetch(request(), {
      NVIDIA_API_KEY: KEY,
      AI: { async run() { return { response: "Cloudflare recovered after timeout." }; } },
    });
    await started;
    t.mock.timers.tick(15000);
    const result = await pending;
    assert.equal(result.status, 200);
    assert.equal((await result.json()).source, "Cloudflare Workers AI");
  });
});

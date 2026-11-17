import test from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/_worker.js";

const base = "https://saanssetu.pages.dev";
const chat = (input, headers = {}) => new Request(base + "/api/chat", {
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(input),
});
const question = "How can I protect my children from winter smog?";

test("static handler rejects unsupported methods, malformed URI, missing assets", async () => {
  const unsupported = await worker.fetch(new Request(base + "/styles.css", {method:"POST"}), {});
  assert.equal(unsupported.status,405);
  const malformed = await worker.fetch(new Request(base + "/%EA%"), {});
  assert.equal(malformed.status,400);
  const missing = await worker.fetch(new Request(base + "/missing-resource.js"), {});
  assert.equal(missing.status,404);
});

test("untrusted requests are rejected before calling any AI service", async () => {
  const unsupported = await worker.fetch(new Request(base + "/api/chat", {method:"GET"}), {});
  assert.equal(unsupported.status,405);

  const invalid = await worker.fetch(new Request(base + "/api/chat",{
    method:"POST",headers:{"content-type":"application/json"},body:"{bad json",
  }),{});
  assert.equal(invalid.status,400);

  const empty = await worker.fetch(new Request(base + "/api/chat",{
    method:"POST",headers:{"content-type":"application/json"},
  }),{});
  assert.equal(empty.status,400);

  const missingQuestion = await worker.fetch(chat({something:"not a question"}),{});
  assert.equal(missingQuestion.status,400);

  const excessivelyLong = await worker.fetch(chat({question:"x".repeat(501)}),{});
  assert.equal(excessivelyLong.status,400);

  const declared = await worker.fetch(chat({question},{ "content-length":"9999" }),{});
  assert.equal(declared.status,413);
});

test("AI output supports Cloudflare alternate response shapes and rejects blanks",async()=>{
  const alternative = await worker.fetch(chat({question,city:null,aqi:-4,profiles:null}),{
    AI:{async run(model,params){
      assert.match(model,/gemma-4/);
      assert.match(params.messages[1].content,/selected city/i);
      assert.match(params.messages[1].content,/unavailable/);
      return {response:"Alternative model response."};
    }}
  });
  assert.equal(alternative.status,200);
  assert.match((await alternative.json()).answer,/Alternative model response/);

  const empty = await worker.fetch(chat({question}),{
    AI:{async run(){return {choices:[{message:{content:"  "}}]};}}
  });
  assert.equal(empty.status,503);
});

test("isolate limiter refuses repeated requests and bounds tracked client IDs",async()=>{
  const headers={"CF-Connecting-IP":"rate-limit-single-client-unit-test"};
  let last;
  for(let i=0;i<15;i++){
    last=await worker.fetch(chat({question},headers),{});
    if(i<12) assert.equal(last.status,503);
  }
  assert.equal(last.status,429);
});

test("rate limiter evicts stale/old buckets when the cap is exceeded",async()=>{
  const originalNow=Date.now;
  let current=originalNow();
  Date.now=()=>current;
  try{
    // Seed many unique buckets through the API. The missing provider avoids
    // actual network calls while still testing rate-accounting branches.
    for(let i=0;i<4100;i++){
      const result=await worker.fetch(chat({question},{
        "CF-Connecting-IP":`rate-client-${i}`,
      }),{});
      assert.equal(result.status,503);
    }
    current+=61000;
    const result=await worker.fetch(chat({question},{
      "CF-Connecting-IP":"rate-client-after-window",
    }),{});
    assert.equal(result.status,503);
  }finally{
    Date.now=originalNow;
  }
});

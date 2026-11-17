import test from "node:test";
import assert from "node:assert/strict";
import { askAssistantDetails, askAssistant } from "../src/services/assistant.mjs";

const context = { city:"Delhi", aqi:151, profiles:{children:true} };
const ok = data => new Response(JSON.stringify(data),{
  status:200, headers:{"content-type":"application/json"}
});

test("NVIDIA response preserves validated provider metadata",async()=>{
  const result=await askAssistantDetails("How should my family plan?",context,{
    fetchImpl:async()=>ok({
      answer:"Limit outdoor exertion during smog.",
      source:"NVIDIA NIM",
      model:"nvidia/nemotron-3-super-120b-a12b",
    }),
  });
  assert.equal(result.source,"NVIDIA NIM");
  assert.match(result.model,/nemotron/);
  assert.match(result.answer,/outdoor/);
});

test("Cloudflare provider label is preserved on fallback",async()=>{
  const result=await askAssistantDetails("How should we travel?",context,{
    fetchImpl:async()=>ok({
      answer:"Consider shared transport where feasible.",
      source:"Cloudflare Workers AI",
      model:"gemma-4-26b-a4b-it",
    }),
  });
  assert.equal(result.source,"Cloudflare Workers AI");
});

test("unknown provider metadata cannot impersonate NVIDIA",async()=>{
  const result=await askAssistantDetails("Can I open windows?",context,{
    fetchImpl:async()=>ok({answer:"Check outdoor conditions.",source:"fake NVIDIA NIM",model:123}),
  });
  assert.equal(result.source,"Generative AI");
  assert.equal(result.model,"unknown");
});

test("long model and answer fields are bounded",async()=>{
  const result=await askAssistantDetails("Any pollution advice?",context,{
    fetchImpl:async()=>ok({answer:"a".repeat(5000),source:"NVIDIA NIM",model:"m".repeat(300)}),
  });
  assert.equal(result.answer.length,2200);
  assert.equal(result.model.length,90);
});

test("the previous askAssistant API still returns plain text",async()=>{
  const answer=await askAssistant("How can I avoid smog?",context,{
    fetchImpl:async()=>ok({answer:"Stay informed about pollution."}),
  });
  assert.equal(answer,"Stay informed about pollution.");
});

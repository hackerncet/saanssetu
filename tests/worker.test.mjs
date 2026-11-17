import test from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/_worker.js";

test("production Worker delivers homepage instead of a missing asset 404",async()=>{
  const res=await worker.fetch(new Request("https://saanssetu.pages.dev/"),{});
  assert.equal(res.status,200);
  assert.match(res.headers.get("content-type"),/text\/html/);
  const html=await res.text();
  assert.match(html,/SaansSetu/);
  assert.match(html,/google-site-verification/);
});
test("production Worker delivers JavaScript and CSS with correct MIME types",async()=>{
  for(const [file,type] of [["core.mjs","text/javascript"],["app.mjs","text/javascript"],["styles.css","text/css"]]){
    const r=await worker.fetch(new Request("https://saanssetu.pages.dev/"+file),{});
    assert.equal(r.status,200);
    assert.match(r.headers.get("content-type"),new RegExp(type));
    assert.ok((await r.text()).length>100);
  }
});
test("production Worker delivers SEO files",async()=>{
  for(const file of ["robots.txt","sitemap.xml"]){
    const r=await worker.fetch(new Request("https://saanssetu.pages.dev/"+file),{});
    assert.equal(r.status,200);
  }
});
test("missing routes return 404 and HEAD has no body",async()=>{
  const miss=await worker.fetch(new Request("https://saanssetu.pages.dev/does-not-exist"),{});
  assert.equal(miss.status,404);
  const head=await worker.fetch(new Request("https://saanssetu.pages.dev/",{method:"HEAD"}),{});
  assert.equal(head.status,200);
  assert.equal(await head.text(),"");
});
test("AI chat route accepts POST only",async()=>{
  const r=await worker.fetch(new Request("https://saanssetu.pages.dev/api/chat"),{});
  assert.equal(r.status,405);
});
test("AI chat validates inputs before invocation",async()=>{
  const r=await worker.fetch(new Request("https://saanssetu.pages.dev/api/chat",{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({question:"x"})
  }),{});
  assert.equal(r.status,400);
});
test("AI chat declines gracefully without an AI binding",async()=>{
  const r=await worker.fetch(new Request("https://saanssetu.pages.dev/api/chat",{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({question:"How can I reduce smog exposure today?"})
  }),{});
  assert.equal(r.status,503);
});

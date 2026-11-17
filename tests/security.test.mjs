import test from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/_worker.js";
import {category,comparison,guidance,validatedCity,validForecast} from "../core.mjs";

const ENDPOINT="https://saanssetu.pages.dev/api/chat";
const req=(body,headers={"content-type":"application/json"})=>new Request(ENDPOINT,{method:"POST",headers,body:typeof body==="string"?body:JSON.stringify(body)});

test("air-quality category rejects invalid and missing readings",()=>{
 assert.equal(category(-1).level,"unknown");
 assert.equal(category(501).level,"unknown");
 assert.equal(category(NaN).level,"unknown");
});
test("particle concentrations reject negatives instead of reporting zero",()=>{
 const forecast=validForecast({current:{us_aqi:125,pm2_5:-12,pm10:-1}});
 assert.equal(forecast.pm25,null);assert.equal(forecast.pm10,null);
});
test("geocoder validates global city locations",()=>{
 assert.deepEqual(validatedCity({name:"London",country:"United Kingdom",latitude:51.5,longitude:-0.12}),{
  name:"London",country:"United Kingdom",lat:51.5,lon:-0.12
 });
 assert.equal(validatedCity({name:"Malicious",latitude:123,longitude:10}),null);
 assert.equal(validatedCity({name:"Bad",latitude:0,longitude:Infinity}),null);
 assert.equal(validatedCity({name:"",latitude:0,longitude:0}),null);
});
test("never accept unsafe cross-site chat requests",async()=>{
 const r=await worker.fetch(req({question:"What is AQI?"},{"content-type":"application/json","origin":"https://evil.example"}),{});
 assert.equal(r.status,403);
});
test("require JSON content type before reading body",async()=>{
 const r=await worker.fetch(req('{"question":"Hello"}',{"content-type":"text/plain"}),{});
 assert.equal(r.status,415);
});
test("reject a streaming payload beyond the configured byte limit",async()=>{
 const r=await worker.fetch(req({question:"x".repeat(5000)}),{});
 assert.equal(r.status,413);
});
test("reject forged cross-site browser fetches",async()=>{
 const r=await worker.fetch(req({question:"What AQI is safe?"},{"content-type":"application/json","sec-fetch-site":"cross-site"}),{});
 assert.equal(r.status,403);
});
test("successful model request passes bounded data and returns sanitized response envelope",async()=>{
 const mock={AI:{async run(model,params){
  assert.match(model,/gemma-4/);
  assert.equal(params.messages.length,2);
  assert.equal(params.max_tokens,450);assert.equal(params.chat_template_kwargs.enable_thinking,false);
  return {choices:[{message:{content:"Consider indoor activities and check official local alerts."}}]};
 }}};
 const r=await worker.fetch(req({question:"How should we plan around smog?",city:"Delhi",aqi:168,profiles:{children:true}}),mock);
 assert.equal(r.status,200);
 assert.equal(r.headers.get("cache-control"),"no-store");
 const parsed=await r.json();assert.match(parsed.answer,/indoor activities/);
});
test("requests without model binding fail explicitly without leaking internals",async()=>{
 const r=await worker.fetch(req({question:"Any advice?"}),{});
 assert.equal(r.status,503);
 assert.deepEqual(Object.keys(await r.json()),["error"]);
});

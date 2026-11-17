import test from "node:test";
import assert from "node:assert/strict";

import {
  AQI_API,
  forecastURL,
  fetchCityForecast,
  searchCities,
} from "../src/services/api.mjs";
import { trendSeries } from "../src/ui/chart.mjs";
import { askAssistant, fallbackAnswer } from "../src/services/assistant.mjs";

const delhi = {name:"Delhi",country:"India",lat:28.6139,lon:77.2090};
const jsonResponse = (data, status=200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json" },
});

test("forecast URL is parameterized, validated and set to UTC", () => {
  const url=forecastURL(delhi);
  assert.equal(url.origin,new URL(AQI_API).origin);
  assert.equal(url.searchParams.get("timezone"),"UTC");
  assert.equal(url.searchParams.get("forecast_days"),"2");
  assert.throws(()=>forecastURL({...delhi,lat:91}),/Invalid/);
  assert.throws(()=>forecastURL({...delhi,lon:Infinity}),/Invalid/);
});

test("forecast service accepts validated response and forwards abort signal", async () => {
  const controller = new AbortController();
  const forecast = await fetchCityForecast(delhi, {
    signal: controller.signal,
    fetchImpl: async (url,options)=>{
      assert.match(url,/air-quality/);
      assert.equal(options.signal,controller.signal);
      return jsonResponse({current:{us_aqi:117,pm2_5:45,pm10:56},hourly:{time:[],us_aqi:[]}});
    },
  });
  assert.equal(forecast.aqi,117);
  assert.equal(forecast.pm25,45);
});

test("forecast service rejects malformed or non-200 responses", async () => {
  await assert.rejects(()=>fetchCityForecast(delhi,{fetchImpl:async()=>jsonResponse({},500)}),/unavailable/);
  await assert.rejects(()=>fetchCityForecast(delhi,{fetchImpl:async()=>jsonResponse({current:{us_aqi:900}})}),/invalid/);
  await assert.rejects(()=>fetchCityForecast(delhi,{fetchImpl:async()=>new Response("oops",{headers:{"content-type":"text/html"}})}),/format/);
});

test("geocoding rejects suspicious input and validates returned locations", async () => {
  await assert.rejects(()=>searchCities("ab",{fetchImpl:async()=>jsonResponse({})}),/3–80/);
  const cities=await searchCities("Bengaluru",{
    fetchImpl:async (url)=>{
      assert.match(url,/Bengaluru/);
      return jsonResponse({results:[
        {name:"Bengaluru",country:"India",latitude:12.9716,longitude:77.5946},
        {name:"out-of-range",country:"Neverland",latitude:190,longitude:0},
      ]});
    },
  });
  assert.equal(cities.length,1);
  assert.equal(cities[0].name,"Bengaluru");
});

test("chart series rejects impossible AQI and limits plot points", () => {
  const now = Date.UTC(2026,10,17,10);
  const hours=Array.from({length:40},(_,i)=>new Date(now+i*3600000).toISOString().slice(0,16));
  const values=Array.from({length:40},(_,i)=>i===0?-2:100+i);
  const chart=trendSeries({hours,values},now);
  assert.equal(chart.length,24);
  assert.ok(chart.every(e=>e.value>=0&&e.value<=500));
  assert.equal(chart[0].value,101);
  assert.deepEqual(trendSeries(null,now),[]);
});

test("assistant validates user question and accepted model response", async () => {
  await assert.rejects(()=>askAssistant("a",{city:"Delhi",aqi:123,profiles:{}}),/2 and 500/);
  const answer=await askAssistant("How should my family plan today?",{
    city:"Delhi",aqi:132,profiles:{children:true}
  },{fetchImpl:async (_url,options)=>{
    assert.equal(options.method,"POST");
    const data=JSON.parse(options.body);
    assert.equal(data.aqi,132);
    assert.equal(data.profiles.children,true);
    return jsonResponse({answer:"Plan shorter outdoor trips and check local advice."});
  }});
  assert.match(answer,/outdoor trips/);
});

test("assistant fails closed for empty data and failing AI service", async () => {
  const context={city:"Delhi",aqi:null,profiles:{}};
  await assert.rejects(()=>askAssistant("A question",context,{fetchImpl:async()=>jsonResponse({},503)}),/unavailable/);
  await assert.rejects(()=>askAssistant("A question",context,{fetchImpl:async()=>jsonResponse({answer:"   "})}),/Invalid/);
});

test("fallback answers are explicit and avoid pretending to use GenAI", () => {
  const profile={children:true,elderly:false,sensitive:false,commute:"walk"};
  const indoor=fallbackAnswer("How can I filter home air?",null,profile);
  assert.match(indoor,/Rule-based guidance/);
  assert.match(indoor,/Forecast unavailable|Avoid smoking/);
  const travel=fallbackAnswer("Should I cycle?",188,profile);
  assert.match(travel,/Avoid prolonged walking/);
});

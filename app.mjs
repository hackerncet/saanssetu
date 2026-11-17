import {CITIES,category,comparison,guidance,safeAQI,validForecast,validatedCity} from './core.mjs';
const $=id=>document.getElementById(id);
const state={city:CITIES[0],forecast:null,profile:{children:false,elderly:false,sensitive:false},commute:"public"};
const AI_API_URL="/api/chat";
const cityRegistry=[...CITIES];
let forecastController=null;
let forecastSequence=0;
function message(text,own=false){const el=document.createElement("div");el.className="bubble"+(own?" mine":"");el.textContent=text;$("chat-log").append(el);$("chat-log").scrollTop=$("chat-log").scrollHeight;return el;}
function setText(id,text){$(id).textContent=text;}
function fmt(n,d=1){return typeof n==="number"&&Number.isFinite(n)?n.toFixed(d):"—";}
function plan(){const v=state.forecast?.aqi??null,g=guidance(v,{...state.profile,commute:state.commute});setText("advice-outdoor",g.outdoor);setText("advice-indoor",g.indoor);setText("advice-family",g.routine);setText("advice-travel",g.travel);}
function impact(){const c=comparison(Number($("distance").value),Number($("passengers").value));setText("km-value",c.distance+" km");setText("saved",fmt(c.walkSavedKg,2)+" kg CO₂");setText("car-emissions",fmt(c.carKg,2)+" kg");setText("bus-emissions",fmt(c.busKg,2)+" kg");$("bus-bar").style.width=(c.carKg?Math.min(100,c.busKg/c.carKg*100):0)+"%";}
function draw(data){
 const el=$("trend");const entries=[];
 if(data&&data.hours.length&&data.values.length){
  const start=Date.now()-60*60*1000;
  for(let i=0;i<Math.min(data.hours.length,data.values.length);i++){
   const t=Date.parse(data.hours[i]+"Z");const value=safeAQI(data.values[i]);
   if(Number.isFinite(t)&&t>=start&&value!==null)entries.push({t,value});
   if(entries.length>=24)break;
  }
 }
 el.replaceChildren();
 if(entries.length<2){const t=document.createElementNS("http://www.w3.org/2000/svg","text");t.setAttribute("x",20);t.setAttribute("y",110);t.textContent="Trend data is temporarily unavailable";el.append(t);setText("trend-summary","No validated hourly forecast currently available.");el.setAttribute("aria-label","Hourly trend unavailable.");return;}
 const ns="http://www.w3.org/2000/svg";const create=(tag,attrs={})=>{const x=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x;};
 const values=entries.map(e=>e.value),min=Math.max(0,Math.floor(Math.min(...values)/25)*25-10),max=Math.max(min+50,Math.ceil(Math.max(...values)/25)*25+10);
 const x=i=>38+i*592/(entries.length-1),y=v=>183-(v-min)/(max-min)*146;
 for(let i=0;i<4;i++){const yy=38+i*48.33;el.append(create("line",{x1:38,x2:635,y1:yy,y2:yy,class:"gridline"}));const txt=create("text",{x:2,y:yy+4});txt.textContent=Math.round(max-(max-min)*(yy-38)/145);el.append(txt);}
 const path=entries.map((e,i)=>(i?"L":"M")+x(i).toFixed(1)+","+y(e.value).toFixed(1)).join(" ");
 const defs=create("defs"),grad=create("linearGradient",{id:"area",x1:0,y1:0,x2:0,y2:1});for(const [offset,opacity] of [["0%","0.28"],["100%","0"]])grad.append(create("stop",{offset,"stop-color":"#8ff6bd","stop-opacity":opacity}));defs.append(grad);el.append(defs);
 el.append(create("path",{d:path+" L "+x(entries.length-1)+" 190 L 38 190 Z",class:"area"}),create("path",{d:path,class:"line"}));
 for(const i of [0,Math.floor((entries.length-1)/2),entries.length-1]){const txt=create("text",{x:x(i),y:209,"text-anchor":i===0?"start":i===entries.length-1?"end":"middle"});txt.textContent=new Date(entries[i].t).toLocaleTimeString("en-IN",{hour:"numeric",timeZone:"UTC"});el.append(txt);}
 const lo=Math.min(...values),hi=Math.max(...values);const summary="Next "+entries.length+" forecast hours: lowest US AQI "+lo+", highest "+hi+". This is a model forecast, not a direct sensor reading.";setText("trend-summary",summary);el.setAttribute("aria-label",summary);
}
async function refresh(){
 const sequence=++forecastSequence;
 if(forecastController)forecastController.abort();
 const controller=new AbortController();
 forecastController=controller;
 const btn=$("refresh");btn.disabled=true;setText("data-status","● Fetching forecast");setText("data-note","Retrieving modelled city forecast from Open-Meteo / CAMS…");
 try{
  const url=new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.searchParams.set("latitude",String(state.city.lat));url.searchParams.set("longitude",String(state.city.lon));
  url.searchParams.set("current","us_aqi,pm2_5,pm10");url.searchParams.set("hourly","us_aqi");url.searchParams.set("forecast_days","2");url.searchParams.set("timezone","UTC");
  const timeout=setTimeout(()=>controller.abort(),10000);
  let response;try{response=await fetch(url,{signal:controller.signal,headers:{Accept:"application/json"}});}finally{clearTimeout(timeout);}
  if(sequence!==forecastSequence)return;
  if(!response.ok)throw new Error("Forecast endpoint HTTP "+response.status);
  const payload=await response.json();if(sequence!==forecastSequence)return;
  const parsed=validForecast(payload);if(!parsed)throw new Error("Forecast data invalid or unavailable");
  state.forecast=parsed;const cat=category(parsed.aqi);
  setText("aqi",String(parsed.aqi));$("aqi").append(document.createTextNode(" "));const small=document.createElement("small");small.textContent="US AQI";$("aqi").append(small);
  setText("pm25",fmt(parsed.pm25));const p25=document.createElement("small");p25.textContent="µg/m³";$("pm25").append(p25);
  setText("pm10",fmt(parsed.pm10));const p10=document.createElement("small");p10.textContent="µg/m³";$("pm10").append(p10);
  setText("aqi-label",cat.label);setText("outlook",parsed.aqi>=151?"Limit outdoor time":parsed.aqi>=101?"Take precautions":parsed.aqi>=51?"Stay aware":"Breathe easier");
  setText("outlook-detail","Based on "+state.city.name+" forecast");
  setText("risk-title",cat.label);setText("risk-description",cat.description);setText("risk-value",String(parsed.aqi));$("risk-ring").style.setProperty("--progress",Math.max(3,100-Math.min(100,parsed.aqi/3))+"%");
  setText("data-status","● Forecast loaded");setText("data-note","Model forecast from Open-Meteo / CAMS for "+state.city.name+" · "+(parsed.time?parsed.time.replace("T"," ")+" UTC":"current period")+" · Not a regulatory monitor.");
  draw(parsed);
 }catch(error){
  if(sequence!==forecastSequence)return;
  state.forecast=null;for(const id of ["aqi","pm25","pm10","risk-value"])setText(id,"—");setText("outlook","Unavailable");setText("outlook-detail","No validated city data");setText("aqi-label","Not available");setText("risk-title","Data unavailable");setText("risk-description","Use official local alerts for time-sensitive decisions.");setText("data-status","● Forecast offline");
  setText("data-note","Could not load live forecast ("+(error?.name==="AbortError"?"request timed out":"network or service error")+"). No AQI readings are being invented.");draw(null);
 }finally{if(sequence===forecastSequence){btn.disabled=false;forecastController=null;plan();}}
}
function fallback(q){const v=state.forecast?.aqi??null,g=guidance(v,{...state.profile,commute:state.commute});const s=q.toLowerCase();if(/indoor|home|window|filter|purifier|cooking|room/.test(s))return g.indoor+" Avoid ozone generators; improve filtration rather than relying on houseplants to remove pollution. Guidance mode: no AI response was available.";
 if(/child|school|elder|parent|asthma|family|breath/.test(s))return g.routine+" If someone experiences severe breathing difficulty, seek urgent medical care. Guidance mode: no AI response was available.";
 if(/bus|drive|car|commute|walk|cycle|transport|travel/.test(s))return g.travel+" Check the air before choosing outdoor active travel. Guidance mode: no AI response was available.";
 return g.outdoor+" "+g.indoor+" Guidance mode: rule-based suggestions because the generative service is unavailable.";}
async function chatSubmit(e){e.preventDefault();const input=$("question"),q=input.value.trim();if(!q)return;input.value="";message(q,true);$("ask-button").disabled=true;const loading=message("Thinking about your question…");try{
 const res=await fetch(AI_API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:q,city:state.city.name,aqi:state.forecast?.aqi??null,profiles:state.profile})});
 if(!res.ok)throw Error("AI service unavailable");
 const body=await res.json();if(typeof body.answer!=="string"||!body.answer.trim())throw Error("Empty answer");
 loading.textContent=body.answer.slice(0,4000);setText("ai-mode","Generative AI");setText("chat-note","AI responses can be inaccurate. Check public-health guidance before acting.");
 }catch{loading.textContent=fallback(q);setText("ai-mode","Guidance mode");setText("chat-note","AI endpoint unavailable. Showing explicitly labelled rule-based safety guidance.");}finally{$("ask-button").disabled=false;input.focus();}}
async function findCity(e){
 e.preventDefault();
 const q=$("city-query").value.trim();
 const button=$("city-search-button"),status=$("city-search-status");
 if(q.length<3){status.textContent="Enter at least three characters to find a city.";return;}
 button.disabled=true;status.textContent="Searching cities...";
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),8000);
 try{
  const url=new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name",q);url.searchParams.set("count","5");url.searchParams.set("language","en");url.searchParams.set("format","json");
  const response=await fetch(url,{signal:controller.signal,headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("Geocoding unavailable");
  const data=await response.json();
  const city=Array.isArray(data.results)?data.results.map(validatedCity).find(Boolean):null;
  if(!city){status.textContent="No matching city found. Try a nearby larger city.";return;}
  let at=cityRegistry.findIndex(x=>x.name===city.name&&x.country===city.country&&Math.abs(x.lat-city.lat)<0.1);
  if(at<0){
   at=cityRegistry.push(city)-1;
   const option=document.createElement("option");option.value=String(at);
   option.textContent=city.name+", "+city.country;$("city").append(option);
  }
  $("city").value=String(at);state.city=cityRegistry[at];status.textContent="Showing air-quality forecast for "+city.name+", "+city.country;
  refresh();
 }catch{status.textContent="Could not search cities. Check the connection and try again.";}
 finally{clearTimeout(timeout);button.disabled=false;}
}
function init(){
 for(const city of cityRegistry){const option=document.createElement("option");option.value=String(cityRegistry.indexOf(city));option.textContent=city.name+", "+city.country;$("city").append(option);}
 $("city").addEventListener("change",e=>{state.city=cityRegistry[Number(e.target.value)]||CITIES[0];refresh();});
 $("city-search-form").addEventListener("submit",findCity);
 $("refresh").addEventListener("click",refresh);$("distance").addEventListener("input",impact);$("passengers").addEventListener("change",impact);
 $("commute").addEventListener("change",e=>{state.commute=e.target.value;plan();});
 $("profiles").addEventListener("click",e=>{const btn=e.target.closest("button[data-profile]");if(!btn)return;const key=btn.dataset.profile;state.profile[key]=!state.profile[key];btn.setAttribute("aria-pressed",String(state.profile[key]));plan();});
 $("chat-form").addEventListener("submit",chatSubmit);setText("year",new Date().getFullYear());
 plan();impact();refresh();
 const navLinks=[...document.querySelectorAll(".nav a")];const observer=new IntersectionObserver(items=>{const shown=items.filter(x=>x.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(shown)for(const a of navLinks)a.classList.toggle("active",a.getAttribute("href")==="#"+shown.target.id);},{rootMargin:"-20% 0px -60% 0px"});for(const section of document.querySelectorAll("main section[id]"))observer.observe(section);
}
init();

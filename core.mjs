
export const CITIES=[
 {name:"Delhi",country:"India",lat:28.6139,lon:77.2090},
 {name:"Bengaluru",country:"India",lat:12.9716,lon:77.5946},
 {name:"Hyderabad",country:"India",lat:17.3850,lon:78.4867},
 {name:"Mumbai",country:"India",lat:19.0760,lon:72.8777},
 {name:"Kolkata",country:"India",lat:22.5726,lon:88.3639},
 {name:"Chennai",country:"India",lat:13.0827,lon:80.2707},
 {name:"Pune",country:"India",lat:18.5204,lon:73.8567},
 {name:"Chandigarh",country:"India",lat:30.7333,lon:76.7794}
];
export function finite(value){return typeof value==="number"&&Number.isFinite(value)}
export function safeAQI(n){return finite(n)&&n>=0&&n<=500?Math.round(n):null}
export function category(aqi){
 if(safeAQI(aqi)===null)return {label:"Unavailable",level:"unknown",description:"No validated forecast is available."};
 if(aqi<=50)return {label:"Good",level:"good",description:"Air quality is generally satisfactory."};
 if(aqi<=100)return {label:"Moderate",level:"moderate",description:"Unusually sensitive people may prefer reduced prolonged outdoor exertion."};
 if(aqi<=150)return {label:"Unhealthy for sensitive groups",level:"sensitive",description:"Children, older adults and people with heart or lung conditions should reduce prolonged outdoor exertion."};
 if(aqi<=200)return {label:"Unhealthy",level:"unhealthy",description:"Everyone should limit prolonged outdoor exertion; sensitive groups should avoid it."};
 if(aqi<=300)return {label:"Very unhealthy",level:"very",description:"Avoid prolonged outdoor activities and follow local health alerts."};
 return {label:"Hazardous",level:"hazardous",description:"Avoid outdoor exertion; follow local emergency guidance."};
}
export function comparison(km,passengers=1){
 const rawDistance=Number(km),rawPassengers=Number(passengers);
 const distance=Number.isFinite(rawDistance)?Math.max(0,Math.min(200,rawDistance)):0;
 const n=Number.isFinite(rawPassengers)?Math.max(1,Math.min(8,Math.round(rawPassengers))):1;
 const car=distance*0.19, bus=distance*n*0.07;
 return {distance,passengers:n,carKg:+car.toFixed(2),busKg:+bus.toFixed(2),walkKg:0,busSavedKg:+Math.max(0,car-bus).toFixed(2),walkSavedKg:+car.toFixed(2)};
}
export function guidance(aqi,{children=false,elderly=false,sensitive=false,commute="public"}={}){
 const v=safeAQI(aqi),risk=v===null?-1:v<=50?0:v<=100?1:v<=150?2:v<=200?3:4;
 const vulnerable=Boolean(children||elderly||sensitive);
 const outdoor=risk===-1?"Forecast unavailable. Check your local official air-quality alert before planning extended outdoor activity.":risk>=4?"Choose indoor activities today and monitor official advisories.":risk>=3?"Avoid strenuous outdoor exercise; move errands indoors where possible.":risk>=2?"Shorten time outside and avoid heavy exercise during polluted hours.":risk===1?"Keep longer outdoor activity flexible; sensitive family members may need breaks.":"Outdoor activity is generally suitable; stay alert for changing conditions.";
 const indoor=risk===-1?"Avoid smoking, incense and burning indoors; use suitable filtration if available, and check outdoor conditions before ventilating.":risk>=2?"Close windows during pollution peaks; use a properly sized HEPA air cleaner if available, and ventilate when outdoor air improves.":"Ventilate when outdoor conditions are favorable; avoid smoking, incense and unnecessary indoor burning.";
 const routine=vulnerable&&risk===-1?"Check official local alerts before planning activities for children, older adults and people with respiratory conditions.":vulnerable&&risk>=2?"Give children, older adults and people with breathing conditions priority for lower-exposure travel, indoor activities and prescribed care.":"Plan errands together and avoid unnecessary idling or extra trips.";
 const travel=commute==="car"?"Combine trips, avoid engine idling and consider public transit when feasible.":commute==="walk"&&risk>=2?"Avoid prolonged walking or cycling during high-pollution conditions; consider a lower-exposure transport option.":"Use public transport, shared rides or walking/cycling when outdoor conditions make it sensible.";
 return {outdoor,indoor,routine,travel,risk,vulnerable};
}
export function validForecast(payload){
 const x=payload?.current;
 if(!x||safeAQI(x.us_aqi)===null)return null;
 if(typeof x.time==="string"){
   const observed=Date.parse(x.time.endsWith("Z")?x.time:x.time+"Z");
   if(!Number.isFinite(observed)||Math.abs(Date.now()-observed)>18*60*60*1000)return null;
 }
 return {aqi:safeAQI(x.us_aqi),pm25:finite(x.pm2_5)&&x.pm2_5>=0?x.pm2_5:null,pm10:finite(x.pm10)&&x.pm10>=0?x.pm10:null,time:typeof x.time==="string"?x.time:null,hours:Array.isArray(payload.hourly?.time)?payload.hourly.time:[],values:Array.isArray(payload.hourly?.us_aqi)?payload.hourly.us_aqi:[]};
}

/**
 * Validate untrusted geocoding service results before they become locations.
 * No precise geolocation or user accounts are required.
 */
export function validatedCity(result){
 if(!result||typeof result.name!=="string"||result.name.trim().length<2||
   result.name.length>80||!finite(result.latitude)||!finite(result.longitude)||
   Math.abs(result.latitude)>90||Math.abs(result.longitude)>180)return null;
 const clean=x=>typeof x==="string"?x.replace(/[<>\u0000-\u001f]/g,"").slice(0,80).trim():"";
 return {name:clean(result.name),country:clean(result.country)||"Unknown",lat:result.latitude,lon:result.longitude};
}

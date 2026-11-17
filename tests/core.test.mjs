import test from 'node:test';import assert from 'node:assert/strict';import {category,comparison,guidance,safeAQI,validForecast} from '../core.mjs';
test('AQI category boundary semantics',()=>{assert.equal(category(50).level,'good');assert.equal(category(51).level,'moderate');assert.equal(category(100).level,'moderate');assert.equal(category(101).level,'sensitive');assert.equal(category(150).level,'sensitive');assert.equal(category(151).level,'unhealthy');assert.equal(category(201).level,'very');assert.equal(category(301).level,'hazardous');});
test('AQI rejects missing values and clamps outliers',()=>{assert.equal(safeAQI(null),null);assert.equal(safeAQI(NaN),null);assert.equal(safeAQI(-4),null);assert.equal(safeAQI(900),null)});
test('emission estimate positive and stable',()=>{assert.deepEqual(comparison(10),{distance:10,passengers:1,carKg:1.9,busKg:0.7,walkKg:0,busSavedKg:1.2,walkSavedKg:1.9})});
test('bus savings clamp at zero for many passengers',()=>{assert.equal(comparison(10,8).busSavedKg,0)});
test('distance cannot be negative or unbounded',()=>{assert.equal(comparison(-3).distance,0);assert.equal(comparison(10000).distance,200)});
test('sensitive household receives tailored safety copy',()=>{assert.match(guidance(175,{children:true}).routine,/children/);assert.match(guidance(175,{sensitive:true}).outdoor,/Avoid/)});
test('validated forecasts do not fabricate missing data',()=>{assert.equal(validForecast({current:{us_aqi:null}}),null);assert.deepEqual(validForecast({current:{us_aqi:82,pm2_5:33},hourly:{time:[],us_aqi:[]}}).aqi,82)});

test('nonfinite travel inputs do not fabricate journeys',()=>{
 assert.equal(comparison(Infinity).distance,0);
 assert.equal(comparison(NaN).distance,0);
 assert.equal(comparison(10,Infinity).passengers,1);
});
test('missing forecasts do not silently assume elevated AQI',()=>{
 const g=guidance(null,{children:true});
 assert.equal(g.risk,-1);
 assert.match(g.outdoor,/Forecast unavailable/);
 assert.match(g.routine,/official local alerts/);
});
test('walking advice adapts to unsafe air',()=>{
 assert.match(guidance(175,{commute:'walk'}).travel,/Avoid prolonged walking/);
});
test('expired and invalid forecasts cannot be presented as live readings',()=>{
 const stale=new Date(Date.now()-25*3600*1000).toISOString().slice(0,16);
 assert.equal(validForecast({current:{us_aqi:50,time:stale}}),null);
 assert.equal(validForecast({current:{us_aqi:80,time:'not-a-date'}}),null);
 assert.equal(validForecast({current:{us_aqi:-10}}),null);
 assert.equal(validForecast({current:{us_aqi:900}}),null);
});

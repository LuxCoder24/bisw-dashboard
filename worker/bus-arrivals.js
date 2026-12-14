// Cloudflare Worker for the dashboard's bus arrivals (bisw-bus-arrivals).
// Deploy: paste this file into the Worker in the Cloudflare dashboard. Keep WMATA_API_KEY as a Secret.
// This relay serves only this dashboard's four stops, not arbitrary API requests.
//
// Dec 2026: WMATA's real-time predictions endpoint (NextBusService jPredictions) started returning
// HTTP 500 for every stop after WMATA's Dec 9 bus data change. When it fails, this Worker estimates
// arrivals from the stop's timetable (Bus.svc jStopSchedule) shifted by how late each bus is running
// (Bus.svc jBusPositions). Those predictions carry estimated:true so the display can say so.
const ORIGIN='https://luxcoder24.github.io';
const STOPS=[
  {id:'1001637',name:'Wisconsin Av NW+34 St NW'},
  {id:'1001645',name:'Wisconsin Av NW+34 St NW'},
  {id:'1001706',name:'Wisconsin Av NW+35 St NW'},
  {id:'1001699',name:'Wisconsin Av NW+35 St NW'},
];
const TZ='America/New_York';
const LOOKAHEAD_MIN=90;
const ERRORS={400:'WMATA rejected the stop request.',401:'WMATA rejected the subscription key. Check the WMATA_API_KEY secret.',403:'WMATA denied access. Check the subscription includes Real-Time Bus Predictions.',429:'WMATA request limit reached.'};

function json(body,status=200){
  return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':ORIGIN,'Vary':'Origin','X-Content-Type-Options':'nosniff'}});
}
function failedStop(stop,error,upstreamStatus){
  return {...stop,ok:false,updatedAt:null,predictions:[],error,...(upstreamStatus?{upstreamStatus}:{})};
}
// Customers see the base route name, so "D96v1" is shown as "D96".
function baseRoute(route){return String(route).replace(/v\d+$/i,'');}

async function wmata(path,params,key,timeoutMs=8000){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const url=new URL('https://api.wmata.com'+path);
    for(const [k,v] of Object.entries(params||{}))url.searchParams.set(k,v);
    const response=await fetch(url.href,{signal:controller.signal,redirect:'manual',headers:{api_key:key,Accept:'application/json'}});
    if(!response.ok)return {status:response.status};
    return {status:response.status,data:await response.json()};
  }finally{clearTimeout(timer);}
}

// Wall-clock parts of a moment in Eastern time.
function etParts(ms){
  const parts={};
  for(const p of new Intl.DateTimeFormat('en-US',{timeZone:TZ,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(ms)))parts[p.type]=p.value;
  return parts;
}
function etDate(ms){const p=etParts(ms);return `${p.year}-${p.month}-${p.day}`;}
// WMATA schedule times are Eastern wall-clock strings like 2026-12-14T15:04:00. Convert to epoch ms.
function etToEpoch(text){
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(String(text||''));
  if(!m)return NaN;
  const asUtc=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]);
  let guess=asUtc;
  for(let i=0;i<2;i++){const p=etParts(guess);const shown=Date.UTC(+p.year,p.month-1,+p.day,+p.hour,+p.minute,+p.second);guess+=asUtc-shown;}
  return guess;
}

async function stopSchedule(stopId,date,key,ctx){
  // Timetables change rarely, so keep each stop's day schedule for an hour to save API calls.
  const cache=caches.default,cacheKey=new Request(`https://bisw-bus-cache.invalid/schedule/v1/${stopId}/${date}`);
  const cached=await cache.match(cacheKey);
  if(cached)return cached.json();
  const result=await wmata('/Bus.svc/json/jStopSchedule',{StopID:stopId,Date:date},key);
  if(!result.data||!Array.isArray(result.data.ScheduleArrivals))throw Object.assign(new Error('schedule'),{upstreamStatus:result.status});
  const rows=result.data.ScheduleArrivals.map(a=>({time:a.ScheduleTime,route:a.RouteID,trip:String(a.TripID??''),headsign:a.TripHeadsign||a.TripDirectionText||''}));
  ctx?.waitUntil?.(cache.put(cacheKey,new Response(JSON.stringify(rows),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=3600'}})).catch(()=>{}));
  return rows;
}

async function busDeviations(key){
  // TripID -> minutes late (negative means early). Missing positions just means "use the timetable".
  try{
    const result=await wmata('/Bus.svc/json/jBusPositions',{},key);
    const map=new Map();
    for(const bus of result.data?.BusPositions||[])if(bus.TripID!=null&&Number.isFinite(Number(bus.Deviation)))map.set(String(bus.TripID),Number(bus.Deviation));
    return map;
  }catch{return new Map();}
}

async function estimateStop(stop,key,deviationsPromise,ctx,now=Date.now()){
  const days=[etDate(now)];
  if(+etParts(now).hour>=22)days.push(etDate(now+86400000));
  const [schedules,deviations]=await Promise.all([Promise.all(days.map(d=>stopSchedule(stop.id,d,key,ctx))),deviationsPromise]);
  const predictions=[],seen=new Set();
  for(const row of schedules.flat()){
    const at=etToEpoch(row.time);
    if(!Number.isFinite(at)||typeof row.route!=='string')continue;
    const live=deviations.has(row.trip);
    const minutes=Math.round((at+(live?deviations.get(row.trip):0)*60000-now)/60000);
    if(minutes<0||minutes>LOOKAHEAD_MIN)continue;
    const dedupe=row.trip+'|'+row.time;
    if(seen.has(dedupe))continue;seen.add(dedupe);
    predictions.push({route:baseRoute(row.route),destination:String(row.headsign),minutes,estimated:true,tracked:live});
  }
  predictions.sort((a,b)=>a.minutes-b.minutes);
  return {...stop,ok:true,updatedAt:now,predictions,source:'schedule'};
}

async function loadStop(stop,key,deviations,ctx){
  let stage='request',predictionStatus;
  try{
    const result=await wmata('/NextBusService.svc/json/jPredictions',{StopID:stop.id},key);
    predictionStatus=result.status;
    if(result.data&&Array.isArray(result.data.Predictions)){
      stage='response';
      const predictions=result.data.Predictions.filter(p=>typeof p.RouteID==='string'&&Number.isInteger(p.Minutes)&&p.Minutes>=0).map(p=>({route:baseRoute(p.RouteID),destination:String(p.DirectionText||''),minutes:p.Minutes})).sort((a,b)=>a.minutes-b.minutes);
      return {...stop,ok:true,updatedAt:Date.now(),predictions,source:'live',sourceStopName:typeof result.data.StopName==='string'?result.data.StopName:null};
    }
    // A rejected key or exhausted quota will fail the fallback too, so report it directly.
    if(result.status===401||result.status===403||result.status===429)return failedStop(stop,ERRORS[result.status],result.status);
  }catch(error){
    if(/header/i.test(error.message||''))return failedStop(stop,'The WMATA key could not be sent as an HTTP header. Re-enter the secret as the key only.');
  }
  // Live predictions failed (WMATA has been answering HTTP 500 since Dec 2026). Fall back to the timetable.
  try{
    return await estimateStop(stop,key,deviations(),ctx);
  }catch(error){
    let reason='WMATA live predictions and timetable both failed.';
    if(error.name==='AbortError')reason='WMATA request timed out.';
    // Use fixed descriptions only. Never expose exception text or key values.
    return failedStop(stop,reason,error.upstreamStatus||predictionStatus);
  }
}

export default {
  async fetch(request,env,ctx){
    const url=new URL(request.url),origin=request.headers.get('Origin');
    if(origin&&origin!==ORIGIN)return json({error:'Origin not allowed'},403);
    if(url.pathname!=='/arrivals'||url.search)return json({error:'Not found'},404);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Max-Age':'86400','Vary':'Origin'}});
    if(request.method!=='GET')return json({error:'Method not allowed'},405);
    if(!env.WMATA_API_KEY)return json({error:'Set the WMATA_API_KEY secret in Cloudflare.'},503);
    const key=String(env.WMATA_API_KEY).trim();
    if(!key||/[^\x21-\x7e]/.test(key)||/[\\"']/.test(key))return json({error:'Re-enter WMATA_API_KEY as the key only, without quotes, spaces or line breaks.'},503);
    const cache=caches.default,cacheKey=new Request(url.origin+'/__bisw_bus_cache_v2');
    const cached=await cache.match(cacheKey);
    if(cached){
      const body=await cached.json();
      if(body.stops?.every(stop=>stop.ok&&Date.now()-stop.updatedAt<30000))return json(body);
    }
    // Bus positions are shared by all four stops, so fetch them at most once per request.
    let positions;
    const deviations=()=>positions||(positions=busDeviations(key));
    const stops=await Promise.all(STOPS.map(stop=>loadStop(stop,key,deviations,ctx)));
    const body={stops};
    if(stops.every(stop=>stop.ok)){
      const stored=new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=30'}});
      ctx.waitUntil(cache.put(cacheKey,stored).catch(()=>{}));
    }
    return json(body);
  },
};

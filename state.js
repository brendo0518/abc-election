export const defaultState = {
  parties:[{name:'ALP',color:'#df1935',seats:0},{name:'L/NP',color:'#006cbd',seats:0},{name:'GRN',color:'#55a313',seats:0},{name:'ONP',color:'#df8315',seats:0},{name:'OTH',color:'#858585',seats:0}],
  target:45,headline:'COUNTING UNDERWAY IN ELECTION',
  ticker:'Counting continues as the first electorate results arrive',
  visible:false,showSeats:true,showHeadline:true,showTicker:true,showBrand:true,
  zone:'Australia/Perth',zoneLabel:'WA',interval:8,location:'MELBOURNE STUDIO',showLive:false
};
const txt=(v,f,max)=>typeof v==='string'?v.slice(0,max):f;
const int=(v,f,min,max)=>Number.isFinite(Number(v))&&v!==null&&v!==''?Math.max(min,Math.min(max,Math.round(Number(v)))):f;
export function normalise(raw){
  const s=raw&&typeof raw==='object'?raw:{};
  const source=s.parties && typeof s.parties==='object'?Object.values(s.parties):defaultState.parties;
  const parties=source.filter(x=>x&&typeof x==='object').slice(0,8).map(p=>({name:txt(p.name,'NEW',10),color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#858585',seats:int(p.seats,0,0,9999)}));
  const out={parties:parties.length?parties:defaultState.parties.map(p=>({...p})),target:int(s.target,45,1,9999),headline:txt(s.headline,defaultState.headline,180),ticker:txt(s.ticker,defaultState.ticker,3000),interval:int(s.interval,8,2,120),zone:txt(s.zone,defaultState.zone,100),zoneLabel:txt(s.zoneLabel,'WA',12),location:txt(s.location,defaultState.location,80)};
  for(const flag of ['visible','showSeats','showHeadline','showTicker','showBrand','showLive'])out[flag]=typeof s[flag]==='boolean'?s[flag]:defaultState[flag];
  try {new Intl.DateTimeFormat('en-AU',{timeZone:out.zone})} catch {out.zone='Australia/Perth'}
  return out;
}

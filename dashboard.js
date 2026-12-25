import {defaultState,normalise} from './state.js';
const $=id=>document.getElementById(id);
const fields=['headline','ticker','interval','target','zone','zoneLabel','showSeats','showHeadline','showTicker','showBrand','location'];
const dirty=new Set();
let authGeneration=0;
let cloud,connected=false,authorised=false,loaded=false,exists=false,busy=false,program=normalise(null);
const status=t=>{$('status').textContent=t};
function gates(){
  document.querySelectorAll('[data-write]').forEach(b=>b.disabled=!(authorised&&connected&&loaded&&!busy));
  $('connection').textContent=connected?'CONNECTED':'OFFLINE';
  $('connection').className='pill '+(connected?'good':'bad');
}
function addParty(p){
  let row=document.createElement('div');row.className='party';
  for(const [type,value,title] of [['text',p.name,'Party abbreviation'],['color',p.color,'Party colour'],['number',p.seats,'Seat count']]){
    let x=document.createElement('input');x.type=type;x.value=value;x.setAttribute('aria-label',title);
    if(type==='text')x.maxLength=10;
    if(type==='number'){x.min=0;x.max=9999;}
    x.addEventListener('input',()=>{dirty.add('parties');preview()});row.append(x);
  }
  const b=document.createElement('button');b.textContent='×';b.setAttribute('aria-label','Remove party');b.onclick=()=>{if($('parties').children.length>1){row.remove();dirty.add('parties');preview()}};row.append(b);$('parties').append(row);
}
function writeField(k,value){let el=$(k);if(el.type==='checkbox')el.checked=!!value;else el.value=value}
function hydrate(s,force=false){
  if(force)dirty.clear();
  for(const k of fields)if(!dirty.has(k))writeField(k,s[k]);
  if(!dirty.has('parties')){
    const existing=JSON.stringify(readParties());
    if(existing!==JSON.stringify(s.parties)){$('parties').replaceChildren();s.parties.forEach(addParty)}
  }
  preview();
}
function readParties(){return [...$('parties').children].map(d=>({name:d.children[0].value,color:d.children[1].value,seats:Number(d.children[2].value)}))}
function getDraft(){
  const raw={...program,parties:readParties()};
  for(const k of fields){let e=$(k);raw[k]=e.type==='checkbox'?e.checked:e.type==='number'?Number(e.value):e.value}
  return normalise(raw);
}
function preview(){if(!$('preview').contentWindow)return;$('preview').contentWindow.postMessage({type:'preview-state',state:{...getDraft(),visible:true,showLive:program.showLive||dirty.has('location')}},location.origin)}
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===$('preview').contentWindow&&e.data?.type==='preview-ready')preview()});
for(const k of fields)$(k).addEventListener('input',()=>{dirty.add(k);preview()});
$('addParty').onclick=()=>{if($('parties').children.length>=8)return status('Maximum eight parties.');addParty({name:'NEW',color:'#858585',seats:0});dirty.add('parties');preview()};
$('revert').onclick=()=>{if(dirty.size&&!confirm('Discard your local draft and reload the on-air data?'))return;hydrate(program,true);status('On-air data loaded.')};
$('previewBtn').onclick=preview;
$('outputURL').value=new URL('./overlay.html',location.href).href;
$('copyURL').onclick=async()=>{try{await navigator.clipboard.writeText($('outputURL').value);status('OBS URL copied.')}catch{$('outputURL').select();status('Copy the selected URL manually.')}};
async function send(patch,label,keys=[]){
  if(!authorised||!connected||!loaded||busy){status('Not connected or authorised. No graphics sent.');return}
  if(!exists)patch={...program,...patch};
  busy=true;gates();status('Sending…');
  try{
    await cloud.publish(patch);
    for(const k of keys)dirty.delete(k);
    status(label);hydrate(program);
  }catch(e){status('Not confirmed: '+e.message)}
  finally{busy=false;gates()}
}
$('take').onclick=()=>{
  // Only publish locally edited fields; do not overwrite unrelated live changes.
  if(!getDraft().parties.every(p=>p.name.trim()))return status('Each party needs an abbreviation.');
  try{new Intl.DateTimeFormat('en-AU',{timeZone:$('zone').value})}catch{return status('Invalid timezone. Use e.g. Australia/Perth.')}
  const d=getDraft(),keys=[...dirty].filter(k=>k!=='location'),patch={visible:true};
  for(const k of keys)patch[k]=d[k];
  send(patch,'Graphics updated.',keys);
};
$('clear').onclick=()=>send({visible:false,showLive:false},'All graphics cleared.');
$('hideSeats').onclick=()=>{writeField('showSeats',false);send({showSeats:false},'Seat counter hidden; headline expanded.',['showSeats'])};
$('showSeatsNow').onclick=()=>{writeField('showSeats',true);send({showSeats:true},'Seat counter shown.',['showSeats'])};
$('takeLive').onclick=()=>{let location=$('location').value.trim();if(!location)return status('Enter a location first.');send({location,showLive:true},'Live cross on air.',['location'])};
$('clearLive').onclick=()=>send({showLive:false},'Live cross cleared.');
hydrate(program,true);gates();
try{
  cloud=await import('./cloud.js');
  $('signin').disabled=false;$('loginStatus').textContent='Use your authorised operator account.';
  cloud.subscribeConnection(v=>{connected=v;gates()});
  cloud.subscribeProgram(raw=>{
    exists=!!raw;program=normalise(raw);loaded=true;
    hydrate(program);$('air').textContent=(program.visible||program.showLive)?'ON AIR':'OFF AIR';
    $('air').className='pill '+((program.visible||program.showLive)?'good':'');
    $('liveStatus').textContent=program.showLive?'ON AIR':'OFF AIR';gates();
  },e=>{loaded=false;gates();status('Cannot read program: '+e.message)});
  cloud.subscribeAuth(async user=>{
    const generation=++authGeneration;
    authorised=false;gates();$('workspace').hidden=true;$('login').hidden=false;$('signout').hidden=!user;$('account').textContent=user?.email||'';
    if(!user){$('loginStatus').textContent='Sign in with your operator account.';return;}
    try{const permitted=await cloud.isOperator(user.uid);if(generation!==authGeneration)return;authorised=permitted;if(!authorised){$('loginStatus').textContent='Account is not on the operator allowlist. Ask the project owner.';return}
      $('login').hidden=true;$('workspace').hidden=false;if(!$('program').getAttribute('src'))$('program').src='./overlay.html';hydrate(program,true);gates();
    }catch(e){if(generation!==authGeneration)return;$('loginStatus').textContent='Could not verify operator permissions: '+e.message}
  });
  $('loginForm').onsubmit=async e=>{e.preventDefault();$('signin').disabled=true;try{await cloud.signIn($('email').value,$('password').value);$('password').value=''}catch(err){$('loginStatus').textContent='Sign-in failed: '+err.message}finally{$('signin').disabled=false}};
  $('signout').onclick=()=>cloud.logout();
}catch(e){$('connection').textContent='SETUP REQUIRED';$('loginStatus').textContent=e.message;}

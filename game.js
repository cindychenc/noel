'use strict';
const $=id=>document.getElementById(id);
const W=1000,H=1000;
// Each key is an individually animated risograph cookie, arranged like the original photograph.
const cookies=[
 ['C5','Jam flower cookie',192,55,320,320,50,50,0],
 ['A','Crosshatch butter cookie',65,528,290,290,50,50,0],
 ['F','Palmier cookie',535,611,325,325,50,55,0],
 ['Bb','Almond cookie',50,301,244,244,50,50,0],
 ['D','Florentine house cookie',531,76,280,280,48,66,-7],
 ['E','Biscotti',751,282,180,400,52,50,6],
 ['C','Christmas cat cookie',255,322,486,324,50,68,0],
 ['G','Chocolate cookie',283,695,260,260,49,50,0]
];
const atlas={almond:[88,72,500,490],house:[666,82,488,468],biscotti:[219,650,229,565],chocolate:[641,680,500,510]};
const types=['jam','crosshatch','palmier','almond','house','biscotti','cat','chocolate'];
const frequencies={C:261.626,D:293.665,E:329.628,F:349.228,G:391.995,A:440,Bb:466.164,C5:523.251};
const spokenNote=note=>note==='C'?'lower C':note==='C5'?'higher C':note==='Bb'?'B-flat':note;
// We Wish You a Merry Christmas: the supplied 3/4 melody, transposed
// down a perfect fifth to fit the eight cookie pitches C4 through C5.
const phrases=[
 ['C',[1]], // upbeat: We
 ['F F G F E',[1,.5,.5,.5,.5]], ['D D D',[1,1,1]],
 ['G G A G F',[1,.5,.5,.5,.5]], ['E C C',[1,1,1]],
 ['A A Bb A G',[1,.5,.5,.5,.5]], ['F D C C',[1,1,.5,.5]],
 ['D G E',[1,1,1]], ['F C',[2,1]],
 ['F F F',[1,1,1]], ['E E',[2,1]], ['F E D',[1,1,1]], ['C G',[2,1]],
 ['A G G F',[1,.5,.5,1]], ['C5 C C C',[1,1,.5,.5]],
 ['D G E',[1,1,1]], ['F',[2]] // followed by a quarter rest
];
const beat=60/50, finaleBeat=60/100, hitWindow=.28, perfectWindow=.115;
let nextBeat=0;
const song=phrases.flatMap(([notes,beats])=>notes.split(' ').map((note,i)=>{
 const time=nextBeat*beat;nextBeat+=beats[i];return {note,time};
}));
// Short eighth-note intervals need correspondingly narrower timing windows.
song.forEach((n,i)=>{
 n.before=Math.min(hitWindow,i?(n.time-song[i-1].time)*.49:hitWindow);
 n.after=Math.min(hitWindow,i<song.length-1?(song[i+1].time-n.time)*.49:hitWindow);
});
const finaleSong=song.map(n=>({note:n.note,time:n.time/beat*finaleBeat}));
const finaleEndTime=(nextBeat+1)*finaleBeat; // final quarter rest
// The scored challenge ends on the first “Year”; “Good tidings” is finale-only.
const gameSong=song.slice(0,30);
const gameEndTime=gameSong.at(-1).time+.50; // brief resolution after the last playable note
const byNote=new Map(cookies.map((c,i)=>[c[0],{type:types[i],name:c[1]}]));
const keyEls=[];
let streak=0;
let audio=null, playing=false, finished=false, frame=0, startTime=0, countdownEndTime=0, cursor=0,hits=0,misses=0,perfect=0,notes=[],lastBeat=-Infinity,lastStatus='';
let performing=false,performanceFrame=0,performanceStart=0,performanceIndex=0,pausedAt=null,resumeOnVisible=false;
function cookieArt(type,w,h){
 const [sx,sy,sw,sh]=atlas[type]||[0,0,1,1];
 const art=document.createElement('span');art.className='art';art.setAttribute('aria-hidden','true');
 const fit=Math.min(w/sw,h/sh)*1.04;
 Object.assign(art.style,{width:sw*fit/w*100+'%',height:sh*fit/h*100+'%',backgroundSize:1254/sw*100+'% '+1254/sh*100+'%',backgroundPosition:sx/(1254-sw)*100+'% '+sy/(1254-sh)*100+'%'});
 if(type==='house')Object.assign(art.style,{width:'116%',height:'116%',backgroundImage:"url('florentine-house-flat.webp')",backgroundSize:'contain',backgroundPosition:'center'});
 if(type==='cat')Object.assign(art.style,{width:'104%',height:'104%',backgroundImage:"url('soft-cat-compact.webp')",backgroundSize:'contain',backgroundPosition:'center'});
 if(type==='palmier')Object.assign(art.style,{width:'100%',height:'100%',backgroundImage:"url('riso-palmier-warm-grain.webp')",backgroundSize:'contain',backgroundPosition:'center'});
 if(type==='jam'||type==='crosshatch')Object.assign(art.style,{width:'100%',height:'100%',backgroundImage:"url('soft-butter-cookies.webp')",backgroundSize:'200% 100%',backgroundPosition:type==='jam'?'100% 50%':'0% 50%'});
 return art;
}
cookies.forEach(([note,name,x,y,w,h,lx,ly,rotation=0],i)=>{
 let b=document.createElement('button');b.type='button';b.className='cookie';b.dataset.note=note;b.dataset.cookie=i;b.setAttribute('aria-label',name+', note '+spokenNote(note));
 Object.assign(b.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%',rotate:rotation+'deg'});
 const type=types[i];b.dataset.type=type;
 const liner=document.createElement('span');liner.className='cookie-liner';liner.setAttribute('aria-hidden','true');
 const [pw,ph]=type==='cat'?[1.12,1.18]:type==='palmier'?[1.11,1.04]:type==='biscotti'?[1.34,1.10]:[1.12,1.12];
 Object.assign(liner.style,{left:(x+w/2)/W*100+'%',top:(y+h/2)/H*100+'%',width:w*pw/W*100+'%',height:h*ph/H*100+'%',rotate:rotation+'deg'});
 $('keys').prepend(liner);
 b.append(cookieArt(type,w,h));
 const sparkle=document.createElement('span');sparkle.className='music-spark';sparkle.setAttribute('aria-hidden','true');sparkle.textContent='♪';b.append(sparkle);
 // Pointer-down is immediate on touch; click remains for keyboard/screen readers.
 if(window.PointerEvent)b.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary&&e.pointerType==='mouse')return;
  if(e.pointerType!=='mouse')e.preventDefault();
  const now=performance.now(),at=Math.abs(now-e.timeStamp)<1000?e.timeStamp:now;
  if(!unlocked||!audio||audio.state!=='running')ensureAudio(true);
  hit(b,at);
 },{passive:false});
 b.addEventListener('click',e=>{
  if(window.PointerEvent&&e.detail!==0)return;
  if(!unlocked||!audio||audio.state!=='running')ensureAudio(true);
  hit(b);
 });$('keys').append(b);keyEls.push(b);
});
// Unlock on a real gesture, not on a timer or the animation's first frame.
const audioNotes=Object.keys(frequencies);
const appleMobile=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let mediaAudio=null,mediaUnlocked=false,mediaUnlocking=false,mediaTimer=0,unlocked=false,pendingResume=false;
function ensureAudio(gesture=false){
 const needsWake=!audio||audio.state!=='running'||!unlocked;
 if(gesture){
  unlocked=true;
  // On browsers that expose audio sessions, music uses the playback category.
  try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch(e){}
 }
 if(!unlocked)return;
 try{
  const AC=window.AudioContext||window.webkitAudioContext;
  if(AC){
   if(!audio||audio.state==='closed')audio=new AC();
   if(audio.state!=='running'&&!pendingResume){
    pendingResume=true;
    audio.resume().catch(()=>{}).finally(()=>{pendingResume=false;});
   }
   if(gesture&&needsWake&&audio.state!=='closed'){
    const wake=audio.createBufferSource();wake.buffer=audio.createBuffer(1,1,22050);
    wake.connect(audio.destination);wake.start(0);
   }
  }
 }catch(e){}
 if(gesture&&!mediaUnlocked&&!mediaUnlocking){
  // A real, silent lead-in unlocks HTML media as a second playback route.
  if(!mediaAudio){mediaAudio=new Audio('cookie-keys.wav');mediaAudio.preload='auto';mediaAudio.playsInline=true;}
  mediaUnlocking=true;
  try{
   mediaAudio.currentTime=0;
   const p=mediaAudio.play();
   Promise.resolve(p).then(()=>{mediaUnlocked=true;mediaAudio.pause();}).catch(()=>{}).finally(()=>{mediaUnlocking=false;});
  }catch(e){mediaUnlocking=false;}
 }
}
function mediaNote(note){
 if(!mediaAudio||!mediaUnlocked)return;
 const i=note==='tick'?8:note==='accent'?9:audioNotes.indexOf(note);if(i<0)return;
 clearTimeout(mediaTimer);
 try{
  mediaAudio.pause();mediaAudio.currentTime=1+i;
  mediaAudio.play().catch(()=>{mediaUnlocked=false;});
  mediaTimer=setTimeout(()=>mediaAudio.pause(),note==='tick'||note==='accent'?110:690);
 }catch(e){}
}
function sound(note,matched=false){
 ensureAudio();
 // Older iOS browsers may silence Web Audio even while media playback works.
 if((appleMobile&&!navigator.audioSession&&mediaUnlocked)||!audio||audio.state!=='running'){
  mediaNote(note);return;
 }
 try{
  const now=audio.currentTime;
  [[1,.24,.72],[2.002,.065,.38],[3.005,.027,.22],[4.21,.012,.13]].forEach(([ratio,amp,decay])=>{
   const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=frequencies[note]*ratio;
   g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(amp,now+.013);g.gain.exponentialRampToValueAtTime(.0001,now+decay);
   o.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+decay+.02)
  });
  // A quiet, short pitched pop supports the melody without overpowering it.
  if(matched){
   const pop=audio.createOscillator(),g=audio.createGain();pop.type='sine';
   pop.frequency.setValueAtTime(250,now);pop.frequency.exponentialRampToValueAtTime(115,now+.035);
   g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(.055,now+.004);g.gain.exponentialRampToValueAtTime(.0001,now+.065);
   pop.connect(g);g.connect(audio.destination);pop.start(now);pop.stop(now+.07);
  }
 }catch(e){mediaNote(note);}
}
function tick(accent=false){
 if((appleMobile&&!navigator.audioSession&&mediaUnlocked)||!audio||audio.state!=='running'){if(!mediaAudio||mediaAudio.paused)mediaNote(accent?'accent':'tick');return;}
 try{const now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=accent?950:670;g.gain.setValueAtTime(.035,now);g.gain.exponentialRampToValueAtTime(.0001,now+.045);o.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+.05);}catch(e){}
}
let feedbackTimer=0;
function feedback(message,kind='',target=null){
 const el=$('feedback');
 const transient=kind==='success'||kind==='error'||kind==='cue';
 if(playing&&transient&&target){
  clearTimeout(feedbackTimer);lastStatus=message;el.className=kind;el.textContent=message;
  showCookieHint(target,message,kind);return;
 }
 if(!transient&&lastStatus===message&&el.className===kind)return;
 const previousVisible=el.classList.contains('feedback-flash')&&Number(getComputedStyle(el).opacity)>.05;
 lastStatus=message;clearTimeout(feedbackTimer);
 function show(){
  el.className=kind;el.textContent=message;
  if(transient){void el.offsetWidth;el.classList.add('feedback-flash');}
 }
 if(transient&&previousVisible){
  el.classList.remove('feedback-flash');el.classList.add('feedback-exit');
  feedbackTimer=setTimeout(show,95);
 }else show();
}
function flash(el,kind='playing'){
 if(el.classList.contains(kind)){el.classList.remove(kind);void el.offsetWidth;}el.classList.add(kind);
 el._timers=el._timers||{};clearTimeout(el._timers[kind]);
 el._timers[kind]=setTimeout(()=>el.classList.remove(kind),kind==='wrong'?240:kind.startsWith('landing-')?390:460);
}
// Each token falls vertically onto the center of its own matching cookie.
const fallSeconds=1.95;
const keyByNote=new Map(keyEls.map(el=>[el.dataset.note,el]));
let cachedMetrics=null;
function metrics(){
 if(cachedMetrics)return cachedMetrics;
 const origin=0; // enter at the very top of the viewport, not below the controls
 const slots=new Map(keyEls.map(el=>{
  const r=el.getBoundingClientRect();
  const size=Math.max(54,Math.min(158,Math.min(r.width,r.height)*1.02));
  const y=r.top+r.height*.5;
  // A little faster in the shortest lanes keeps adjacent large notes distinct.
  const lead=Math.min(fallSeconds,Math.max(1.18,(y-origin+size/2)*beat*.5/(size*.8)));
  const angle=Number.parseFloat(getComputedStyle(el).rotate)||0;
  return [el.dataset.note,{x:r.left+r.width*.5,y,size,lead,angle}];
 }));
 $('stream').style.setProperty('--fall-clip',origin+'px');
 return cachedMetrics={origin,slots};
}
function createNotes(){
 cachedMetrics=null;
 $('stream').replaceChildren();
 notes=gameSong.map(n=>{
  const el=document.createElement('div');el.className='fall-note';el.dataset.note=n.note;el.hidden=true;
  el.append(cookieArt(byNote.get(n.note).type,100,100));$('stream').append(el);
  return {...n,el,result:null};
 });
}
function positionNotes(elapsed){
 if(!playing||elapsed<(countdownEndTime-startTime)/1000){for(const n of notes)n.el.hidden=true;return;}
 const {origin,slots}=metrics();
 const ready=new Set(),anticipate=new Set();
 for(const n of notes){
  const delta=n.time-elapsed,slot=slots.get(n.note);
  if(n.result)continue; // Let the landing animation finish independently.
  if(!slot||delta>slot.lead||delta< -n.after){if(!n.el.hidden)n.el.hidden=true;continue;}
  const progress=Math.max(0,Math.min(1,(slot.lead-delta)/slot.lead));
  // Continue a tiny amount through the target for a natural landing.
  const over=Math.max(0,-delta)/n.after;
  const y=origin-slot.size/2+(slot.y-origin+slot.size/2)*progress+over*slot.size*.12;
  const near=delta<=n.before&&delta>=-n.after;
  if(near)ready.add(n.note);
  if(delta<=.42&&delta>=-n.after)anticipate.add(n.note);
  if(n.el.hidden)n.el.hidden=false;
  if(n.renderSize!==slot.size){n.renderSize=slot.size;n.el.style.width=n.el.style.height=slot.size+'px';}
  const swell=Math.max(0,Math.min(1,1-Math.max(0,delta)/.27));
  n.el.style.transform='translate3d('+(slot.x-slot.size/2)+'px,'+(y-slot.size/2)+'px,0) scale('+(1+.28*swell)+') rotate('+slot.angle+'deg)';
  n.el.style.opacity=String(Math.min(1,progress*9));
  n.el.classList.toggle('near',near);
 }
 keyEls.forEach(el=>{el.classList.toggle('landing-ready',ready.has(el.dataset.note));el.classList.toggle('anticipate',anticipate.has(el.dataset.note));});
}
function score(){ $('counter').textContent=hits+' / '+gameSong.length; }
function clearKeys(){keyEls.forEach(el=>el.classList.remove('hint','playing','wrong','previewing','landing-ready','anticipate','landing-good','landing-perfect','landing-miss','tap-press'));}
// Lightweight powder, crumbs and cream stars; no moving SVG noise filters.
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');
const touchDevice=matchMedia('(pointer:coarse),(max-width:819px)');
let activeCookieHint=null;
function showCookieHint(target,message,kind){
 if(activeCookieHint)activeCookieHint.remove();
 const r=target.getBoundingClientRect();
 const label=document.createElement('span');label.className='cookie-hint '+kind;
 const concise={'A little early — wait for it to land.':'Too early!','Wrong cookie — keep going!':'Wrong cookie!','Missed a beat — keep going!':'Missed a beat','Tap when the cookie lands.':'Tap when it lands'};
 label.textContent=concise[message]||message;
 label.style.left=Math.max(70,Math.min(innerWidth-70,r.left+r.width/2))+'px';
 label.style.top=Math.max(28,r.top-5)+'px';
 $('stream').append(label);activeCookieHint=label;
 setTimeout(()=>{label.remove();if(activeCookieHint===label)activeCookieHint=null;},720);
}
function tapCrumbs(target){
 if(lowMotion.matches)return;
 // Use the visible artwork's footprint rather than its (often larger) tap target.
 const art=target.querySelector('.art')||target;
 const r=art.getBoundingClientRect(),size=Math.min(r.width,r.height);
 if(!size)return;
 const layer=document.createElement('div');layer.className='tap-crumbs';
 layer.style.left=(r.left+r.width/2)+'px';layer.style.top=(r.top+r.height/2)+'px';
 const edgeRatios={house:[.37,.39],cat:[.43,.36],biscotti:[.38,.44],palmier:[.43,.36],jam:[.41,.41],crosshatch:[.42,.42],almond:[.43,.43],chocolate:[.44,.44]};
 const [rx,ry]=edgeRatios[target.dataset.type]||[.43,.43];
 const color=target.dataset.type==='chocolate'?['#a66c47','#7d4a35','#c69668']:['#d9944c','#b97439','#e8bc77'];
 const count=touchDevice.matches?5:8;
 for(let i=0;i<count;i++){
  const crumb=document.createElement('i');crumb.className='tap-cookie-crumb';
  const direction=i%2===0?-1:1;
  // Vary the angle around the side and lower edge of each cookie.
  const angle=.18+Math.random()*1.15;
  crumb.style.setProperty('--crumb-origin',(direction*Math.cos(angle)*r.width*rx)+'px');
  crumb.style.setProperty('--crumb-origin-y',(Math.sin(angle)*r.height*ry)+'px');
  crumb.style.setProperty('--crumb-x',(direction*size*(.12+Math.random()*.28))+'px');
  crumb.style.setProperty('--crumb-y',(size*(.28+Math.random()*.36))+'px');
  crumb.style.setProperty('--crumb-size',(2.5+Math.random()*3.5)+'px');
  crumb.style.setProperty('--crumb-ink',color[i%color.length]);
  crumb.style.setProperty('--crumb-delay',(Math.random()*.05)+'s');
  layer.append(crumb);
 }
 const old=$('stream').querySelectorAll('.tap-crumbs');if(old.length>=5)old[0].remove();
 $('stream').append(layer);setTimeout(()=>layer.remove(),560);
}
function burstParticles(el,size,amount,stars,spread=1){
 if(lowMotion.matches)return;
 const fragment=document.createDocumentFragment();
 for(let i=0;i<amount+stars;i++){
  const star=i>=amount,crumb=document.createElement('i');
  crumb.className=star?'landing-crumb landing-star':'landing-crumb';
  const angle=i/(amount+stars)*Math.PI*2+(Math.random()-.5)*.35;
  const edgeCrumb=!star&&el.classList.contains('fall-note');
  const distance=size*(edgeCrumb?.14+Math.random()*.26:.34+Math.random()*.39)*spread;
  if(edgeCrumb){
   crumb.style.setProperty('--crumb-edge-x',(Math.cos(angle)*size*.39)+'px');
   crumb.style.setProperty('--crumb-edge-y',(Math.sin(angle)*size*.39)+'px');
  }
  crumb.style.setProperty('--crumb-x',Math.cos(angle)*distance+'px');
  crumb.style.setProperty('--crumb-y',Math.sin(angle)*distance+'px');
  crumb.style.setProperty('--crumb-size',(star?8+Math.random()*5:2+Math.random()*4)+'px');
  crumb.style.setProperty('--crumb-delay',(Math.random()*.045)+'s');
  crumb.style.setProperty('--crumb-ink',star?'#fff8dc':i%3===0?'#e5ad68':'#fff3dc');
  fragment.append(crumb);
 }
 el.append(fragment);
}
function streakSparkles(){
 if(lowMotion.matches)return;
 const r=$('photo').getBoundingClientRect(),layer=document.createElement('div');
 layer.className='streak-sparkles';layer.style.left=r.left+r.width/2+'px';layer.style.top=r.top+r.height/2+'px';
 burstParticles(layer,r.width*.68,touchDevice.matches?5:9,touchDevice.matches?5:8,1.05);
 $('stream').append(layer);setTimeout(()=>layer.remove(),570);
}
function animateLanding(n,result){
 const slot=metrics().slots.get(n.note);if(!slot){n.el.hidden=true;return;}
 const el=n.el,correct=result==='perfect'||result==='good',excellent=result==='perfect';
 el.hidden=false;el.classList.remove('near');el.classList.add(correct?'poof-hit':'crumb-miss');
 if(excellent)el.classList.add('poof-perfect');
 el.style.width=el.style.height=slot.size+'px';
 el.style.transform='translate3d('+(slot.x-slot.size/2)+'px,'+(slot.y-slot.size/2)+'px,0) rotate('+slot.angle+'deg)';
 el.style.opacity='1';
 if(correct){
  burstParticles(el,slot.size,excellent?(touchDevice.matches?10:15):(touchDevice.matches?6:9),excellent?3:0);
 }else{
  el.style.setProperty('--miss-x',(slot.x<innerWidth/2?-1:1)*slot.size*.24+'px');
  el.style.setProperty('--miss-turn',slot.x<innerWidth/2?'-12deg':'12deg');
  el.style.setProperty('--miss-y',slot.size*.30+'px');
  burstParticles(el,slot.size,touchDevice.matches?4:6,0,.52);
 }
 setTimeout(()=>{el.hidden=true;},430);
}
function settle(n,result){
 n.result=result;cursor++;
 const correct=result==='perfect'||result==='good';
 if(correct){hits++;streak++;if(result==='perfect')perfect++;}
 else{misses++;streak=0;}
 animateLanding(n,result);
 const target=keyByNote.get(n.note);
 if(target){
  target.classList.remove('landing-ready','anticipate','landing-good','landing-perfect','landing-miss');
  flash(target,result==='perfect'?'landing-perfect':correct?'landing-good':'landing-miss');
 }
 if(correct&&streak%5===0)streakSparkles();
 score();
}
function hit(el,at=performance.now()){
 if(opening||performing||!$('giftWrap').hidden)return;
 const note=el.dataset.note;
 tapCrumbs(el);
 if(!playing){sound(note);flash(el,'tap-press');return;}
 const elapsed=(at-startTime)/1000;
 if(at<countdownEndTime){sound(note);flash(el,'tap-press');return;}
 while(cursor<notes.length&&elapsed>notes[cursor].time+notes[cursor].after){settle(notes[cursor],'miss');}
 const n=notes[cursor];
 if(!n){sound(note);flash(el,'tap-press');return;}
 const error=elapsed-n.time;
 if(error < -n.before){sound(note);flash(el,'tap-press');feedback('A little early — wait for it to land.','error',el);return;}
 if(error>n.after)return;
 if(note!==n.note){sound(note);flash(el,'tap-press');settle(n,'wrong');feedback('Wrong cookie — keep going!','error',el);return;}
 const accurate=Math.abs(error)<=perfectWindow;
 sound(note,true);
 settle(n,accurate?'perfect':'good');feedback(accurate?'Perfect!':'Nice timing!','success',el);
}
function run(time){
 if(!playing)return;
 const elapsed=(time-startTime)/1000;
 positionNotes(elapsed);
 const remaining=(countdownEndTime-time)/1000;
 if(remaining>0){
  const count=Math.max(1,Math.ceil(remaining));$('countdown').hidden=false;$('countdownNumber').textContent=count;
  if(lastBeat!==-count-10){lastBeat=-count-10;tick(count===1);}
 }else{
  const wasCounting=!$('countdown').hidden;
  $('countdown').hidden=true;
  if(elapsed>=0){const b=Math.floor(elapsed/beat);if(b!==lastBeat){lastBeat=b;tick((b-1)%3===0);}}
  if(wasCounting)feedback('Tap when the cookie lands.','cue',keyByNote.get(gameSong[0].note));
 }
 let expiredTarget=null;
 while(cursor<notes.length&&elapsed>notes[cursor].time+notes[cursor].after){expiredTarget=keyByNote.get(notes[cursor].note);settle(notes[cursor],'miss');}
 if(expiredTarget)feedback('Missed a beat — keep going!','error',expiredTarget);
 if(cursor===notes.length&&elapsed>=gameEndTime){endGame();return;}
 frame=requestAnimationFrame(run);
}
// Preserve the visible position of the tin across flex-layout changes, then
// glide from that rectangle to the next stage's final layout. The landing
// coordinates are measured before the animation and refreshed when it ends.
let tinGlide=null;
const instrument=document.querySelector('.instrument');
function captureTin(){
 const rect=$('photo').getBoundingClientRect();
 if(tinGlide){tinGlide.cancel();tinGlide=null;}
 return rect;
}
function glideTin(from,moveBurst=false){
 const to=$('photo').getBoundingClientRect();
 const dx=from.left-to.left,dy=from.top-to.top,sx=from.width/to.width,sy=from.height/to.height;
 if(!instrument.animate||matchMedia('(prefers-reduced-motion: reduce)').matches||
    !from.width||!to.width||(Math.abs(dx)<.5&&Math.abs(dy)<.5&&Math.abs(sx-1)<.002&&Math.abs(sy-1)<.002))return;
 const timing={duration:720,easing:'cubic-bezier(.22,.72,.25,1)'};
 const animation=instrument.animate([
  {transform:'translate('+dx+'px,'+dy+'px) scale('+sx+','+sy+')'},
  {transform:'translate(0,0) scale(1)'}
 ],timing);
 tinGlide=animation;
 if(moveBurst&&!$('holidayBurst').hidden&&$('holidayBurst').animate){
  const cx=dx+(from.width-to.width)/2,cy=dy+(from.height-to.height)/2;
  $('holidayBurst').animate([{transform:'translate('+cx+'px,'+cy+'px)'},{transform:'translate(0,0)'}],timing);
 }
 animation.onfinish=()=>{if(tinGlide===animation){tinGlide=null;cachedMetrics=null;}};
}
let opening=false,openTimer=0;
const packingInstruction='Turn on your sound.\nTap to pack the cookie when it drops.';
const packDelay=180,packStagger=108,packDuration=760;
function resetRibbonReveal(){
 $('gameMain').classList.remove('ribbon-revealing');$('gameMain').style.removeProperty('--reveal-opacity');
}
function showGift(){
 clearTimeout(openTimer);resetRibbonReveal();opening=false;
 $('gameMain').classList.add('gift-ready');$('gameMain').classList.remove('gift-opening','gift-packing');
 $('giftWrap').hidden=false;$('giftWrap').classList.remove('unwrapping');
 $('keys').inert=true;$('giftStart').disabled=false;$('start').disabled=false;
}
function unwrapGift(){
 if(opening)return;
 const previousTin=captureTin();
 showGift();opening=true;ensureAudio(true);
 cursor=0;hits=0;misses=0;perfect=0;streak=0;createNotes();score();positionNotes(-3);
 $('gameUI').hidden=false;$('result').hidden=true;
 $('giftStart').disabled=true;$('start').disabled=true;$('start').textContent='Start';
 $('start').classList.remove('stop');
 feedback(packingInstruction);
 void $('giftWrap').offsetWidth;
 $('gameMain').classList.remove('gift-ready');$('gameMain').classList.add('gift-opening');
 $('giftWrap').classList.add('unwrapping');
 glideTin(previousTin);
 const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 openTimer=setTimeout(reduced?revealGame:beginPacking,reduced?220:850);
}
function beginPacking(){
 if(!opening)return;
 // Expose the tin and liners first, with every cookie still above the viewport.
 $('giftWrap').hidden=true;$('giftWrap').classList.remove('unwrapping');
 const packingOrder=[...keyEls].sort((a,b)=>parseFloat(b.style.top)-parseFloat(a.style.top));
 packingOrder.forEach((el,i)=>el.style.setProperty('--pack-delay',(packDelay+i*packStagger)+'ms'));
 $('gameMain').classList.remove('gift-opening');$('gameMain').classList.add('gift-packing');
 // Wait for the last cookie to settle; controls stay hidden and keys stay inert.
 openTimer=setTimeout(revealGame,packDelay+(keyEls.length-1)*packStagger+packDuration+40);
}
function revealGame(){
 const previousTin=captureTin();
 clearTimeout(openTimer);opening=false;resetRibbonReveal();$('gameMain').classList.remove('gift-ready','gift-opening','gift-packing');
 $('giftWrap').hidden=true;$('giftWrap').classList.remove('unwrapping');$('keys').inert=false;
 stopPerformance();cancelAnimationFrame(frame);playing=false;finished=false;cursor=0;hits=0;misses=0;perfect=0;streak=0;clearKeys();createNotes();score();
 $('gameUI').hidden=false;$('result').hidden=true;$('countdown').hidden=true;
 $('start').disabled=false;$('start').textContent='Start';$('start').classList.remove('stop');
 feedback(packingInstruction);positionNotes(-3);
 glideTin(previousTin);
}
function startGame(){
 const previousTin=captureTin();
 opening=false;resetRibbonReveal();$('gameMain').classList.remove('gift-ready','gift-opening','gift-packing');$('giftWrap').hidden=true;$('giftWrap').classList.remove('unwrapping');$('keys').inert=false;$('start').disabled=false;
 stopPerformance();$('gameUI').hidden=false;$('result').hidden=true;
 ensureAudio(true);cancelAnimationFrame(frame);playing=true;finished=false;cursor=0;hits=0;misses=0;perfect=0;streak=0;lastBeat=-Infinity;clearKeys();createNotes();score();
 // The first landing comes one full flight after the three-second count-in.
 countdownEndTime=performance.now()+3000;
 $('start').textContent='Restart';$('start').classList.add('stop');
 feedback('');
 cachedMetrics=null;
 startTime=countdownEndTime+metrics().slots.get(gameSong[0].note).lead*1000;
 $('countdown').hidden=false;$('countdownNumber').textContent='3';positionNotes((performance.now()-startTime)/1000);
 glideTin(previousTin);
 frame=requestAnimationFrame(run);
}
function idle(){
 showGift();stopPerformance();$('gameUI').hidden=false;$('result').hidden=true;
 $('countdown').hidden=true;
 playing=false;finished=false;cancelAnimationFrame(frame);cursor=0;hits=0;misses=0;perfect=0;streak=0;clearKeys();createNotes();score();
 $('start').textContent='Start';$('start').classList.remove('stop');
 feedback(packingInstruction);
 positionNotes(-3);
}
// A light dusting of powdered sugar and little cream paper stars.
function startHolidaySnow(){
 const layer=$('holidaySnow');layer.replaceChildren();
 // Each oversized sparkle blinks in, dissolves, then reappears in a fresh spot.
 for(let i=0;i<4;i++){
  const star=document.createElement('span');star.className='finale-side-glint glint-'+(i+1);
  const left=i%2===0,upper=i<2;
  let lastY=[31,40,72,77][i];
  star.addEventListener('animationiteration',()=>{
   // The final 15% of the animation is fully transparent, so the jump is invisible.
   const base=upper?19:61,span=upper?31:27;
   let y=base+Math.random()*span;
   if(Math.abs(y-lastY)<8)y=base+((y-base+span/2)%span);
   lastY=y;
   const small=innerWidth<820,edge=6+Math.random()*8,offset=385+Math.random()*82;
   const x=small?(left?edge:100-edge)+'%':left?'max('+edge+'%,calc(50% - '+offset+'px))':'min('+(100-edge)+'%,calc(50% + '+offset+'px))';
   star.style.setProperty('--glint-x',x);star.style.setProperty('--glint-y',y+'%');
  });
  layer.append(star);
 }
 const dustCount=window.innerWidth<600?58:120,starCount=window.innerWidth<600?11:18;
 for(let i=0;i<dustCount+starCount;i++){
  const flake=document.createElement('span');
  const glitter=i>=dustCount;
  const small=!glitter&&i%5!==0;
  flake.className=glitter?'sugar-glitter '+(i%3===0?'five-point':'cross-glint'):'sugar-flake '+(small?'fine-dust':'sugar-puff');
  const size=glitter?7+Math.random()*12:small?.9+Math.random()*2.8:3+Math.random()*4.5;
  const duration=glitter?9+Math.random()*9:8+Math.random()*13;
  Object.assign(flake.style,{left:(Math.random()*100)+'%',width:size+'px',height:size+'px',animationDuration:duration+'s',animationDelay:(-Math.random()*duration)+'s'});
  flake.style.setProperty('--rest-y',(Math.random()*100)+'%');
  flake.style.setProperty('--drift',(Math.random()*100-50)+'px');
  flake.style.setProperty('--opacity',glitter?.62+Math.random()*.36:small?.25+Math.random()*.53:.48+Math.random()*.38);
  flake.style.setProperty('--tilt',(Math.random()*32-16)+'deg');
  flake.style.setProperty('--blur',(small?.15+Math.random()*.35:.25+Math.random()*.6)+'px');
  layer.append(flake);
 }
 layer.hidden=false;$('photo').classList.add('finale-performing');
}
let burstTimer=0;
function stopHolidayBurst(){
 clearTimeout(burstTimer);
 const layer=$('holidayBurst');layer.hidden=true;layer.replaceChildren();
}
function startHolidayBurst(){
 stopHolidayBurst();
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const layer=$('holidayBurst'),r=$('photo').getBoundingClientRect();
 const cx=r.left+r.width/2,cy=r.top+r.height/2,unit=Math.min(r.width,r.height)*.5;
 layer.style.setProperty('--cx',cx+'px');layer.style.setProperty('--cy',cy+'px');
 const glow=document.createElement('span');glow.className='burst-glow';
 glow.style.setProperty('--glow-size',unit*2.3+'px');layer.append(glow);
 const rand=(min,max)=>min+Math.random()*(max-min);
 // Fine dotted rays, scattered four-point glints, five-point stars, and tiny sugar flecks.
 const rays=innerWidth<600?8:20;
 for(let i=0;i<rays;i++){
  const ray=document.createElement('span');ray.className='burst-ray';
  const a=i/rays*360+rand(-7,7),length=unit*rand(.17,.49);
  ray.style.setProperty('--angle',a+'deg');ray.style.setProperty('--length',length+'px');
  ray.style.setProperty('--begin',unit*rand(.09,.28)+'px');
  ray.style.setProperty('--end',unit*rand(.77,1.30)+'px');
  ray.style.setProperty('--dot',rand(2.5,5)+'px');
  ray.style.setProperty('--delay',rand(0,.10)+'s');
  layer.append(ray);
 }
 const count=innerWidth<600?30:82;
 for(let i=0;i<count;i++){
  const el=document.createElement('span');
  const star=i%3!==0,large=i%9===0;
  el.className='burst-particle '+(star?(i%4===0?'burst-five':'burst-glint'):'burst-dust')+(large?' burst-bright':'');
  const a=(i/count)*Math.PI*2+rand(-.16,.16),dist=unit*rand(.70,1.55),from=unit*rand(.02,.28);
  const dx=Math.cos(a),dy=Math.sin(a);
  el.style.setProperty('--x0',dx*from+'px');el.style.setProperty('--y0',dy*from+'px');
  el.style.setProperty('--x1',dx*dist+'px');el.style.setProperty('--y1',dy*dist+'px');
  el.style.setProperty('--size',(large?rand(20,35):star?rand(6,16):rand(2,6))+'px');
  el.style.setProperty('--spin',rand(-75,75)+'deg');el.style.setProperty('--tilt',rand(-23,23)+'deg');
  el.style.setProperty('--delay',rand(0,.14)+'s');el.style.setProperty('--duration',rand(.7,1.25)+'s');
  el.style.setProperty('--ink',['#fffdf4','#fff5d9','#ffedcf','#fffdfa','#f9e3db'][i%5]);
  layer.append(el);
 }
 layer.hidden=false;
 burstTimer=setTimeout(stopHolidayBurst,1550);
}
function stopPerformance(){
 if(mediaAudio){clearTimeout(mediaTimer);mediaAudio.pause();}
 performing=false;pausedAt=null;resumeOnVisible=false;cancelAnimationFrame(performanceFrame);clearKeys();
 stopHolidayBurst();$('holidaySnow').hidden=true;$('photo').classList.remove('finale-performing');
}
function playPerformance(){
 stopPerformance();ensureAudio();performing=true;performanceIndex=0;
 performanceStart=performance.now()+100;startHolidaySnow();startHolidayBurst();
 $('performanceStatus').textContent='The cookies are performing We Wish You a Merry Christmas.';
 performanceFrame=requestAnimationFrame(performanceStep);
}
function pausePerformance(){
 if(!performing)return;
 performing=false;pausedAt=performance.now();cancelAnimationFrame(performanceFrame);clearKeys();
 $('performanceStatus').textContent='Holiday music paused.';
}
function resumePerformance(){
 if(pausedAt===null)return;
 ensureAudio();performanceStart+=performance.now()-pausedAt;
 pausedAt=null;performing=true;
 $('performanceStatus').textContent='The cookies are performing We Wish You a Merry Christmas.';
 performanceFrame=requestAnimationFrame(performanceStep);
}
function performanceStep(time){
 if(!performing)return;
 const elapsed=(time-performanceStart)/1000;
 while(performanceIndex<finaleSong.length&&elapsed>=finaleSong[performanceIndex].time){
  const n=finaleSong[performanceIndex++];
  sound(n.note);
  const el=keyEls.find(k=>k.dataset.note===n.note);
  if(el)flash(el,'previewing');
 }
 if(elapsed>=finaleEndTime){
  // Repeat after the final written rest, without interrupting the falling stars.
  performanceStart+=finaleEndTime*1000;performanceIndex=0;
 }
 performanceFrame=requestAnimationFrame(performanceStep);
}
function endGame(){
 const previousTin=captureTin();
 $('countdown').hidden=true;
 playing=false;finished=true;cancelAnimationFrame(frame);clearKeys();$('stream').replaceChildren();
 $('gameUI').hidden=true;$('result').hidden=false;
 $('resultScore').textContent='Your cookie score: '+Math.round(hits/gameSong.length*100)+'%';
 $('resultScore').setAttribute('aria-label','Your cookie score: '+Math.round(hits/gameSong.length*100)+' percent, '+hits+' of '+gameSong.length+' notes matched');
 playPerformance();
 glideTin(previousTin,true);
}
$('giftStart').addEventListener('click',unwrapGift);
$('start').addEventListener('click',startGame);
$('again').addEventListener('click',revealGame);
document.addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;let n=e.key.toUpperCase();if(n==='C'&&e.shiftKey)n='C5';if(n==='B')n='Bb';if(!frequencies[n])return;let el=keyEls.find(k=>k.dataset.note===n);if(el){e.preventDefault();hit(el)}});
let gamePausedAt=null;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  if(opening){revealGame();}
  if(playing){gamePausedAt=performance.now();cancelAnimationFrame(frame);}
  if(performing){resumeOnVisible=true;pausePerformance();}
  if(mediaAudio){clearTimeout(mediaTimer);mediaAudio.pause();}
 }else{
  if(unlocked)ensureAudio();
  if(playing&&gamePausedAt!==null){const pausedFor=performance.now()-gamePausedAt;startTime+=pausedFor;countdownEndTime+=pausedFor;gamePausedAt=null;frame=requestAnimationFrame(run);}
  if(resumeOnVisible){resumeOnVisible=false;resumePerformance();}
 }
});
function viewportChanged(){cachedMetrics=null;if(!playing&&!finished)positionNotes(-3);}
window.addEventListener('resize',viewportChanged);
window.addEventListener('scroll',viewportChanged,{passive:true});
if(window.visualViewport)window.visualViewport.addEventListener('resize',viewportChanged);
document.addEventListener('pointerup',e=>{if(e.isTrusted&&unlocked&&e.target.closest('button')&&(!audio||audio.state!=='running'))ensureAudio(true);},{capture:true,passive:true});
window.addEventListener('pageshow',()=>{if(unlocked)ensureAudio();});
idle();

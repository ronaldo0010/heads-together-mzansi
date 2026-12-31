(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const colors = ['#cbb8ff','#ffcba8','#d8edc9','#f8c6dd'];
  const defaults = {names:['','','',''],duration:60,rounds:2,deck:'mix',custom:[]};
  let config = {...defaults}, match = null, live = null, countdownTimer, clock, toastTimer, wakeLock;
  let motionEnabled = false, motionArmed = false, lastMotion = 0, customOpen = false;
  const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const read = key => {try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
  const write = (key,value) => {try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
  const saved = read('ht-config-v1');
  if(saved && Array.isArray(saved.names) && saved.names.length===4){
    config={...defaults,...saved,names:saved.names.map(n=>String(n).slice(0,18)),custom:Array.isArray(saved.custom)?saved.custom.filter(w=>typeof w==='string').slice(0,200):[]};
    if(![30,60,90].includes(Number(config.duration)))config.duration=60;
    if(![1,2,3].includes(Number(config.rounds)))config.rounds=2;
  }
  if(config.deck==='animals')config.deck='internet';
  if(config.custom.length>=5)DECKS.push(customDeck(config.custom));
  if(!DECKS.some(d=>d.id===config.deck))config.deck='mix';
  const previous=read('ht-match-v1');
  if(previous && previous.edition===DECK_EDITION && Array.isArray(previous.names) && previous.names.length===4 && Array.isArray(previous.scores) && previous.scores.length===4 && DECKS.some(d=>d.id===previous.deck) && ['ready','result','winner'].includes(previous.phase) && previous.turn>=0 && previous.turn<12)match=previous;
  function customDeck(words){return {id:'custom',name:'Your inside jokes',short:'Your inside jokes',icon:'✎',color:'lilac',desc:'Made by your group.',words};}
  function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3000);}
  function saveConfig(){write('ht-config-v1',config);}
  function saveMatch(){write('ht-match-v1',match);}
  function avatar(i,large=false){return `<span class="avatar" style="--av:${colors[i]}" aria-hidden="true">${esc((match?.names[i]||config.names[i]||String(i+1)).slice(0,1).toUpperCase())}</span>`;}
  function shuffle(list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function pageMode(playing=false){document.body.classList.toggle('playing',playing);$('#header').hidden=playing;$('#header').style.display=playing?'none':'';}
  function setup(){
    pageMode();
    app.innerHTML=`<div class="shell"><section class="hero"><div><div class="pill"><i></i> MZANSI EDITION · FOUR FRIENDS</div><h1>Good friends.<br><span>Terrible clues.</span></h1><p class="hero-sub">Your group chat, in real life. Guess the local memes, icons and cravings your friends won’t stop talking about.</p></div><div class="hero-art" aria-hidden="true"><div class="art-orbit"></div><span class="face face-one">☺</span><span class="face face-two">☺</span><span class="face face-three">☺</span><div class="phone"><small>LOCAL CRAVINGS · 0:42</small><strong>BRAAI</strong><em>“Who’s bringing the tongs?”</em></div><span class="spark">✳</span><span class="spark spark-two">✦</span><span class="art-label">No peeking. Seriously.</span></div></section><form class="setup" id="setup-form"><section class="panel"><div class="section-title"><h3>Your usual suspects</h3><span class="small-label">4 players</span></div><div class="player-fields">${config.names.map((n,i)=>`<label class="player-field">${avatar(i)}<input name="player${i}" aria-label="Player ${i+1} name" maxlength="18" placeholder="${i===0?'You':`Friend ${i}`}" value="${esc(n)}" autocomplete="off"></label>`).join('')}</div><div class="settings"><label class="setting"><span>Time per turn</span><div class="select-wrap"><select name="duration" aria-label="Time per turn">${[30,60,90].map(t=>`<option value="${t}" ${+config.duration===t?'selected':''}>${t} seconds</option>`).join('')}</select></div></label><label class="setting"><span>Turns per player</span><div class="select-wrap"><select name="rounds" aria-label="Turns per player">${[1,2,3].map(t=>`<option value="${t}" ${+config.rounds===t?'selected':''}>${t} ${t===1?'turn':'turns'}</option>`).join('')}</select></div></label></div><button class="primary lime wide start-button" type="submit">Let’s play <span aria-hidden="true">✳</span></button><p class="button-note">One guesses. Three give clues. Everyone gets a turn.</p></section><section><div class="deck-header"><h3>Pick your flavour of chaos</h3><p>300 local prompts for your Gen Z & zillennial crew.</p></div><div class="decks" role="group" aria-label="Choose a deck">${DECKS.map(d=>`<button type="button" class="deck ${d.color} ${config.deck===d.id?'selected':''}" data-deck="${d.id}" aria-pressed="${config.deck===d.id}">${config.deck===d.id?'<span class="check" aria-hidden="true">✓</span>':''}<span class="deck-emoji" aria-hidden="true">${d.icon}</span><span class="deck-name">${esc(d.name)}</span><span class="deck-desc">${esc(d.desc)}</span></button>`).join('')}</div><button type="button" class="custom-toggle" id="custom-toggle" aria-expanded="${customOpen}">Have inside jokes? Make your own deck.</button><div id="custom-editor" class="custom-editor" ${customOpen?'':'hidden'}><label for="custom-words">Your words, one per line (at least 5)</label><textarea id="custom-words" maxlength="6000" placeholder="Your group chat name&#10;That infamous camping trip&#10;Your friend’s dog">${esc(config.custom.join('\n'))}</textarea><p>Keep it guessable. Maximum 200 cards, 80 characters each.</p><button type="button" class="secondary" id="save-custom">Use this deck</button></div></section></form><p class="footer-note">Made for Mzansi hangouts <span>✳</span> No downloads <span>✳</span> No account needed</p></div>`;
    $('#setup-form').addEventListener('input',e=>{
      const f=e.currentTarget;
      config.names=config.names.map((_,i)=>f.elements[`player${i}`].value);
      config.duration=+f.elements.duration.value;config.rounds=+f.elements.rounds.value;saveConfig();
    });
    document.querySelectorAll('[data-deck]').forEach(b=>b.onclick=()=>{config.deck=b.dataset.deck;saveConfig();setup();});
    $('#custom-toggle').onclick=()=>{customOpen=!customOpen;$('#custom-editor').hidden=!customOpen;$('#custom-toggle').setAttribute('aria-expanded',customOpen);if(customOpen)$('#custom-words').focus();};
    $('#save-custom').onclick=()=>{
      const words=[...new Set($('#custom-words').value.split(/\n/).map(w=>w.trim().slice(0,80)).filter(Boolean))].slice(0,200);
      if(words.length<5)return toast('Add at least 5 different words to your deck.');
      config.custom=words;config.deck='custom';const i=DECKS.findIndex(d=>d.id==='custom');if(i>=0)DECKS[i]=customDeck(words);else DECKS.push(customDeck(words));saveConfig();customOpen=false;setup();toast(`${words.length} cards, made by you. Ready to play!`);
    };
    $('#setup-form').onsubmit=e=>{e.preventDefault();match={edition:DECK_EDITION,names:config.names.map((n,i)=>n.trim()||`Player ${i+1}`),duration:+config.duration,rounds:+config.rounds,deck:config.deck,turn:0,scores:[0,0,0,0],history:[],used:[],phase:'ready'};saveMatch();ready();window.scrollTo(0,0);};
  }
  function scoreStrip(){return `<div class="score-strip">${match.names.map((n,i)=>`<div class="mini-player ${match.turn%4===i?'active':''}">${avatar(i)}<span class="mini-name">${esc(n)}</span><span class="mini-score">${match.scores[i]}</span></div>`).join('')}</div>`;}
  function top(){return `<div class="match-top"><p><strong>Round ${Math.floor(match.turn/4)+1}</strong> of ${match.rounds}</p><button class="text-button" id="quit-match">Leave game</button></div>${scoreStrip()}`;}
  function bindQuit(){const b=$('#quit-match');if(b)b.onclick=()=>{if(confirm('Leave this match and return to setup? Your current match scores will be cleared.'))reset();};}
  function reset(){cleanup();match=null;saveMatch();setup();window.scrollTo(0,0);}
  function ready(){
    cleanup();pageMode();match.phase='ready';saveMatch();const i=match.turn%4,d=DECKS.find(d=>d.id===match.deck);
    app.innerHTML=`<div class="game-shell">${top()}<section class="ready-panel">${avatar(i)}<p class="eyebrow">PASS THE PHONE TO</p><h2>${esc(match.names[i])}</h2><p class="lead">Hold the screen at your forehead, facing your friends. They give clues. You do the guessing.</p><div class="turn-pills"><span>${d.icon} ${esc(d.short)}</span><span>◷ ${match.duration} seconds</span><span>3 clue-givers</span></div><button class="primary" id="begin-turn">I’m ready!</button><label class="motion-option"><input type="checkbox" id="motion-toggle" ${motionEnabled?'checked':''}> Use tilt controls (optional)</label><p class="ready-tip">A friend can tap Got it or Pass for you.<br>${match.deck==='actions'?'This deck is all acting — no talking!':'Give clues without saying the word or any part of it.'}<br>Turn your phone sideways for bigger words.</p></section></div>`;
    bindQuit();$('#begin-turn').onclick=begin;
  }
  async function begin(){
    const button=$('#begin-turn');button.disabled=true;
    motionEnabled=$('#motion-toggle').checked;
    if(motionEnabled){
      try{
        if(!('DeviceOrientationEvent' in window))throw Error('unsupported');
        if(typeof DeviceOrientationEvent.requestPermission==='function'){
          const result=await DeviceOrientationEvent.requestPermission();if(result!=='granted')throw Error('denied');
        }
      }catch{motionEnabled=false;toast('Tilt isn’t available. Your friends can use the on-screen buttons.');}
    }
    try{if(navigator.wakeLock)wakeLock=await navigator.wakeLock.request('screen');}catch{}
    const deck=DECKS.find(d=>d.id===match.deck);
    let pool=deck.words.filter(w=>!match.used.includes(w));
    if(pool.length<Math.min(15,deck.words.length)){pool=deck.words;match.used=[];}
    live={pool:shuffle(pool),index:0,items:[],remaining:match.duration*1000,deadline:0,paused:false,finished:false};
    motionArmed=false;lastMotion=0;pageMode(true);
    let count=3;
    app.innerHTML=`<section class="countdown-screen"><p class="eyebrow">${esc(match.names[match.turn%4])}, NO PEEKING!</p><div class="count" aria-live="polite">3</div><h2>Phone to forehead.</h2><p>Screen faces your friends.<br>${motionEnabled?'Tilt toward the floor = correct. Sky = pass.':'Friends: tap Got it or Pass to keep things moving.'}</p></section>`;
    countdownTimer=setInterval(()=>{count--;if(count>0){$('.count').textContent=count;navigator.vibrate?.(30);}else{clearInterval(countdownTimer);startTurn();}},1000);
  }
  function startTurn(){
    if(!live)return;
    const deck=DECKS.find(d=>d.id===match.deck);
    live.deadline=Date.now()+live.remaining;
    app.innerHTML=`<section class="play-screen"><div class="time-track"><div class="time-bar" id="time-bar"></div></div><div class="play-top"><span class="play-player">${esc(match.names[match.turn%4])}</span><span class="timer" id="timer" role="timer">${formatTime(match.duration)}</span><div class="play-tools"><button class="icon-button" id="undo" aria-label="Undo last card" title="Undo last card">↶</button><button class="icon-button" id="pause" aria-label="Pause turn" title="Pause turn">Ⅱ</button></div></div><div class="word-area"><p class="play-deck">${esc(deck.short)}${deck.id==='actions'?' · NO TALKING':''}</p><h1 class="word" id="word"></h1><span class="live-score" id="live-score">0 correct</span></div><div class="play-actions"><button class="pass" id="pass">Pass <span aria-hidden="true">↷</span></button><button class="correct" id="correct">✓ Got it!</button></div><p class="play-hint">${motionEnabled?'Tilt screen toward floor: correct · Toward sky: pass · Return upright between cards':'Friends: tap a button · Keyboard: left to pass, right for correct'}</p></section>`;
    showWord();$('#pass').onclick=()=>mark(false);$('#correct').onclick=()=>mark(true);$('#pause').onclick=pause;$('#undo').onclick=undo;
    window.addEventListener('deviceorientation',onOrientation);clock=setInterval(tick,100);tick();
  }
  function formatTime(seconds){return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
  function tick(){
    if(!live||live.paused||live.finished)return;
    live.remaining=Math.max(0,live.deadline-Date.now());
    const seconds=Math.ceil(live.remaining/1000),timer=$('#timer');if(!timer)return;
    timer.textContent=formatTime(seconds);timer.classList.toggle('urgent',seconds<=10);$('#time-bar').style.width=`${live.remaining/(match.duration*1000)*100}%`;
    if(live.remaining<=0)finish();
  }
  function showWord(){
    $('#word').textContent=live.pool[live.index];
    $('#live-score').textContent=`${live.items.filter(i=>i.correct).length} correct`;
    $('#undo').disabled=live.items.length===0;
  }
  let lastTap=0;
  function mark(correct){
    if(!live||live.paused||live.finished||!$('#word'))return;
    if(Date.now()>=live.deadline){finish();return;}
    if(Date.now()-lastTap<300)return;lastTap=Date.now();
    const word=live.pool[live.index];live.items.push({word,correct});live.index++;
    navigator.vibrate?.(correct?55:25);
    const flash=document.createElement('div');flash.className=`flash ${correct?'good':'skip'}`;flash.textContent=correct?'Got it!':'Pass!';document.body.append(flash);setTimeout(()=>flash.remove(),340);
    if(live.index>=live.pool.length){finish();return;}showWord();
  }
  function undo(){
    if(!live||live.paused||live.finished||!live.items.length)return;
    if(Date.now()>=live.deadline)return finish();
    live.items.pop();live.index--;showWord();motionArmed=false;toast('Last card undone. Try it again.');
  }
  function onOrientation(e){
    if(!motionEnabled||!live||live.paused||live.finished||!$('#word')||e.beta===null||e.gamma===null)return;
    const normal=Math.cos(e.beta*Math.PI/180)*Math.cos(e.gamma*Math.PI/180);
    if(Math.abs(normal)<.35){motionArmed=true;return;}
    if(!motionArmed||Date.now()-lastMotion<1100)return;
    if(normal<-.72||normal>.72){motionArmed=false;lastMotion=Date.now();mark(normal<0);}
  }
  function pause(){
    if(!live||live.paused||live.finished||!$('#word'))return;
    live.remaining=Math.max(0,live.deadline-Date.now());if(!live.remaining)return finish();
    live.paused=true;motionArmed=false;
    const overlay=document.createElement('section');overlay.className='pause-cover';overlay.id='pause-cover';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Turn paused');
    overlay.innerHTML=`<span class="eyebrow">TAKE A BREATHER</span><h2>On pause.</h2><p>${formatTime(Math.ceil(live.remaining/1000))} left. Get the phone back to your forehead before resuming.</p><button class="primary lime" id="resume">Keep guessing</button><button class="secondary" id="end-turn">End this turn</button>`;
    app.append(overlay);$('.play-screen').inert=true;$('#resume').onclick=resume;$('#end-turn').onclick=finish;$('#resume').focus();
  }
  function resume(){if(!live||!live.paused)return;live.paused=false;live.deadline=Date.now()+live.remaining;motionArmed=false;$('#pause-cover')?.remove();$('.play-screen').inert=false;$('#pause').focus();tick();}
  function cleanup(){clearInterval(clock);clearInterval(countdownTimer);window.removeEventListener('deviceorientation',onOrientation);if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null;}live=null;}
  function finish(){
    if(!live||live.finished)return;live.finished=true;const items=[...live.items],score=items.filter(i=>i.correct).length;
    match.scores[match.turn%4]+=score;match.last={items,score};match.history.push({player:match.turn%4,score});match.used.push(...items.map(i=>i.word));match.phase='result';saveMatch();navigator.vibrate?.([70,40,70]);cleanup();result();
  }
  function result(){
    pageMode();const last=match.last,i=match.turn%4,isFinal=match.turn+1>=match.rounds*4;
    app.innerHTML=`<div class="game-shell">${top()}<section class="round-result"><div class="result-icon" aria-hidden="true">${last.score>=8?'🔥':last.score>=4?'🙌':'✨'}</div><p class="eyebrow">${esc(match.names[i])}’S TURN, WRAPPED</p><div class="result-score">${last.score}</div><p>${last.score===1?'correct guess':'correct guesses'} · ${last.items.length-last.score} passed</p><h2>${last.score>=8?'That was ridiculous.':last.score>=4?'Nicely guessed.':'That’s the spirit.'}</h2><p>${isFinal?'All turns played. Time to crown your champion.':`Next up: ${esc(match.names[(match.turn+1)%4])}. Pass the phone!`}</p><div class="review"><div class="review-header"><span>Your cards</span><span>${last.items.length} played</span></div><div class="review-body">${last.items.length?last.items.map(item=>`<div class="review-row ${item.correct?'':'skipped'}"><span aria-hidden="true">${item.correct?'✓':'↷'}</span><span>${esc(item.word)}</span><small>${item.correct?'Correct':'Passed'}</small></div>`).join(''):'<div class="empty-review">No cards scored this turn. The next one’s yours.</div>'}</div></div><button class="primary lime" id="next-turn">${isFinal?'Reveal the winner':'Next player'}</button></section></div>`;
    bindQuit();$('#next-turn').onclick=()=>{if(isFinal){match.phase='winner';saveMatch();winner();}else{match.turn++;ready();}window.scrollTo(0,0);};
  }
  function winner(){
    pageMode();const max=Math.max(...match.scores),winners=match.names.filter((_,i)=>match.scores[i]===max),ranked=match.names.map((name,i)=>({name,i,score:match.scores[i]})).sort((a,b)=>b.score-a.score);
    app.innerHTML=`<div class="game-shell"><section class="round-result"><div class="result-icon" aria-hidden="true">🏆</div><p class="eyebrow">${match.rounds*4} TURNS. ONE VERY GOOD HANGOUT.</p><h2>${winners.length===1?`${esc(winners[0])} takes the crown.`:'We have a shared crown.'}</h2><p>${winners.length===1?'Elite guessing. Questionable clues. A deserved victory.':`${winners.map(esc).join(' & ')} tied with ${max} ${max===1?'point':'points'}.`}</p><div class="leaderboard">${ranked.map((p,j)=>`<div class="leader-row ${p.score===max?'winner':''}"><span class="rank">${j>0&&ranked[j-1].score===p.score?ranked.findIndex(v=>v.score===p.score)+1:j+1}</span>${avatar(p.i)}<span class="leader-name">${esc(p.name)}</span><span class="leader-score">${p.score} <small>PTS</small></span></div>`).join('')}</div><div class="end-actions"><button class="primary lime" id="rematch">Rematch, obviously</button><button class="secondary" id="new-game">Switch it up</button></div><p class="button-note">Rematch keeps your settings and rotates the starting player.</p></section><div class="confetti" aria-hidden="true">${Array.from({length:30},(_,i)=>`<i style="--x:${(i*37)%100}%;--c:${colors[i%4]};--r:${i*31}deg;--t:${2+i%4*.5}s;--d:${i%7*.2}s"></i>`).join('')}</div></div>`;
    $('#rematch').onclick=()=>{match={...match,names:[...match.names.slice(1),match.names[0]],scores:[0,0,0,0],history:[],last:null,turn:0,phase:'ready'};saveMatch();ready();window.scrollTo(0,0);};$('#new-game').onclick=reset;
  }
  document.addEventListener('keydown',e=>{
    if(!live||!$('#word')||e.repeat||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
    if(e.code==='Space'){e.preventDefault();live.paused?resume():pause();}
    else if(!live.paused&&e.key==='ArrowRight'){e.preventDefault();mark(true);}
    else if(!live.paused&&e.key==='ArrowLeft'){e.preventDefault();mark(false);}
    else if(e.key==='Escape')pause();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if($('#word'))pause();else if(live){clearInterval(countdownTimer);ready();}}});
  $('#help-button').onclick=()=>$('#help').showModal();$('#close-help').onclick=()=>$('#help').close();$('#help-done').onclick=()=>$('#help').close();
  $('#help').addEventListener('click',e=>{if(e.target===$('#help')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
  if(match){if(match.phase==='result'&&match.last)result();else if(match.phase==='winner')winner();else ready();}else setup();
})();

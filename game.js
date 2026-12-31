(() => {
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);
  const ui = {balance:$('balance'),rep:$('reputation'),repFill:$('repFill'),title:$('missionTitle'),eyebrow:$('missionEyebrow'),tag:$('tripTag'),name:$('passengerName'),avatar:$('avatar'),detail:$('missionDetail'),distance:$('distance'),distanceLabel:$('distanceLabel'),progress:$('missionProgress'),cueText:$('cueText'),cueSub:$('cueSub'),cueMeters:$('cueMeters'),cueArrow:$('cueArrow'),action:$('actionButton'),status:$('tripStatus'),speed:$('speed'),needle:$('needle'),gear:$('gear'),wheel:$('wheel'),street:$('streetName'),clock:$('clock'),toast:$('toast'),sound:$('soundButton')};
  let W=innerWidth,H=innerHeight,DPR=1, now=0,last=performance.now(), uiTimer=0, toastTimer=0;
  const names=['Марина','Илья','Светлана','Андрей','Ольга','Денис'];
  const stops=['Библиотека','Центр','5-я Садовая','Тихий сквер','Старый вокзал','Театр'];
  const streets=['УЛИЦА САДОВАЯ','ПРОСПЕКТ МИРА','ТИХАЯ НАБЕРЕЖНАЯ','УЛИЦА ЛЕСНАЯ'];
  const game={world:0,speed:0,lateral:0,steer:0,brake:0,gas:0,balance:1240,rep:78,trip:1,state:'pickup',target:180,targetStart:0,passenger:0,dest:0,crashLock:0,offroadLock:0,night:0,radio:true,started:false};
  const controls={left:false,right:false,gas:false,brake:false};
  const traffic=Array.from({length:7},(_,i)=>({z:170+i*185,lane:(i%2===0?-0.48:0.48),speed:8+(i%3)*1.5,color:['#69746f','#767064','#626d77','#806d62'][i%4],seed:i}));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const mix=(a,b,t)=>a+(b-a)*t;
  const curveAt=d=>Math.sin(d*.0042)*.24+Math.sin(d*.011)*.045;
  const roadAt=d=>curveAt(d)*W*.42;
  const roadHalf=t=>W*(.085+.395*t);
  const project=(d)=>{const t=1/(1+Math.max(0,d)/95);const horizon=H*.355;const bottom=H*.795;return {t,y:horizon+(bottom-horizon)*t,cx:W*.5+roadAt(game.world+d)*t,half:roadHalf(t)};};
  function resize(){W=innerWidth;H=innerHeight;DPR=Math.min(devicePixelRatio||1,1.8);canvas.width=Math.round(W*DPR);canvas.height=Math.round(H*DPR);canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0)}
  addEventListener('resize',resize);resize();
  function fillPoly(points,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);ctx.closePath();ctx.fill()}
  function roundRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
  function background(){
    const sky=ctx.createLinearGradient(0,0,0,H*.52);sky.addColorStop(0,'#2a373a');sky.addColorStop(.64,'#69716e');sky.addColorStop(1,'#a09a88');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    const glow=ctx.createRadialGradient(W*.52,H*.34,5,W*.52,H*.36,W*.52);glow.addColorStop(0,'rgba(226,192,139,.26)');glow.addColorStop(1,'rgba(182,177,153,0)');ctx.fillStyle=glow;ctx.fillRect(0,H*.1,W,H*.48);
    const ground=ctx.createLinearGradient(0,H*.34,0,H*.84);ground.addColorStop(0,'#62675d');ground.addColorStop(.22,'#404a43');ground.addColorStop(1,'#222c29');ctx.fillStyle=ground;ctx.fillRect(0,H*.34,W,H*.5);
    // Quiet, layered roofline at the horizon
    for(let side=0;side<2;side++)for(let i=0;i<15;i++){const f=i/15;const x=side===0?f*W*.49:W*(.51+f*.49);const ww=18+(i*17%38);const hh=24+(i*31%49);const y=H*.355-hh*.48;ctx.fillStyle=i%3===0?'#384447':'#414b4a';ctx.fillRect(x,y,ww,hh);ctx.fillStyle='rgba(232,190,126,.36)';for(let r=0;r<2;r++)for(let c=0;c<2;c++)if((i+r+c)%3===0)ctx.fillRect(x+4+c*8,y+5+r*9,3,4)}
  }
  function drawRoad(){
    const horizon=H*.355;const max=480;
    for(let d=max;d>0;d-=8){const a=project(d),b=project(Math.max(0,d-8));
      fillPoly([[0,a.y],[a.cx-a.half,a.y],[b.cx-b.half,b.y],[0,b.y]],Math.floor((game.world+d)/30)%2?'#34413b':'#39443d');
      fillPoly([[a.cx+a.half,a.y],[W,a.y],[W,b.y],[b.cx+b.half,b.y]],Math.floor((game.world+d)/30)%2?'#354039':'#3b463e');
      fillPoly([[a.cx-a.half,a.y],[a.cx+a.half,a.y],[b.cx+b.half,b.y],[b.cx-b.half,b.y]],Math.floor((game.world+d)/24)%2?'#42484a':'#454b4d');
      const edgeA=Math.max(1.2,a.t*3),edgeB=Math.max(1.2,b.t*3);
      fillPoly([[a.cx-a.half,a.y],[a.cx-a.half+edgeA,a.y],[b.cx-b.half+edgeB,b.y],[b.cx-b.half,b.y]],'#b39a70');
      fillPoly([[a.cx+a.half-edgeA,a.y],[a.cx+a.half,a.y],[b.cx+b.half,b.y],[b.cx+b.half-edgeB,b.y]],'#b39a70');
      if(Math.floor((game.world+d)/27)%2===0){for(const lane of [-.34,.34]){const xa=a.cx+a.half*lane,xb=b.cx+b.half*lane,wa=Math.max(1,a.t*1.6),wb=Math.max(1,b.t*1.6);fillPoly([[xa-wa,a.y],[xa+wa,a.y],[xb+wb,b.y],[xb-wb,b.y]],'rgba(219,214,195,.72)')}}
    }
    // Far lamps and small reflective road studs
    for(let d=420;d>13;d-=46){const p=project(d),side=(Math.floor((game.world+d)/46)%2?1:-1),x=p.cx+side*(p.half+W*.025*p.t);const sc=p.t;ctx.fillStyle='rgba(238,192,121,'+(.12+.26*sc)+')';ctx.beginPath();ctx.arc(x,p.y-46*sc,15*sc,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d5b881';ctx.fillRect(x-1*sc,p.y-45*sc,2*sc,45*sc)}
    // soft headlight wash on the asphalt
    const beam=ctx.createRadialGradient(W*.5,H*.77,4,W*.5,H*.76,W*.47);beam.addColorStop(0,'rgba(231,213,167,.15)');beam.addColorStop(.55,'rgba(218,207,168,.065)');beam.addColorStop(1,'rgba(218,207,168,0)');ctx.fillStyle=beam;ctx.fillRect(W*.12,H*.42,W*.76,H*.38);
    ctx.strokeStyle='rgba(246,219,168,.8)';ctx.lineWidth=1;for(let i=0;i<5;i++){const p=project(16+i*20);ctx.globalAlpha=.16*(1-i/6);ctx.beginPath();ctx.arc(p.cx,p.y,2+i*.55,0,Math.PI*2);ctx.stroke()}ctx.globalAlpha=1;
    void horizon;
  }
  function building(d,side,index){const p=project(d);if(p.y>H*.78)return;const seed=index*19+side*7;const scale=p.t;const bw=(37+(seed%5)*8)*scale,bh=(67+(seed%7)*10)*scale;const gap=(12+(seed%4)*5)*scale;const x=p.cx+side*(p.half+gap+bw*.48);const y=p.y;
    const palette=['#4a4b45','#56544a','#4c5350','#5b5149'];ctx.fillStyle=palette[index%palette.length];ctx.fillRect(x-bw/2,y-bh,bw,bh);ctx.fillStyle='rgba(24,31,31,.65)';ctx.fillRect(x-bw/2,y-bh,bw,3*scale);
    const cols=Math.max(1,Math.floor(bw/(12*scale))),rows=Math.max(1,Math.floor(bh/(17*scale)));
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const lit=((index*13+c*7+r*3+side*11)%6)<2;if(lit){ctx.fillStyle=(r+c)%2?'rgba(234,190,123,.74)':'rgba(224,175,112,.53)';ctx.fillRect(x-bw/2+(c+.35)*bw/cols,y-bh+(r+.35)*bh/rows,Math.max(1,3.8*scale),Math.max(1,5.5*scale))}}
    ctx.fillStyle='rgba(25,34,32,.65)';ctx.fillRect(x-bw*.13,y-bh*.24,bw*.26,bh*.24);
  }
  function lamp(d,side){const p=project(d),s=p.t,x=p.cx+side*(p.half+W*.035*s),h=72*s;ctx.strokeStyle='rgba(39,47,45,.95)';ctx.lineWidth=Math.max(.7,2*s);ctx.beginPath();ctx.moveTo(x,p.y);ctx.lineTo(x,p.y-h);ctx.lineTo(x+side*15*s,p.y-h-4*s);ctx.stroke();ctx.fillStyle='rgba(248,201,129,'+(.22+.36*s)+')';ctx.beginPath();ctx.arc(x+side*15*s,p.y-h-4*s,10*s,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f0cb8c';ctx.beginPath();ctx.arc(x+side*15*s,p.y-h-4*s,2.4*s,0,Math.PI*2);ctx.fill()}
  function scenery(){const first=Math.floor(game.world/38);for(let n=13;n>=-1;n--){const ix=first+n;const d=ix*38-game.world;if(d<5||d>440)continue;building(d,-1,ix);building(d,1,ix+3);if(ix%2===0)lamp(d,(ix%4===0)?-1:1)}
    // Stop marker: warm, readable from the road
    const d=game.target-game.world;if(d>4&&d<330){const p=project(d),side=-1,x=p.cx+side*(p.half+24*p.t),y=p.y;const txt=game.state==='pickup'?stops[game.passenger%stops.length]:stops[game.dest%stops.length];ctx.save();ctx.translate(x,y);const s=p.t;ctx.fillStyle='#2e3b39';ctx.fillRect(-2*s,-48*s,4*s,48*s);ctx.fillStyle='#e6b96f';roundRect(-38*s,-75*s,76*s,25*s,4*s);ctx.fill();ctx.fillStyle='#252924';ctx.font=`${Math.max(5,8*s)}px Manrope`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt.toUpperCase(),0,-62.5*s);ctx.restore();}
  }
  function drawCar(car,d){const p=project(d);if(d<3||p.y>H*.78)return;const x=p.cx+p.half*car.lane,y=p.y,sc=p.t,w=54*sc,h=68*sc;if(w<2)return;ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(9,12,12,.36)';ctx.beginPath();ctx.ellipse(0,0,w*.7,h*.18,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#242c2d';roundRect(-w*.54,-h*.83,w*1.08,h*.75,w*.16);ctx.fill();ctx.fillStyle=car.color;roundRect(-w*.46,-h*.85,w*.92,h*.65,w*.18);ctx.fill();fillPoly([[-w*.38,-h*.59],[-w*.3,-h*.83],[w*.3,-h*.83],[w*.38,-h*.59]],'#435052');ctx.fillStyle='rgba(199,211,202,.22)';ctx.fillRect(-w*.03,-h*.79,w*.06,h*.18);ctx.fillStyle='#bd5147';roundRect(-w*.43,-h*.31,w*.16,h*.11,2*sc);ctx.fill();roundRect(w*.27,-h*.31,w*.16,h*.11,2*sc);ctx.fill();ctx.fillStyle='rgba(252,90,66,.22)';ctx.beginPath();ctx.arc(-w*.35,-h*.25,8*sc,0,Math.PI*2);ctx.arc(w*.35,-h*.25,8*sc,0,Math.PI*2);ctx.fill();ctx.restore()}
  function draw(){
    ctx.clearRect(0,0,W,H);background();drawRoad();scenery();
    for(const car of traffic){const d=car.z-game.world;if(d>3&&d<430)drawCar(car,d)}
    // First-person windshield framing: thin roof pillars and a compact dashboard glow.
    ctx.fillStyle='rgba(10,15,16,.92)';
    ctx.beginPath();ctx.moveTo(0,H*.66);ctx.lineTo(W*.025,H*.66);ctx.lineTo(W*.09,H*.92);ctx.lineTo(0,H*.92);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(W,H*.66);ctx.lineTo(W*.975,H*.66);ctx.lineTo(W*.91,H*.92);ctx.lineTo(W,H*.92);ctx.closePath();ctx.fill();
    const dash=ctx.createLinearGradient(0,H*.82,0,H);dash.addColorStop(0,'rgba(29,35,33,.25)');dash.addColorStop(.25,'rgba(8,12,12,.94)');dash.addColorStop(1,'#080b0c');ctx.fillStyle=dash;ctx.fillRect(0,H*.82,W,H*.18);
    ctx.strokeStyle='rgba(205,211,196,.12)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(W*.5-H*.08,H*.9);ctx.lineTo(W*.5-H*.025,H*.78);ctx.moveTo(W*.5+H*.08,H*.9);ctx.lineTo(W*.5+H*.025,H*.78);ctx.stroke();
    if(game.speed>1){ctx.strokeStyle='rgba(226,224,205,.12)';ctx.lineWidth=1;for(let i=0;i<18;i++){const x=((i*173+now*.026)%W),y=((i*89+now*.11)%(H*.66));if(y>H*.29){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3,y+8);ctx.stroke()}}}
  }
  function toast(message){ui.toast.textContent=message;ui.toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove('show'),2100)}
  function setRep(v){game.rep=clamp(v,0,100)}
  let audioCtx=null,engineOsc=null,engineFilter=null,engineGain=null,radioOsc=null,radioOsc2=null,radioGain=null,radioSecondGain=null,audioReady=false;
  function startAudio(){if(audioCtx){if(audioCtx.state==='suspended')audioCtx.resume();return}try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();engineOsc=audioCtx.createOscillator();engineOsc.type='sawtooth';engineFilter=audioCtx.createBiquadFilter();engineFilter.type='lowpass';engineFilter.frequency.value=210;engineGain=audioCtx.createGain();engineGain.gain.value=.0001;engineOsc.connect(engineFilter).connect(engineGain).connect(audioCtx.destination);engineOsc.start();radioOsc=audioCtx.createOscillator();radioOsc.type='triangle';radioGain=audioCtx.createGain();radioGain.gain.value=game.radio?.013:.0001;radioOsc.frequency.value=196;radioOsc.connect(radioGain).connect(audioCtx.destination);radioOsc.start();radioOsc2=audioCtx.createOscillator();radioOsc2.type='sine';radioOsc2.frequency.value=246.94;const g2=audioCtx.createGain();g2.gain.value=game.radio?.008:.0001;radioOsc2.connect(g2).connect(audioCtx.destination);radioOsc2.start();radioSecondGain=g2;audioReady=true}catch(e){audioReady=false}}
  function engineAudio(){if(!audioCtx||!audioReady)return;const t=audioCtx.currentTime;engineOsc.frequency.setTargetAtTime(54+game.speed*7.2,t,.08);engineFilter.frequency.setTargetAtTime(130+game.speed*18,t,.1);engineGain.gain.setTargetAtTime(game.started?.035:.0001,t,.15);const vol=game.radio?.013:.0001;radioGain.gain.setTargetAtTime(vol,t,.3);radioSecondGain.gain.setTargetAtTime(vol*.62,t,.3)}
  function chime(){if(!audioCtx)return;const osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),t=audioCtx.currentTime;osc.type='sine';osc.frequency.setValueAtTime(660,t);osc.frequency.exponentialRampToValueAtTime(990,t+.18);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.08,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+.4);osc.connect(gain).connect(audioCtx.destination);osc.start(t);osc.stop(t+.42)}
  function beginTrip(){
    if(game.state==='pickup'){game.state='dropoff';game.dest=(game.passenger+1)%stops.length;game.target=game.world+420;game.targetStart=game.world;toast('Пассажир в салоне · едем к остановке');chime()}
    else{const reward=320+Math.round(game.rep*1.1);game.balance+=reward;setRep(game.rep+2);game.trip++;game.passenger=(game.passenger+1)%names.length;game.state='pickup';game.target=game.world+260;game.targetStart=game.world;toast(`Поездка завершена · +${reward} ₽`);chime()}
  }
  function setControl(name,value){if(!(name in controls))return;controls[name]=value;if(value){game.started=true;startAudio()}}
  function collide(){game.crashLock=1.5;game.speed*=.34;game.balance=Math.max(0,game.balance-110);setRep(game.rep-5);toast('ДТП · штраф 110 ₽ · ведите аккуратнее')}
  function update(dt){
    const steerTarget=(controls.right?1:0)-(controls.left?1:0);game.steer=mix(game.steer,steerTarget,1-Math.exp(-dt*8));game.gas=controls.gas?1:0;game.brake=controls.brake?1:0;
    const acceleration=game.gas*3.15-game.brake*7.2-(game.gas?0:1.15)-game.speed*.105;game.speed=clamp(game.speed+acceleration*dt,0,16.2);
    if(Math.abs(game.steer)>.02)game.lateral+=game.steer*(.12+game.speed*.055)*dt;else game.lateral*=Math.exp(-dt*.26);game.lateral=clamp(game.lateral,-1.45,1.45);game.world+=game.speed*dt;
    for(const car of traffic){car.z+=car.speed*dt;if(car.z<game.world-24){car.z=game.world+560+car.seed*27;car.lane=((Math.floor(car.z/160)+car.seed)%2===0?-.48:.48)}const d=car.z-game.world;if(d>0&&d<4.2&&Math.abs(game.lateral-car.lane)<.29&&game.crashLock<=0)collide()}
    game.crashLock-=dt;game.offroadLock-=dt;
    if(Math.abs(game.lateral)>1.08){game.speed=Math.max(0,game.speed-dt*3.6);if(game.offroadLock<=0){setRep(game.rep-1);game.offroadLock=4;toast('Осторожно · вы съехали с полосы')}}
    const remaining=game.target-game.world;if(remaining<-18&&(game.state==='pickup'||game.state==='dropoff')){game.target=game.world+110;game.targetStart=game.world;toast('Остановка позади · следующая точка маршрута')}
    const near=game.target-game.world<=28&&game.target-game.world>=-18;ui.action.hidden=!near;
    if(near)ui.action.innerHTML=(game.speed>2.2?'Снизьте скорость':'Остановиться')+' <span>↗</span>';
    if(uiTimer<=0){updateHud();uiTimer=.12}else uiTimer-=dt;engineAudio();
  }
  function updateHud(){
    const d=Math.max(0,game.target-game.world),kmh=Math.round(game.speed*3.6);ui.speed.textContent=kmh;ui.needle.style.transform=`rotate(${-125+Math.min(kmh,120)/120*250}deg)`;ui.gear.textContent=game.speed<.15?'P':kmh<15?'1':kmh<34?'2':kmh<52?'3':'4';ui.wheel.style.transform=`rotate(${game.steer*34}deg)`;
    ui.balance.textContent=Math.round(game.balance).toLocaleString('ru-RU')+' ₽';ui.rep.textContent=Math.round(game.rep)+'%';ui.repFill.style.width=game.rep+'%';
    const passenger=names[game.passenger%names.length],pickupStop=stops[game.passenger%stops.length],dropStop=stops[game.dest%stops.length];
    if(game.state==='pickup'){ui.title.textContent='Подбери пассажира';ui.eyebrow.textContent='ТЕКУЩИЙ ЗАКАЗ';ui.name.textContent=passenger;ui.avatar.textContent=passenger[0];ui.detail.textContent=`Остановка «${pickupStop}»`;ui.distanceLabel.textContent='ДО ПАССАЖИРА';ui.cueText.textContent='ЕДЬТЕ К ОСТАНОВКЕ';ui.cueSub.textContent=`Заберите · ${passenger}`;ui.status.innerHTML='ЗАКАЗ ОЖИДАЕТ <i></i>'}
    else{ui.title.textContent='Доставь пассажира';ui.eyebrow.textContent='ПАССАЖИР В САЛОНЕ';ui.name.textContent=passenger;ui.avatar.textContent=passenger[0];ui.detail.textContent=`Остановка «${dropStop}»`;ui.distanceLabel.textContent='ДО ВЫСАДКИ';ui.cueText.textContent='СЛЕДУЙТЕ К ОСТАНОВКЕ';ui.cueSub.textContent='Плавно · без резких манёвров';ui.status.innerHTML='ПАССАЖИР В САЛОНЕ <i></i>'}
    ui.tag.textContent='ЗАКАЗ '+String(game.trip).padStart(2,'0');ui.distance.textContent=Math.round(d).toLocaleString('ru-RU');ui.cueMeters.textContent=Math.round(d).toLocaleString('ru-RU');const total=game.state==='pickup'?180:420;ui.progress.style.width=(100-clamp(d/total*100,0,100))+'%';
    const curve=curveAt(game.world+d+45)-curveAt(game.world+35);ui.cueArrow.textContent=curve<-.035?'↖':curve>.035?'↗':'↑';ui.street.textContent=streets[Math.floor(game.world/480)%streets.length];const mins=(42+Math.floor(game.world/1000*3))%60;ui.clock.textContent=`19:${String(mins).padStart(2,'0')}`;
  }

  function frame(time){
    const dt=Math.min(.033,(time-last)/1000||0);last=time;now=time;
    update(dt);draw();requestAnimationFrame(frame);
  }

  const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',Space:'brake'};
  addEventListener('keydown',e=>{const control=keyMap[e.code];if(control){e.preventPreventDefault?.();e.preventDefault();setControl(control,true)}});
  addEventListener('keyup',e=>{const control=keyMap[e.code];if(control){e.preventDefault();setControl(control,false)}});
  addEventListener('blur',()=>{for(const key in controls)controls[key]=false});

  for(const button of document.querySelectorAll('[data-control]')){
    const control=button.dataset.control;
    const press=e=>{e.preventDefault();button.setPointerCapture?.(e.pointerId);setControl(control,true)};
    const release=e=>{e.preventDefault();setControl(control,false)};
    button.addEventListener('pointerdown',press);
    button.addEventListener('pointerup',release);
    button.addEventListener('pointercancel',release);
    button.addEventListener('lostpointercapture',()=>setControl(control,false));
  }

  ui.action.addEventListener('click',()=>{
    startAudio();
    if(ui.action.hidden)return;
    if(game.speed>2.2){toast('Сначала полностью остановитесь');return}
    beginTrip();
  });
  ui.sound.addEventListener('click',()=>{
    startAudio();game.radio=!game.radio;
    ui.sound.classList.toggle('muted',!game.radio);
    ui.sound.title=game.radio?'Звук включен':'Звук выключен';
    toast(game.radio?'Радио включено':'Радио выключено');
  });

  updateHud();draw();requestAnimationFrame(frame);
})();


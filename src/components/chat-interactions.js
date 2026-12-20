import { modelStore } from '@/lib/model-store';
import { providerLogoMarkup } from './provider-logo';
import { providerLabel } from '@/lib/model-providers';
import { settingsStore } from '@/lib/settings-store';
import { pickGreeting } from '@/lib/greetings';

export function initializeInterface() {
  const cleanups = [];
  const timers = new Set();
  const frames = new Set();
  const setTimeout = (fn, ms) => { const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const clearTimeout = id => { window.clearTimeout(id); timers.delete(id); };
  const requestAnimationFrame = fn => { const id = window.requestAnimationFrame(time => { frames.delete(id); fn(time); }); frames.add(id); return id; };
  const cancelAnimationFrame = id => { window.cancelAnimationFrame(id); frames.delete(id); };
  function on(target, event, listener, options) {
    target.addEventListener(event, listener, options);
    cleanups.push(() => target.removeEventListener(event, listener, options));
  }

  var root=document.documentElement,key='theme';
  var saved=null;try{saved=localStorage.getItem(key)}catch(e){}
  var sysMq=window.matchMedia?matchMedia('(prefers-color-scheme: light)'):null;
  function sysTheme(){return sysMq&&sysMq.matches?'light':'dark'}
  root.setAttribute('data-theme',saved==='light'||saved==='dark'?saved:sysTheme());
  if(sysMq&&sysMq.addEventListener)on(sysMq,'change',function(){var s=null;try{s=localStorage.getItem(key)}catch(e){}if(s!=='light'&&s!=='dark')root.setAttribute('data-theme',sysTheme())});
  var chips=document.getElementById('chips');
  function chipsEdge(){var max=chips.scrollWidth-chips.clientWidth,l=Math.min(56,chips.scrollLeft),r=Math.min(56,Math.max(0,max-chips.scrollLeft));chips.style.setProperty('--fl',l+'px');chips.style.setProperty('--fr',(max>0?r:0)+'px')}
  on(chips,'scroll',chipsEdge,{passive:true});
  on(window,'resize',chipsEdge);
  // Las sugerencias están ocultas en el inicio (display:none) y miden 0 al montar: sin esto el difuminado
  // del final no aparecía hasta hacer scroll. Se recalcula cuando se muestran, cambian de tamaño o carga la fuente.
  if(window.ResizeObserver){var chipsRo=new ResizeObserver(chipsEdge);chipsRo.observe(chips);cleanups.push(function(){chipsRo.disconnect()})}
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(chipsEdge);
  on(chips,'wheel',function(e){
    if(chips.scrollWidth<=chips.clientWidth)return;
    if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){chips.scrollLeft+=e.deltaY;e.preventDefault()}
  },{passive:false});
  chipsEdge();

  var app=document.querySelector('.app'),reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches,loadT,revT;
  var order=[].slice.call(document.querySelectorAll('.sb-in>*,.titlebar>.tb'));
  order.forEach(function(el,i){el.style.setProperty('--i',Math.min(i,10))});
  [['.crumb',1],['.bubble',2],['.msg',3],['.cw',4]].forEach(function(a){var e=document.querySelector(a[0]);if(e)e.style.setProperty('--i',a[1])});
  function load(full,ms){
    clearTimeout(loadT);clearTimeout(revT);
    app.classList.remove('is-revealing','is-revealing-main');
    app.classList.add('is-loading-main');if(full)app.classList.add('is-loading');
    app.setAttribute('aria-busy','true');
    loadT=setTimeout(function(){
      app.classList.remove('is-loading','is-loading-main');app.removeAttribute('aria-busy');
      if(!reduce){app.classList.add('is-revealing-main');if(full)app.classList.add('is-revealing');
        revT=setTimeout(function(){app.classList.remove('is-revealing','is-revealing-main')},1200)}
    },ms);
  }
  load(true,reduce?400:2000);

  /* ── vistas: chat / bienvenida ── */
  var crumbEnd=document.querySelector('.crumb span:last-child'),chatTitle=crumbEnd.textContent,
      chatsItem=document.querySelector('.chat.chats-item'),accName=document.querySelector('.acc-name').textContent,
      wsName=document.querySelector('.ws .wn').textContent;
  document.getElementById('wspickName').textContent=wsName;
  var hl=document.getElementById('homeLogo');
  hl.insertAdjacentHTML('beforeend',document.querySelector('svg.logo').innerHTML);
  function cancelLoad(){clearTimeout(loadT);app.classList.remove('is-loading','is-loading-main');app.removeAttribute('aria-busy')}
  function showView(v){
    var home=v==='home';
    app.classList.toggle('view-home',home);
    crumbEnd.textContent=home?'New Conversation':chatTitle;
    if(chatsItem)chatsItem.classList.toggle('active',!home);
    if(modelOpen)setModelMenu(false);
    if(!home&&incog)setIncognito(false);
    logoGL(home);
  }

  /* ── modo incógnito: panel oscuro + saludo propio ── */
  var incog=false,homeTitle=document.getElementById('homeTitle'),incogBtn=document.getElementById('incogBtn');
  var greeting='',greetName=null;
  function rollGreeting(){var show=settingsStore.get().showNameInGreeting;greetName=show;greeting=pickGreeting({hour:new Date().getHours(),name:accName,showName:show,avoid:greeting})}
  function setHomeTitle(){homeTitle.textContent=incog?'You\u2019re incognito':greeting}
  rollGreeting();
  function setIncognito(on){
    if(on===incog)return;
    incog=on;
    app.classList.toggle('incognito',on);
    incogBtn.setAttribute('aria-pressed',on?'true':'false');
    incogBtn.dataset.tip=incogBtn.ariaLabel=on?'Salir del modo incógnito (Esc)':'Abrir modo incógnito';
    setHomeTitle();
    clearTimeout(revT);app.classList.remove('is-revealing','is-revealing-main');void app.offsetWidth;
    if(!reduce){app.classList.add('is-revealing-main');revT=setTimeout(function(){app.classList.remove('is-revealing-main')},1200)}
  }
  setHomeTitle();
  /* Un saludo nuevo cada vez que se vuelve a la pantalla de inicio (la clase la cambia React). */
  var wasHome=app.classList.contains('view-home');
  var homeObserver=new MutationObserver(function(){var nowHome=app.classList.contains('view-home');if(nowHome&&!wasHome){rollGreeting();setHomeTitle()}wasHome=nowHome});
  homeObserver.observe(app,{attributes:true,attributeFilter:['class']});
  cleanups.push(function(){homeObserver.disconnect()});
  cleanups.push(settingsStore.subscribe(function(){if(settingsStore.get().showNameInGreeting!==greetName){rollGreeting();setHomeTitle()}}));
  function toggleIncog(){setIncognito(!incog)}
  on(incogBtn,'click',toggleIncog);
  on(incogBtn,'keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleIncog()}});
  on(document,'keydown',function(e){if(e.key==='Escape'&&incog&&!modelOpen&&!dialogOpen())setIncognito(false)});

  /* ── popover de modelo: modelos propios del usuario ── */
  var modelBtn=document.querySelector('.model'),mmw=document.getElementById('mmw'),mm=document.getElementById('mm'),
      msT=document.getElementById('msT'),modelOpen=false,mmView='main',confirmId=null;
  var EFFORTS=['Low','Medium','High','Max'];
  var ST={effort:'High'};
  function ic(d,w,cls){return '<svg class="'+cls+'" width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'}
  var CK=ic('<path d="M20 6 9 17l-5-5"/>',15,'ck'),PLUS=ic('<path d="M12 5v14"/><path d="M5 12h14"/>',15,'pl'),XI=ic('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',13,'xi'),PEN=ic('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',13,'pen');
  function esc(v){return String(v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function dialogOpen(){return !!document.querySelector('.amd,.sp')}
  function renderMenu(){
    var snap=modelStore.getSnapshot(),h='';
    if(snap.loading) h+='<div class="mm-empty" role="status">Cargando tus modelos de Cloud…</div>';
    if(snap.pending) h+='<div class="mm-empty" role="status">Sincronizando con Cloud…</div>';
    if(snap.error) h+='<div class="mm-empty mm-error" role="alert">'+esc(snap.error)+'</div><button class="mm-r" type="button" data-retry="1">Reintentar sincronización</button>';
    if(!snap.models.length){
      h+='<div class="mm-empty"><b>Conecta tu propio modelo</b><span>Usa la API key de tu proveedor (OpenAI, Anthropic, Google, OpenRouter y más). Detectamos el proveedor por ti.</span></div>';
    }else{
      snap.models.forEach(function(m){
        var sel=m.id===snap.selectedId,ask=confirmId===m.id;
        h+='<div class="mm-line"><button class="mm-r opt'+(sel?' sel':'')+'" type="button" role="menuitemradio" aria-checked="'+sel+'" data-pick="'+esc(m.id)+'" '+(snap.pending?'disabled':'')+'>'+providerLogoMarkup(m.provider)+'<span class="mm-nm"><span class="mm-n">'+esc(m.name)+'</span><small>'+esc(providerLabel(m.provider))+'</small></span>'+CK+'</button>'
          +'<button class="mm-del mm-edit" type="button" aria-label="Editar '+esc(m.name)+'" data-tip="Editar modelo" data-edit="'+esc(m.id)+'">'+PEN+'</button>'
          +'<button class="mm-del'+(ask?' ask':'')+'" type="button" aria-label="'+(ask?'Confirmar: eliminar ':'Eliminar ')+esc(m.name)+'" data-tip="'+(ask?'Pulsa de nuevo para eliminar':'Eliminar modelo')+'" data-remove="'+esc(m.id)+'">'+(ask?'<span>Eliminar</span>':XI)+'</button></div>';
      });
      h+='<div class="mm-sep"></div>';
    }
    h+='<button class="mm-r mm-add" type="button" role="menuitem" data-add="1">'+PLUS+'<b>Agregar modelo propio</b></button>';
    mm.innerHTML=h;
  }
  function syncBtn(){
    var m=modelStore.selected();
    modelBtn.classList.toggle('empty',!m);
    modelBtn.querySelector('span:not(.lvl)').textContent=m?m.name:'Add provider';
    var logo=modelBtn.querySelector('.model-provider-logo');
    if(logo) logo.innerHTML=m?providerLogoMarkup(m.provider,15):'';
    modelBtn.querySelector('.lvl').textContent=m?providerLabel(m.provider):'';
  }
  function setModelMenu(open){
    modelOpen=open;mmw.classList.toggle('open',open);modelBtn.classList.toggle('open',open);modelBtn.setAttribute('aria-expanded',open?'true':'false');
    if(open){mmw.classList.remove('adv');mmView='main';confirmId=null;renderMenu()}else{ /* Preserve the displayed content through its closing transition. */ }
    syncLoop();
  }
  on(mmw,'click',function(e){
    e.stopPropagation();
    var t=e.target.closest('[data-pick],[data-remove],[data-edit],[data-add],[data-retry]');if(!t||!mm.contains(t))return;
    if(t.dataset.retry){void modelStore.reload();return}
    if(modelStore.getSnapshot().pending||modelStore.getSnapshot().loading)return;
    if(t.dataset.add){setModelMenu(false);modelStore.openAdd();return}
    if(t.dataset.edit){setModelMenu(false);modelStore.openEdit(t.dataset.edit);return}
    if(t.dataset.remove){
      if(confirmId===t.dataset.remove){confirmId=null;modelStore.remove(t.dataset.remove).catch(function(){})}else{confirmId=t.dataset.remove;renderMenu()}
      return;
    }
    modelStore.select(t.dataset.pick).then(function(){setModelMenu(false);modelBtn.focus()}).catch(function(){});
  });
  cleanups.push(modelStore.subscribe(function(){renderMenu();syncBtn()}));
  function btnToggle(){if(modelOpen&&mmw.classList.contains('adv')){mmw.classList.remove('adv');syncLoop()}else setModelMenu(!modelOpen)}
  on(modelBtn,'click',function(e){e.stopPropagation();btnToggle()});
  on(modelBtn,'keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();btnToggle()}});
  on(document,'click',function(){if(modelOpen)setModelMenu(false)});
  on(document,'keydown',function(e){if(e.key==='Escape'&&modelOpen){if(mmw.classList.contains('adv')){mmw.classList.remove('adv');syncLoop()}else{setModelMenu(false);modelBtn.focus()}}});

  /* slider: se arrastra y encaja en 4 posiciones (= Effort); el relleno es un líquido WebGL */
  var KW=34,sIdx=2,targetP=2/3,dispP=2/3,raf=0,lastT=0,GL=null,dragging=false;
  function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
  function paintP(){msT.style.setProperty('--p',dispP.toFixed(4))}
  function running(){return modelOpen&&mmw.classList.contains('adv')}
  function setIdx(i){
    sIdx=clamp(i,0,3);msT.setAttribute('aria-valuenow',sIdx);msT.setAttribute('aria-valuetext',EFFORTS[sIdx]);
    [].forEach.call(msT.querySelectorAll('.ms-d'),function(d,n){d.classList.toggle('on',n<=sIdx)});
  }
  function commit(){ST.effort=EFFORTS[sIdx]}
  function setSlider(i,doCommit){setIdx(i);targetP=sIdx/3;if(doCommit!==false)commit();if(!running()){dispP=targetP;paintP()}}

  var VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS=[
'precision highp float;uniform vec2 uRes;uniform float uT;uniform float uC;',
'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
/* más octavas a medida que sube la complejidad */
'float fbm(vec2 p,float c){float a=.5,s=0.,n=0.;for(int i=0;i<5;i++){float w=1.;if(i>=2)w=clamp(c*5.-float(i-2)*1.2-1.,0.,1.);s+=a*w*vn(p);n+=a*w;p=p*2.03+vec2(7.1,3.7);a*=.5;}return s/n;}',
'void main(){',
' vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;float c=uC;',
' float gal=smoothstep(.3,1.,c);',
' float T=uT*(.35+.9*c);',
' vec2 p=vec2(uv.x*asp,uv.y)*1.5;',
' vec2 q=vec2(fbm(p+vec2(T*.2,-T*.12),c),fbm(p+vec2(-T*.15,T*.18)+5.2,c));',
' float wa=.55+1.7*c;',
' vec2 r=vec2(fbm(p+wa*q+vec2(1.7,9.2)+T*.1,c),fbm(p+wa*q+vec2(8.3,2.8)-T*.08,c));',
' vec2 pw=p+wa*r;float h=fbm(pw,c);',
' float e=.05;float hx=fbm(pw+vec2(e,0.),c),hy=fbm(pw+vec2(0.,e),c);',
/* tubo: normal cilíndrica + relieve del líquido */
' float y=uv.y*2.-1.;float tz=sqrt(max(.04,1.-y*y));',
' float bump=mix(.22,.9,smoothstep(0.,1.,c));',
' vec3 N=normalize(vec3(-(hx-h)/e*bump,-(hy-h)/e*bump+y*.95,tz*1.1));',
' vec3 col=mix(vec3(.03,.16,.62),vec3(.15,.46,1.),smoothstep(.25,.8,h));',
' col=mix(col,vec3(.02,.07,.34),smoothstep(.5,.92,r.x)*.65);',
/* morado galáctico */
' vec3 pur=mix(vec3(.26,.07,.64),vec3(.78,.34,1.),smoothstep(.25,.85,h));',
' col=mix(col,pur,gal*(.3+.7*smoothstep(.25,.75,r.y)));',
' float neb=smoothstep(.42,.82,r.x*r.y*2.4+.1*h);',
' col+=vec3(.5,.16,.92)*neb*gal*.45;',
' col+=vec3(.9,.45,1.)*pow(smoothstep(.55,.95,h),3.)*gal*.45;',
/* polvo estelar */
' vec2 g1=vec2(uv.x*asp+uT*.12*c,uv.y)*(16.+26.*c);',
' vec2 id=floor(g1),f=fract(g1)-.5;float rn=hash(id);',
' vec2 off=(vec2(hash(id+1.7),hash(id+9.1))-.5)*.6;',
' float on=step(1.-(.02+.16*c),rn);',
' float tw=.55+.45*sin(uT*(2.+rn*6.)+rn*40.);',
' float st=on*smoothstep(.2,.0,length(f-off))*tw;',
' vec2 g2=vec2(uv.x*asp-uT*.07*c,uv.y)*(40.+50.*c);',
' vec2 id2=floor(g2),f2=fract(g2)-.5;float rn2=hash(id2+3.3);',
' float dust=step(1.-(.01+.12*c),rn2)*smoothstep(.28,.0,length(f2))*(.4+.6*sin(uT*3.+rn2*60.));',
' col+=(vec3(.92,.85,1.)*st*1.25+vec3(.75,.55,1.)*dust*.7)*gal;',
/* luz */
' vec3 L=normalize(vec3(-.35,.65,.7));',
' col*=.62+.6*max(dot(N,L),0.);',
' float spec=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),34.);',
' float fres=pow(1.-N.z,2.);',
' col+=spec*.8+fres*.28*mix(vec3(.4,.62,1.),vec3(.78,.45,1.),gal);',
' col+=smoothstep(.55,.98,uv.y)*.09;',
' float liq=smoothstep(0.,1.1,c);',
' vec3 flatc=vec3(.12,.40,.90)*(.88+.18*tz)+smoothstep(.55,.98,uv.y)*.06;',
' col=mix(flatc,col,liq);',
' gl_FragColor=vec4(col,1.);}'
  ].join('\n');
  function ensureGL(){
    if(GL!==null)return;GL=false;
    var cv=document.getElementById('msGL'),gl=cv.getContext('webgl',{alpha:false,antialias:false});
    if(!gl){cv.style.display='none';return}
    function sh(t,src){var o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(o));return null}return o}
    var vs=sh(gl.VERTEX_SHADER,VS),fs=sh(gl.FRAGMENT_SHADER,FS);if(!vs||!fs){cv.style.display='none';return}
    var pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){cv.style.display='none';return}
    gl.useProgram(pr);
    var buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    var loc=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    GL={gl:gl,cv:cv,uRes:gl.getUniformLocation(pr,'uRes'),uT:gl.getUniformLocation(pr,'uT'),uC:gl.getUniformLocation(pr,'uC')};
  }
  function sizeGL(){
    if(!GL)return;var w=msT.clientWidth;if(!w)return;
    var dpr=Math.min(2,window.devicePixelRatio||1);
    GL.cv.style.width=w+'px';GL.cv.width=Math.round(w*dpr);GL.cv.height=Math.round(28*dpr);GL.gl.viewport(0,0,GL.cv.width,GL.cv.height);
  }
  function drawGL(t){if(!GL)return;GL.gl.uniform2f(GL.uRes,GL.cv.width,GL.cv.height);GL.gl.uniform1f(GL.uT,t);GL.gl.uniform1f(GL.uC,dispP);GL.gl.drawArrays(GL.gl.TRIANGLES,0,3)}
  function frame(now){
    raf=requestAnimationFrame(frame);
    var dt=Math.min(.05,(now-lastT)/1000);lastT=now;
    if(reduce)dispP=targetP;else{dispP+=(targetP-dispP)*(1-Math.exp(-dt*(dragging?30:12)));if(Math.abs(targetP-dispP)<.0004)dispP=targetP}
    paintP();drawGL(reduce?4.2:now/1000);
  }
  function syncLoop(){
    if(running()){
      if(!raf){ensureGL();sizeGL();lastT=performance.now();raf=requestAnimationFrame(frame)}
    }else if(raf){cancelAnimationFrame(raf);raf=0;dispP=targetP;paintP()}
  }
  on(window,'resize',function(){if(running())sizeGL()});

  function ratioAt(x){var r=msT.getBoundingClientRect();return clamp((x-r.left-KW/2)/(r.width-KW),0,1)}
  function moveTo(x){
    var pr=ratioAt(x);targetP=pr;
    var i=Math.round(pr*3);if(i!==sIdx||ST.effort!==EFFORTS[i]){setIdx(i);commit()}
  }
  on(msT,'pointerdown',function(e){
    dragging=true;msT.setPointerCapture(e.pointerId);msT.classList.add('drag');msT.focus({preventScroll:true});moveTo(e.clientX);e.preventDefault();
  });
  on(msT,'pointermove',function(e){if(dragging)moveTo(e.clientX)});
  function endDrag(){if(!dragging)return;dragging=false;msT.classList.remove('drag');targetP=sIdx/3}
  on(msT,'pointerup',endDrag);on(msT,'pointercancel',endDrag);
  on(msT,'keydown',function(e){
    var d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];
    if(d){e.preventDefault();setSlider(sIdx+d)}else if(e.key==='Home'){e.preventDefault();setSlider(0)}else if(e.key==='End'){e.preventDefault();setSlider(3)}
  });
  setIdx(sIdx);paintP();renderMenu();syncBtn();

  /* ── logo 3D: metal líquido animado (WebGL) ── */
  var G={ready:false,raf:0,mx:0,my:0,tx:0,ty:0};
  function initLogoGL(){
    var cv=document.getElementById('homeLogoGL'),gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:true,antialias:false});
    if(!gl)return false;
    var VS='attribute vec2 a;varying vec2 vUv;void main(){vUv=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
    var FS=[
'precision highp float;varying vec2 vUv;uniform sampler2D uT;uniform vec2 uPx;uniform float uTime;uniform vec2 uMouse;',
'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}',
'float hg(vec2 uv){vec4 t=texture2D(uT,uv);return t.g*.22+t.b*.6+t.a*1.2;}',
'void main(){',
' vec4 t=texture2D(uT,vUv);float m=t.r;if(m<.003){gl_FragColor=vec4(0.);return;}',
' float T=uTime;vec2 e=uPx*1.7;',
' float hx=hg(vUv+vec2(e.x,0.))-hg(vUv-vec2(e.x,0.));float hy=hg(vUv+vec2(0.,e.y))-hg(vUv-vec2(0.,e.y));',
' vec3 n=normalize(vec3(-hx*5.,-hy*5.,1.));',
' vec2 q=vUv*vec2(1.,.867)*2.6;',
' vec2 w=vec2(fbm(q+vec2(T*.07,-T*.05)),fbm(q+vec2(-T*.06,T*.08)+9.2))-.5;',
' n.xy+=w*.5;n=normalize(n);',
' vec2 p=(vUv-.5)*1.7+n.xy*1.05+uMouse*.22+vec2(T*.04,T*.025);',
' float ph=p.x*1.3+p.y*.8+.8*sin(p.y*2.0+T*.55)+.5*sin(p.x*2.6-T*.4)+.22*sin((p.x-p.y)*3.6+T*.7);',
' float steep=clamp(length(n.xy)*2.0,0.,1.);',
' vec3 off=vec3(0.,.11,.22)*(.4+steep*1.0);',
' vec3 s=.5+.5*sin(vec3(ph*3.0)+off*3.0);s=smoothstep(vec3(.22),vec3(.78),s);',
' vec3 col=mix(vec3(.05,.055,.075),vec3(.98,.985,1.),s);',
' vec3 L=normalize(vec3(-.45+uMouse.x*.35,.55-uMouse.y*.35,.75));',
' float spec=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),64.);',
' float fres=pow(1.-n.z,1.8);',
' col+=spec*.6+fres*.45;col*=vec3(.94,.97,1.04);',
' gl_FragColor=vec4(col*m,m);}'
    ].join('\n');
    function sh(type,src){var o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(o));return null}return o}
    var vs=sh(gl.VERTEX_SHADER,VS),fs=sh(gl.FRAGMENT_SHADER,FS);if(!vs||!fs)return false;
    var pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return false;
    gl.useProgram(pr);
    var buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    var loc=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    /* textura: R = silueta, G/B/A = alturas suavizadas (relieve del metal) */
    var W=512,H=Math.round(W*1498/1728),c=document.createElement('canvas');c.width=W;c.height=H;
    var x=c.getContext('2d');x.setTransform(W/1728,0,0,H/1498,60*W/1728,60*H/1498);
    x.fill(new Path2D(document.querySelector('svg.logo path').getAttribute('d')),'evenodd');
    var px=x.getImageData(0,0,W,H).data,m=new Float32Array(W*H);
    for(var i=0;i<W*H;i++)m[i]=px[i*4+3]/255;
    function box(src,r){var tmp=new Float32Array(W*H),out=new Float32Array(W*H),k=1/(2*r+1),X,Y,s,o;
      for(Y=0;Y<H;Y++){o=Y*W;s=0;for(i=-r;i<=r;i++)s+=src[o+Math.min(W-1,Math.max(0,i))];
        for(X=0;X<W;X++){tmp[o+X]=s*k;s+=src[o+Math.min(W-1,X+r+1)]-src[o+Math.max(0,X-r)]}}
      for(X=0;X<W;X++){s=0;for(i=-r;i<=r;i++)s+=tmp[Math.min(H-1,Math.max(0,i))*W+X];
        for(Y=0;Y<H;Y++){out[Y*W+X]=s*k;s+=tmp[Math.min(H-1,Y+r+1)*W+X]-tmp[Math.max(0,Y-r)*W+X]}}
      return out}
    function gs(src,r){return box(box(box(src,r),r),r)}
    var b1=gs(m,3),b2=gs(m,10),b3=gs(m,26),data=new Uint8Array(W*H*4);
    for(i=0;i<W*H;i++){data[i*4]=Math.round(m[i]*255);data[i*4+1]=Math.round(b1[i]*255);data[i*4+2]=Math.round(b2[i]*255);data[i*4+3]=Math.round(b3[i]*255)}
    var tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(pr,'uT'),0);gl.uniform2f(gl.getUniformLocation(pr,'uPx'),1/W,1/H);
    var uTime=gl.getUniformLocation(pr,'uTime'),uMouse=gl.getUniformLocation(pr,'uMouse');
    var dpr=Math.min(3,Math.max(2,window.devicePixelRatio||1));cv.width=Math.round(84*dpr);cv.height=Math.round(73*dpr);gl.viewport(0,0,cv.width,cv.height);
    G.draw=function(t){G.mx+=(G.tx-G.mx)*.06;G.my+=(G.ty-G.my)*.06;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime,t);gl.uniform2f(uMouse,G.mx,G.my);gl.drawArrays(gl.TRIANGLES,0,3)};
    on(document.querySelector('.main'),'mousemove',function(ev){var r=this.getBoundingClientRect();G.tx=(ev.clientX-r.left)/r.width*2-1;G.ty=(ev.clientY-r.top)/r.height*2-1},{passive:true});
    return true;
  }
  function logoGL(on){
    cancelAnimationFrame(G.raf);if(!on)return;
    var home=document.querySelector('.home');
    if(!G.ready){G.ready=initLogoGL();if(!G.ready){home.classList.add('no-gl');return}}
    if(reduce){G.draw(4.2);return}
    var t0=performance.now()-4200;
    (function loop(now){G.draw((now-t0)/1000);G.raf=requestAnimationFrame(loop)})(performance.now());
  }
  on(document.querySelector('.new-conv'),'click',function(){
    cancelLoad();clearTimeout(revT);showView('home');
    app.classList.remove('is-revealing');app.classList.remove('is-revealing-main');void app.offsetWidth;
    if(!reduce){app.classList.add('is-revealing-main');revT=setTimeout(function(){app.classList.remove('is-revealing-main')},1200)}
  });
  document.querySelectorAll('.chat').forEach(function(el){on(el,'click',function(){showView('chat');load(false,reduce?300:1100)})});
  on(document.getElementById('noticeX'),'click',function(){var n=document.getElementById('notice');if(!n||n.classList.contains('is-closing'))return;n.classList.add('is-closing');const finish=()=>{n.style.display='none';document.querySelector('.cw').classList.add('no-notice');app.classList.add('no-notice')};if(reduce)finish();else n.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(5px)'}],{duration:200,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'}).finished.then(finish)});
  /* ── sidebar colapsable ── */
  var sbBtn=document.getElementById('sbToggle'),sbEl=document.getElementById('sidebar'),scrim=document.getElementById('scrim'),
      mq=window.matchMedia('(max-width:820px)'),SBK='sidebar';
  function sbIsOpen(){return !app.classList.contains('sb-closed')}
  function readSb(){var v=null;try{v=localStorage.getItem(SBK)}catch(e){}return v!=='closed'}
  function setSb(open,save){
    app.classList.toggle('sb-closed',!open);
    sbBtn.setAttribute('aria-expanded',open?'true':'false');
    sbBtn.setAttribute('aria-label',open?'Contraer barra lateral':'Expandir barra lateral');
    sbBtn.dataset.tip=(open?'Contraer':'Expandir')+' barra lateral (Ctrl+B)';
    sbEl.setAttribute('aria-hidden',open?'false':'true');
    if(save&&!mq.matches){try{localStorage.setItem(SBK,open?'open':'closed')}catch(e){}}
  }
  setSb(mq.matches?false:readSb(),false);
  requestAnimationFrame(function(){requestAnimationFrame(function(){app.classList.add('ready')})});
  function toggleSb(){setSb(!sbIsOpen(),true)}
  on(sbBtn,'click',toggleSb);
  on(sbBtn,'keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleSb()}});
  on(scrim,'click',function(){setSb(false,false)});
  function onMq(){setSb(mq.matches?false:readSb(),false)}
  on(mq,'change',onMq);
  on(document,'keydown',function(e){
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&e.key.toLowerCase()==='b'){e.preventDefault();toggleSb()}
    else if(e.key==='Escape'&&mq.matches&&sbIsOpen()&&!dialogOpen())setSb(false,false);
  });
  document.querySelectorAll('.new-conv,.chat').forEach(function(el){on(el,'click',function(){if(mq.matches)setSb(false,false)})});


  showView('home');

  return () => {
    cleanups.forEach(fn => fn());
    timers.forEach(id => window.clearTimeout(id));
    frames.forEach(id => window.cancelAnimationFrame(id));
  };
}

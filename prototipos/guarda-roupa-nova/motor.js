// Motor das rodas, adaptado do motor.ts do app. Parado, só a peça do meio aparece;
// ao arrastar ou girar, a engrenagem e as vizinhas surgem (G.ver vai de 0 a 1) e depois somem.
const IDS=['cima','baixo','pes'],mod=(a,n)=>((a%n)+n)%n,perto=(d,n)=>{d=mod(d,n);return d>n/2?d-n:d}
function dentes(R,N,f){const m=2*R/N,A=R+m*.9,B=R-m*1.1,l=2*Math.PI/N;let d='';for(let k=0;k<N;k++)for(const[r,o]of[[B,-.27],[A,-.13],[A,.13],[B,.27]]){const a=f+(k+o)*l;d+=`${d?'L':'M'}${(r*Math.cos(a)).toFixed(1)} ${(r*Math.sin(a)).toFixed(1)}`}return d+'Z'}
/** Onde fica o corpo (cima) ou a cintura (baixo) no recorte, para as peças encaixarem. */
function medir(img,tipo){
  const w=220,h=Math.round(w*img.naturalHeight/img.naturalWidth),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,w,h)
  const d=x.getImageData(0,0,w,h).data,on=i=>d[i*4+3]>128,o={w:img.naturalWidth,h:img.naturalHeight,bw:.78,ww:.8,ax:.5,dy:0};if(tipo==='pes')return o
  const ws=[],cs=[],b=tipo==='cima'?[.8,.93]:[.02,.09]
  for(let y=Math.floor(h*b[0]);y<=Math.min(h-1,Math.ceil(h*b[1]));y++){let bs=0,bl=0,s=-1;for(let X=0;X<=w;X++){const f=X<w&&on(y*w+X);if(f&&s<0)s=X;if(!f&&s>=0){if(X-s>bl){bl=X-s;bs=s}s=-1}}if(bl>2){ws.push(bl/w);cs.push((bs+bl/2)/w)}}
  const md=a=>a.sort((p,q)=>p-q)[a.length>>1];o.ax=Math.max(.2,Math.min(.8,md(cs)));const L=md(ws)
  if(tipo==='cima'){o.bw=Math.max(.38,Math.min(.92,L));const X=Math.round(o.ax*(w-1));let y=h-1;while(y>0&&!on(y*w+X))y--;o.dy=Math.max(0,Math.min(.15,1-(y+1)/h))}else o.ww=Math.max(.3,Math.min(.95,L))
  return o
}
const OV=.035,ALTO=.76,CIMA=.94,BAIXO=1.06,PES=.34
class Motor{
  constructor(palco,trilho,svg,av){
    Object.assign(this,{palco,av,som:true,girando:false,rodando:false,ult:0,quieto:matchMedia('(prefers-reduced-motion: reduce)').matches,G:{W:0,H:0,sep:0,sepAlvo:0,ver:0}})
    this.R=Object.fromEntries(IDS.map((id,i)=>[id,{id,itens:[],els:[],pos:0,vel:0,alvo:0,ult:0,arrasta:false,corrida:null,R:0,g:svg.children[i]}]));this.trilho=trilho
    new ResizeObserver(()=>this.medir()).observe(palco);this.gestos()
  }
  n(r){return Math.max(r.itens.length,r.id==='pes'?8:7)}
  atual(id){const r=this.R[id];return r.itens[mod(r.alvo,r.itens.length)]}
  pecas(id,itens,foco){const r=this.R[id];r.itens=itens;r.els=itens.map((it,i)=>{const e=document.createElement('div');e.className='pc';e.dataset.r=id;e.dataset.i=i;const im=new Image();im.src=it.src;im.alt=it.nome;im.draggable=false;e.append(im);e._m=it.m;this.trilho.append(e);return e});r.pos=r.alvo=r.ult=Math.max(0,itens.findIndex(i=>i.id===foco));this.medir()}
  irPara(id,peca){const r=this.R[id],i=r.itens.findIndex(x=>x.id===peca);if(i<0||this.girando)return;const d=perto(i-mod(r.alvo,r.itens.length),r.itens.length);if(d){r.alvo+=d;this.destravar();this.andar()}}
  girar(alvos){
    this.destravar();if(this.girando)return;const t0=performance.now()
    for(const id of IDS){const r=this.R[id],n=r.itens.length,i=r.itens.findIndex(x=>x.id===alvos[id]);if(i<0)continue;let k=mod(i-mod(r.alvo,n),n);const min={cima:9,baixo:12,pes:10}[id];while(k<min)k+=n;r.alvo+=k;if(this.quieto)r.pos=r.ult=r.alvo;else r.corrida={de:r.pos,para:r.alvo,t0,dur:{cima:1200,baixo:1700,pes:2100}[id]}}
    if(this.quieto){this.desenhar();this.av.parou();return}this.girando=true;this.G.sepAlvo=Math.max(5,this.G.p*.022);this.andar()
  }
  medir(){
    const b=this.palco.getBoundingClientRect(),G=this.G;if(!b.width)return;G.W=b.width;G.H=b.height
    const total=ALTO+BAIXO-2*OV-.12+PES,m=Math.max(14,G.H*.045);G.p=Math.min(G.W*.66,(G.H-2*m)/total)
    G.cx=G.W/2-(G.W<560?G.W*.07:0);G.cy=(G.H-total*G.p)/2+(ALTO-OV)*G.p;G.yP=G.cy+(BAIXO-OV-.12+PES)*G.p
    for(const id of IDS){const r=this.R[id],n=this.n(r);r.R=n*G.p*(id==='pes'?.62:1)/(2*Math.PI);r.els.forEach((_,i)=>this.tamanho(r,i));const z=n*5,f={cima:Math.PI/2,baixo:-Math.PI/2+Math.PI/z,pes:-Math.PI/2}[id];r.g.innerHTML=`<path class="corpo" d="${dentes(r.R,z,f)}"/><circle r="${(r.R-2*r.R/z*2.6).toFixed(1)}"/>`}
    this.desenhar();this.av.mediu(G)
  }
  tamanho(r,i){
    const e=r.els[i],m=e._m,p=this.G.p;let w=r.id==='cima'?.5*p/m.bw:r.id==='baixo'?.4*p/m.ww:Math.min(.5*p,.36*p*m.w/m.h),h=w*m.h/m.w;const teto=r.id==='baixo'?BAIXO*p:r.id==='cima'?CIMA*p:h;if(h>teto){w*=teto/h;h=teto}
    e._w=w;e._h=h;e.style.width=w+'px';e.style.height=h+'px';e.style.transformOrigin=r.id==='cima'?`${m.ax*w}px ${h}px`:r.id==='baixo'?`${m.ax*w}px 0`:`50% ${h}px`
  }
  desenhar(){
    const G=this.G
    for(const id of IDS){const r=this.R[id],n=r.itens.length,N=this.n(r);if(!n)continue
      const ver=r.ver??0
      for(let i=0;i<n;i++){
        const e=r.els[i];let d=i-r.pos;d-=n*Math.round(d/n);const ad=Math.abs(d);if(ad>2.25){e.style.visibility='hidden';continue}
        const th=d*2*Math.PI/N,s=1-.24*Math.min(ad,1),viz=ad<1?1-.5*ad:Math.max(0,.5*(1.9-ad)/.9),o=ad<.5?viz:viz*ver,m=e._m,lado=r.R*Math.sin(th),sobe=r.R*(1-Math.cos(th));let x,y,g
        if(id==='cima'){x=G.cx+lado-m.ax*e._w;y=G.cy-G.sep-sobe+OV*G.p-e._h*(1-m.dy);g=-.5*th}else if(id==='baixo'){x=G.cx+lado-m.ax*e._w;y=G.cy+G.sep+sobe-OV*G.p;g=.4*th}else{x=G.cx+lado-e._w/2;y=G.yP+G.sep+sobe-e._h;g=.7*th}
        e.style.visibility=o<.02?'hidden':'visible';e.style.opacity=o.toFixed(3);e.style.transform=`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${g.toFixed(4)}rad) scale(${s.toFixed(4)})`;e.style.zIndex={cima:30,baixo:20,pes:26}[id]-Math.round(ad*4)
      }
      const c={cima:[G.cy-G.sep-r.R,1],baixo:[G.cy+G.sep+r.R,-1],pes:[G.yP+G.sep+r.R,-1]}[id];r.g.style.opacity=ver.toFixed(3);r.g.setAttribute('transform',`translate(${G.cx.toFixed(1)} ${c[0].toFixed(1)}) rotate(${(c[1]*r.pos*360/N).toFixed(3)})`)
    }
  }
  andar(){if(this.rodando)return;this.rodando=true;this.antes=performance.now();requestAnimationFrame(t=>this.quadro(t))}
  quadro(ts){
    const dt=Math.min(.034,(ts-this.antes)/1000||.016),G=this.G;this.antes=ts;let ativo=false
    for(const id of IDS){const r=this.R[id];let mexe=true
      if(r.arrasta);else if(r.corrida){const u=Math.max(0,Math.min(1,(ts-r.corrida.t0)/r.corrida.dur));r.pos=r.corrida.de+(r.corrida.para-r.corrida.de)*(1-(1-u)**4);r.vel=0;if(u>=1){r.pos=r.alvo;r.corrida=null;this.clique(id,true)}}
      else if(this.quieto){mexe=r.pos!==r.alvo;r.pos=r.alvo}
      else{r.vel+=(150*(r.alvo-r.pos)-20*r.vel)*dt;r.pos+=r.vel*dt;if(Math.abs(r.alvo-r.pos)<.003&&Math.abs(r.vel)<.02){mexe=false;r.pos=r.alvo;r.vel=0}}
      const q=Math.round(r.pos);if(q!==r.ult){r.ult=q;this.clique(id)}
      const v=r.ver??0,a=mexe?1:0;if(Math.abs(a-v)>.01){r.ver=v+(a-v)*Math.min(1,dt*(a?14:5));mexe=true}else r.ver=a
      if(mexe)ativo=true
    }
    const ds=G.sepAlvo-G.sep;if(Math.abs(ds)>.05){G.sep+=ds*Math.min(1,dt*14);ativo=true}else G.sep=G.sepAlvo
    this.desenhar()
    if(this.girando&&IDS.every(i=>!this.R[i].corrida)){this.girando=false;G.sepAlvo=0;ativo=true;this.av.parou()}
    if(ativo)requestAnimationFrame(t=>this.quadro(t));else this.rodando=false
  }
  virar(id,d){if(this.girando)return;this.destravar();this.R[id].alvo+=d;this.andar();this.av.mudou(id,this.atual(id).id)}
  destravar(){if(this.ac||!this.som)return;try{this.ac=new AudioContext()}catch{this.ac=null}}
  clique(id,para){
    const ac=this.ac;if(!ac||!this.som||ac.state!=='running')return;const t=ac.currentTime;if(!para){if(t-this.ult<.026)return;this.ult=t}
    const k={cima:1,baixo:.66,pes:.85}[id],o=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain(),dur=para?.16:.05
    o.type='square';o.frequency.setValueAtTime((para?520:1900)*k,t);o.frequency.exponentialRampToValueAtTime((para?180:700)*k,t+dur*.6);f.type='bandpass';f.frequency.value=para?600:2400*k;f.Q.value=para?1.2:3;g.gain.setValueAtTime(para?.11:.05,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(f);f.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+dur+.01)
  }
  zona(e){const p=e.target.closest?.('.pc');if(p)return p.dataset.r;const y=e.clientY-this.palco.getBoundingClientRect().top,G=this.G;return y<G.cy?'cima':y>G.yP-G.p*.34?'pes':'baixo'}
  gestos(){
    const{palco,G}=this;let a=null
    palco.addEventListener('pointerdown',e=>{if(e.button||this.girando)return;a={r:this.R[this.zona(e)],ini:e.clientX,ult:e.clientX,t:performance.now(),v:0,mexeu:false};try{palco.setPointerCapture(e.pointerId)}catch{}})
    palco.addEventListener('pointermove',e=>{if(!a){if(e.pointerType==='mouse')this.av.passou(e.target.closest?.('.pc')?this.zona(e):null);return}const k=1/(G.p*(a.r.id==='pes'?.62:1)*.9)
      if(!a.mexeu){if(Math.abs(e.clientX-a.ini)<6)return;a.mexeu=true;a.p0=a.r.pos;a.ini=e.clientX;a.r.arrasta=true;a.r.vel=0;G.sepAlvo=Math.max(6,G.p*.028);palco.classList.add('arrasta');this.destravar()}
      const t=performance.now();if(t>a.t)a.v=.7*a.v+.3*(-(e.clientX-a.ult)*k/((t-a.t)/1000));a.ult=e.clientX;a.t=t;a.r.pos=a.p0-(e.clientX-a.ini)*k;this.andar()})
    const solta=e=>{if(!a)return;const d=a;a=null;palco.classList.remove('arrasta')
      if(d.mexeu){d.r.arrasta=false;G.sepAlvo=0;const imp=performance.now()-d.t<90?Math.max(-2.5,Math.min(2.5,d.v*.16)):0;d.r.alvo=Math.round(d.r.pos+imp);d.r.vel=0;this.andar();this.av.mudou(d.r.id,this.atual(d.r.id).id)}else if(e.type==='pointerup')this.av.tocou(d.r.id)}
    palco.addEventListener('pointerup',solta);palco.addEventListener('pointercancel',solta);palco.addEventListener('pointerleave',()=>a||this.av.passou(null))
    let soma=0,up=0,ur=0;palco.addEventListener('wheel',e=>{e.preventDefault();const t=performance.now();if(t-ur>220)soma=0;ur=t;soma+=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;if(Math.abs(soma)>46&&t-up>115){this.virar(this.zona(e),soma>0?1:-1);soma=0;up=t}},{passive:false})
  }
}

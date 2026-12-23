// 每關試幾個種子，挑勝率與時間最接近目標曲線的池塘
const P=require('./engine.js');const RUNS=20;
function play(lv,runs){const u=Math.min(10,Math.floor(lv.k/5)),up={grow:u,speed:u>>1,start:u,cap:u>>1};let w=0,t=[],st=0;
 for(let r=0;r<runs;r++){const s=P.create(lv,up);s.rs=r*9973+5;let nx=1.5,cd=0;
  while(!s.over&&s.t<300){P.step(s,1/30);s.ev.length=0;if((nx-=1/30)<=0){nx=1.7;P.think(s,1,.55)}if((cd-=1/30)<=0&&lv.k>=4&&s.t>12){cd=32;P.skill(s,'dew')}}
  if(s.over===1){w++;t.push(s.t)}else if(!s.over)st++}
 t.sort((a,b)=>a-b);return{w:w/runs,m:t[t.length>>1]||300,st}}
const seeds=[],pars=[];
for(const lv of P.LEVELS){const q=(lv.k-1)/39,W=lv.k<=8?1:1-.3*q,M=45+50*q;let best=null;
 for(let j=0;j<9;j++){const c={...lv,seed:lv.seed+j*13};const s=P.create(c);if(s.nodes.length<lv.n)continue;
  if(lv.f.includes('frog')&&s.frogs.length<(lv.f.includes('frogs')?2:1))continue;
  const r=play(c,RUNS),e=Math.abs(r.w-W)*(lv.k<=12?5:2.6)+Math.abs(Math.log(r.m/M))+r.st*.15;if(!best||e<best.e)best={e,...r,seed:c.seed}}
 seeds.push(best.seed);pars.push(Math.round(best.m*1.15/5)*5);console.log(lv.k,lv.name,best.seed,Math.round(best.w*100)+'%',Math.round(best.m),best.st)}
console.log(JSON.stringify(seeds));console.log(JSON.stringify(pars));

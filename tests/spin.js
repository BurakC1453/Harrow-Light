// How often does a ship turn in a full circle? wind = biggest net turn either way, in radians.
const S=require('../sim.js');const N=+process.argv[2]||12;
for(const asp of process.argv[3]?[+process.argv[3]]:[1.6,1,.52]){const map=S.layout(asp);
 for(const mode of ['alwaysLit','keeper','sloppy','dark']){const by={};let eg=[];
  for(let n=0;n<7;n++)for(let k=0;k<N;k++){const g=new S.Game({map,night:n,seed:k*17+3});if(mode=='alwaysLit')g.lightAt=()=>1;if(mode=='dark')g.lightAt=()=>0;
   const f=mode=='sloppy'?S.keeper(g,-1):S.keeper(g,1);const W=new Map();
   while(!g.over&&g.t<200){g.step(1/30,f());if(mode=='alwaysLit')g.ships.forEach(s=>g.order(s));for(const s of g.ships){let w=W.get(s);if(!w)W.set(s,w={h:s.h,a:0,lo:0,hi:0});w.a+=S.wrap(s.h-w.h);w.h=s.h;w.lo=Math.min(w.lo,w.a);w.hi=Math.max(w.hi,w.a);w.m=s.mark}}
   for(const [s,w] of W){const b=by[s.kind]??={n:0,spun:0,stuck:0};b.n++;if(w.hi-w.lo>5.5){b.spun++;if(eg.length<4)eg.push([n+1,s.kind,s.x|0,s.y|0,(w.hi-w.lo).toFixed(0),w.m&&[w.m.x|0,w.m.y|0]])}if(!s.fate)b.stuck++}}
  console.log(asp,mode,Object.entries(by).map(([k,b])=>`${k} ${b.spun}/${b.n} spun, ${b.stuck} never arrived`).join(' | '),JSON.stringify(eg))}}

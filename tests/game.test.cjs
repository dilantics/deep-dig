const {test}=require('node:test'),A=require('assert'),D=require('../src/core.js'),W=D.W;
// A careful player that only digs what can be proved safe, with a chance per move of a careless dig.
function bot(seed,T,{err=0,maxLayer=30,check}={}){const G=D.create(seed),s=G.s;G.start();let idle=0,forced=0,layer=-1;
  while(s.phase!=='over'&&s.layer<maxLayer&&s.time<4000){
    if(s.layer!==layer){layer=s.layer;for(let k=s.offers.length-1;k>=0;k--)if(k||s.air<s.cap*.6)G.buy(k)}
    for(let i=0;i<Math.round(T/.1);i++)G.tick(.1);
    if(s.phase!=='dig')break;
    const b=s.bugs[0]; if(b&&Math.random()<.5&&!b.shut){G.swat(b.id);continue}
    const low=s.g.t.reduce((m,t)=>t.open?t.r:m,0),from=Math.max(0,low-16),p=D.prove(s.g,from);
    if(check)check(G,p);
    const near=s.g.t.slice(from*W).filter(t=>D.reach(s.g,t));
    const opt=near.filter(t=>p.safe.has(t.r*W+t.c)).sort((a,b)=>b.r-a.r+(b.loot==='air'?3:0)-(a.loot==='air'?3:0));
    if(Math.random()<err){const t=near[Math.random()*near.length|0];if(t)G.dig(t.r,t.c)}
    else if(opt[0]){if(opt[0].flag)G.flag(opt[0].r,opt[0].c);G.dig(opt[0].r,opt[0].c);idle=0}else if(++idle>20)forced++;
  }return{layer:s.layer,depth:s.depth,time:s.time,ore:s.oreAll,forced,hits:s.hits,G}}
module.exports=bot;
if(require.main===module){
test('every piece of gear, tool, treasure, layer and bug runs in a real shaft',()=>{for(const x of D.GEAR){const G=D.create(x.id.length*7+x.cost,{}),s=G.s;G.start();s.idle=false;G.give(x.id);G.give(x.id);for(let k=0;k<60;k++){s.air=Math.max(s.air,50);const o=s.g.t.filter(t=>D.reach(s.g,t));const t=o[(k*7)%o.length];if(!t||s.phase!=='dig')break;
  if(x.tool&&k%6===0){s.tools[x.id]=3;G.use(x.id,t.r,t.c)}else if(k%4===0)G.flag(t.r,t.c);else G.dig(t.r,t.c);if(k%9===0)G.spawn('layer');if(s.bugs[0]&&k%2)G.swat(s.bugs[0].id);for(let j=0;j<5;j++)G.tick(.1);A(Number.isFinite(s.air)&&Number.isFinite(s.ore)&&s.ore>=0,x.id)}JSON.parse(JSON.stringify(s))}
 for(const kind in D.BUGS){const G=D.create(3),s=G.s;G.start();s.idle=false;G.spawn(kind);for(let k=0;k<400;k++){s.air=90;G.tick(.1);for(const b of s.bugs)A(G.at(b.r,b.c).open,kind)}}
 for(const id in D.TILES){const G=D.create(8),s=G.s;G.start();const t=s.g.t.find(t=>D.reach(s.g,t));t.mine=false;t.flag=false;t.hard=0;t.loot=id;s.air=60;A(G.dig(t.r,t.c));A(t.open)}});
test('proofs are always true, and careful play never hits a mine or gets stuck',()=>{for(let i=0;i<30;i++){const r=bot(i*77+1,.4,{maxLayer:7,check:(G,p)=>{for(const k of p.safe)A(!G.s.g.t[k].mine);for(const k of p.mines)A(G.s.g.t[k].mine)}});A.equal(r.forced,0)}});
test('the shaft is one grid that only grows: nothing dug is ever lost, and play never stops at a new layer',()=>{for(let i=0;i<20;i++){let was=null,phases=new Set(),deep=0;
  const r=bot(i*13+2,.4,{maxLayer:6,check:G=>{const g=G.s.g,open=g.t.filter(t=>t.open).map(t=>t.r*W+t.c);phases.add(G.s.phase);A(G.s.depth>=deep);deep=G.s.depth;if(was)for(const k of was)A(g.t[k].open);was=open;A.equal(g.t.length,g.h*W);A(g.t.every((t,k)=>t.r*W+t.c===k));A.equal(g.layers.length,G.s.layer+2)}});
  A.equal(r.layer,6);A.deepEqual([...phases],['dig'])}});
test('jobs can be finished and pay once',()=>{let done=0;for(let i=0;i<25;i++){const r=bot(i*5+3,.6,{maxLayer:5});done+=r.G.s.jobs||0;A(!r.G.s.job||r.G.s.job.n>=0)}A(done>5,'jobs done '+done)});
test('only air shows through the rock, and no treasure sits on a mine',()=>{for(let i=0;i<40;i++){const G=D.create(i*9+1),s=G.s;G.start();for(const t of s.g.t){if(D.seen(s.g,t))A.equal(t.loot,'air');if(t.loot)A(!t.mine)}}});
test('same seed gives same shaft',()=>A.deepEqual(D.create(5).s,D.create(5).s));
test('a mine costs air, opens its tile, and numbers follow',()=>{const G=D.create(3),s=G.s;G.start();const m=s.g.t.filter(t=>t.mine);G.detonate(m[0]);const a=s.air;G.detonate(m[1]);A(s.air<a);A(m[1].open&&!m[1].mine)});
test('bugs lay mines only in plain, unflagged rock',()=>{let n=0;for(let i=0;i<20;i++){const G=D.create(i),s=G.s;G.start();s.idle=false;s.nextBug=0;for(let k=0;k<600;k++){s.air=100;if(k%80===0)G.spawn('layer');G.tick(.1);for(const e of G.events())if(e.t==='laid'){n++;const t=D.at(s.g,e.r,e.c);A(t.mine&&!t.open&&!t.loot)}}}A(n>10)});
test('swatting stops the lay; flag blocks digging; tools work',()=>{const G=D.create(9),s=G.s;G.start();s.idle=false;s.bugs=[{id:1,kind:'layer',r:0,c:0,hp:1,max:1,lay:{r:1,c:0},left:.1,wait:0,laid:0}];const m=s.g.t[9].mine;G.swat(1);G.tick(.2);A.equal(s.bugs.length,0);A.equal(s.g.t[9].mine,m);
 const t=s.g.t.find(t=>D.reach(s.g,t));G.flag(t.r,t.c);A.equal(G.dig(t.r,t.c),false);A(G.use('dynamite',t.r,t.c));A(D.near(s.g,t.r,t.c).every(q=>q.open));while(s.tools.dynamite)G.use('dynamite',t.r,t.c);A.equal(G.use('dynamite',t.r,t.c),false)});
test('a new layer pays flags once, gear sells mid-dig, and the state survives a save',()=>{const G=D.create(4),s=G.s;G.start();s.g.t.slice(0,14*W).forEach(t=>{if(t.mine)t.flag=true});s.tools.drill=30;let pays=[];
 const down=L=>{while(s.layer<L){const o=s.g.t.filter(t=>t.open).pop();A(G.use('drill',o.r+1,o.c));pays.push(...G.events().filter(e=>e.t==='arrive'))}};
 down(1);A.equal(s.phase,'dig');A(pays[0].pay>0&&pays[0].bad===0);s.ore=500;A(G.buy(1));A.equal(G.buy(1),false);
 const H=D.wrap(JSON.parse(JSON.stringify(s)));for(const X of[G,H]){X.tick(1);const o=X.s.g.t.filter(t=>t.open).pop();X.use('drill',o.r+1,o.c)}A.deepEqual(H.s,G.s);
 pays=[];down(3);A(pays.every(p=>p.pay===0))});
}

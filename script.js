'use strict';
const $=id=>document.getElementById(id);
const num=id=>{const s=$(id).value.trim();if(s==='')return null;const n=Number(s);return Number.isFinite(n)?n:NaN;};
const f=v=>{if(v===0)return'0';if(!Number.isFinite(v))return String(v);const s=Number(v.toPrecision(4));return(Math.abs(s)>=1e6||Math.abs(s)<1e-3)?s.toExponential(3):String(s);};
const MAT={
 'steel-a36':['ASTM A36 structural steel',200,79.3,250],
 'steel-1018':['AISI 1018 cold-drawn steel',205,80,370],
 'steel-1045':['AISI 1045 hot-rolled steel',205,80,310],
 'steel-4140':['AISI 4140 annealed steel',205,80,415],
 'al-6061t6':['Aluminum 6061-T6',68.9,26,276],
 'al-6063t6':['Aluminum 6063-T6',68.9,25.8,214],
 'al-5052h32':['Aluminum 5052-H32',70.3,25.9,193],
 'al-2024t3':['Aluminum 2024-T3',73.1,28,345],
 'al-7075t6':['Aluminum 7075-T6',71.7,26.9,503]};
const IDS=['L','d','a','r','Tm','T1','T2','phi','E','G','Sy','req'];
let ST=null;

const read=()=>{const p={};IDS.forEach(k=>p[k]=num(k));p.cw=$('rot').value==='CW';return p;};
function validate(p){
  const e=[];
  [['L','Bearing distance L'],['d','Shaft diameter d'],['a','Pulley position x'],['r','Pulley radius r']].forEach(([k,n])=>{if(p[k]===null||Number.isNaN(p[k])||p[k]<=0)e.push(n+' must be a number greater than 0.');});
  if(!e.length&&p.a>=p.L)e.push('Pulley position must lie strictly between the bearings (0 < x < L = '+p.L+' mm).');
  ['Tm','T1','T2','phi','E','G','Sy','req'].forEach(k=>{if(Number.isNaN(p[k]))e.push('Invalid number in field '+k+'.');});
  ['T1','T2'].forEach(k=>{if(p[k]!==null&&p[k]<0)e.push(k+' cannot be negative.');});
  if(p.T1!==null&&p.T2!==null&&p.T1<p.T2)e.push('Tight-side tension T1 must be greater than or equal to slack-side tension T2.');
  ['E','G','Sy'].forEach(k=>{if(p[k]!==null&&p[k]<=0)e.push(k+' must be greater than 0.');});
  return e;
}
function model(p){
  const L=p.L/1e3,a=p.a/1e3,r=p.r/1e3,d=p.d/1e3,m={L,a,r,d,phi:p.phi};
  m.A=Math.PI*d*d/4;m.I=Math.PI*d**4/64;m.J=Math.PI*d**4/32;m.Z=Math.PI*d**3/32;
  m.load=p.T1!==null&&p.T2!==null&&p.phi!==null;m.tq=p.Tm!==null;m.tqp=p.T1!==null&&p.T2!==null;
  if(m.tqp)m.Tp=(p.T1-p.T2)*r;
  if(m.load){const ph=p.phi*Math.PI/180;m.F=p.T1+p.T2;m.Pv=m.F*Math.cos(ph);m.Ph=m.F*Math.sin(ph);
    m.RAv=m.Pv*(L-a)/L;m.RBv=m.Pv*a/L;m.RAh=m.Ph*(L-a)/L;m.RBh=m.Ph*a/L;m.RA=Math.hypot(m.RAv,m.RAh);m.RB=Math.hypot(m.RBv,m.RBh);}
  m.Vf=(x,P,R)=>x<a?R:R-P;
  m.Mf=(x,P,R)=>x<=a?R*x:R*x-P*(x-a);
  m.Tf=x=>x<a?p.Tm:p.Tm-m.Tp;
  return m;
}
function pr(s,t){const h=Math.sqrt((s/2)**2+t*t);return{s1:s/2+h,s2:s/2-h,tm:h,th:0.5*Math.atan2(2*t,s)*180/Math.PI};}
function defl(M,EI,xs){
  const n=xs.length,h=xs[1]-xs[0],k=M.map(v=>v/EI),s=[0],y=[0];
  for(let i=1;i<n;i++)s[i]=s[i-1]+(k[i]+k[i-1])/2*h;
  for(let i=1;i<n;i++)y[i]=y[i-1]+(s[i]+s[i-1])/2*h;
  const C=-y[n-1]/(xs[n-1]-xs[0]);
  return y.map((v,i)=>v+C*(xs[i]-xs[0]));
}
const need=(t,l)=>`<div class="calc missing"><h4>${t}</h4><p>Cannot be calculated yet. Required input: <b>${l}</b>.</p></div>`;
const blk=(t,form,ex,sub,res)=>`<div class="calc"><h4>${t}</h4><div class="eq">${form}</div><p class="muted">${ex}</p><div class="sub">${sub}</div><div class="res">${res}</div></div>`;

function update(){
  const p=read(),errs=validate(p),eb=$('errs');
  eb.innerHTML=errs.map(e=>'<li>'+e+'</li>').join('');eb.style.display=errs.length?'block':'none';
  if(errs.length){['layout','fbd','calcs','crit','cutOut','g1','g2','g3','g4','g5','g6','g7'].forEach(i=>$(i).innerHTML='');$('dash').innerHTML='<p class="muted">Fix the input errors above to see results.</p>';ST=null;return;}
  const m=model(p),N=400,xs=[...Array(N+1)].map((_,i)=>m.L*i/N),xmm=xs.map(v=>v*1e3),R={};
  $('sx').max=p.L;if(Number($('sx').value)>p.L)$('sx').value=p.L/2;
  if(m.load){
    R.Vv=xs.map(x=>m.Vf(x,m.Pv,m.RAv));R.Vh=xs.map(x=>m.Vf(x,m.Ph,m.RAh));
    R.Mv=xs.map(x=>m.Mf(x,m.Pv,m.RAv));R.Mh=xs.map(x=>m.Mf(x,m.Ph,m.RAh));
    R.Mr=R.Mv.map((v,i)=>Math.hypot(v,R.Mh[i]));R.Mmax=Math.max(...R.Mr);R.xM=xs[R.Mr.indexOf(R.Mmax)];R.sig=R.Mmax/m.Z;R.Vmax=Math.max(m.RA,m.RB);R.tauV=4*R.Vmax/(3*m.A);
  }
  if(m.tq&&m.tqp){R.Tx=xs.map(m.Tf);R.Tmax=Math.max(...R.Tx.map(Math.abs));R.tau=R.Tmax*m.d/(2*m.J);}
  if(m.load&&m.tq&&m.tqp){
    const st=(x,left)=>{
      const M=Math.hypot(m.Mf(x,m.Pv,m.RAv),m.Mf(x,m.Ph,m.RAh));
      const V=left?Math.hypot(m.RAv,m.RAh):Math.hypot(m.RAv-m.Pv,m.RAh-m.Ph);
      const Tq=left?p.Tm:p.Tm-m.Tp,s=M/m.Z,tT=Math.abs(Tq)*m.d/(2*m.J),tV=4*V/(3*m.A);
      const vmA=Math.sqrt(s*s+3*tT*tT),vmB=Math.sqrt(3)*(tT+tV);
      return{x,left,M,V,Tq,s,tT,tV,vmA,vmB,vm:Math.max(vmA,vmB),pt:vmA>=vmB?'A':'B',prA:pr(s,tT),prB:pr(0,tT+tV),tr:Math.max(Math.sqrt(s*s+4*tT*tT),2*(tT+tV))};
    };
    const S=xs.map(x=>st(x,x<m.a));S.push(st(m.a,true));
    R.crit=S.reduce((b,v)=>v.vm>b.vm?v:b);R.vm=R.crit.vm;R.xvm=R.crit.x;R.tr=Math.max(...S.map(v=>v.tr));R.s1=Math.max(...S.map(v=>Math.max(v.prA.s1,v.prB.s1)));R.s2=Math.min(...S.map(v=>Math.min(v.prA.s2,v.prB.s2)));
    if(p.Sy!==null){R.fos=R.vm>0?p.Sy*1e6/R.vm:Infinity;R.fosT=R.tr>0?p.Sy*1e6/R.tr:Infinity;}
  }
  if(m.load&&p.E!==null){const EI=p.E*1e9*m.I;R.yv=defl(R.Mv,EI,xs);R.yh=defl(R.Mh,EI,xs);R.yr=R.yv.map((v,i)=>Math.hypot(v,R.yh[i]));R.ymax=Math.max(...R.yr);R.xy=xs[R.yr.indexOf(R.ymax)];}
  if(m.tq&&m.tqp&&p.G!==null){R.th=(p.Tm*m.a+(p.Tm-m.Tp)*(m.L-m.a))/(m.J*p.G*1e9);R.thd=R.th*180/Math.PI;}
  ST={p,m,R,xs};
  dash(p,m,R);calcs(p,m,R);crit(p,m,R);
  $('layout').innerHTML=layout(p,m);
  fbd(p,m);
  const pa=p.a,hv=m.load;
  plot('g1',xmm,hv&&[{y:R.Vv,c:'#0b2545'}],'Vertical shear force Vv','N',pa,hv&&`Vv = RA,v (x &lt; xp);  Vv = RA,v − Pv (x ≥ xp)  →  ${f(m.RAv)} N, then ${f(m.RAv-m.Pv)} N`);
  plot('g2',xmm,hv&&[{y:R.Vh,c:'#0b2545'}],'Horizontal shear force Vh','N',pa,hv&&`Vh = RA,h (x &lt; xp);  Vh = RA,h − Ph (x ≥ xp)  →  ${f(m.RAh)} N, then ${f(m.RAh-m.Ph)} N`);
  plot('g3',xmm,hv&&[{y:R.Mv,c:'#1e8449'}],'Vertical bending moment Mv','N·m',pa,hv&&`Mv = RA,v·x (x ≤ xp);  Mv = RA,v·x − Pv(x − xp) (x &gt; xp)  →  Mv,max = ${f(m.RAv)} × ${f(m.a)} = ${f(m.RAv*m.a)} N·m`);
  plot('g4',xmm,hv&&[{y:R.Mh,c:'#1e8449'}],'Horizontal bending moment Mh','N·m',pa,hv&&`Mh = RA,h·x (x ≤ xp);  Mh = RA,h·x − Ph(x − xp) (x &gt; xp)  →  Mh,max = ${f(m.RAh)} × ${f(m.a)} = ${f(m.RAh*m.a)} N·m`);
  plot('g5',xmm,hv&&[{y:R.Mr,c:'#c0392b'}],'Resultant bending moment M','N·m',pa,hv&&`M = √(Mv² + Mh²)  →  ${f(R.Mmax)} N·m at x = ${f(R.xM*1e3)} mm`);
  plot('g6',xmm,R.Tx&&[{y:R.Tx,c:'#d68910'}],'Internal torque T','N·m',pa,R.Tx&&`T = Tm (x &lt; xp);  T = Tm − Tp (x ≥ xp)  →  ${f(p.Tm)} N·m, then ${f(p.Tm-m.Tp)} N·m`);
  plot('g7',xmm,R.yr&&[{y:R.yr.map(v=>v*1e3),c:'#c0392b',n:'resultant'},{y:R.yv.map(v=>v*1e3),c:'#0b2545',n:'vertical'},{y:R.yh.map(v=>v*1e3),c:'#1e8449',n:'horizontal'}],'Deflection (y upward positive)','mm',pa,R.yr&&`E·I·y″ = M(x), y(0) = y(L) = 0  →  max |y| = ${f(R.ymax*1e3)} mm at x = ${f(R.xy*1e3)} mm`);
  cut();
}

function dash(p,m,R){
  const mt=MAT[$('mat').value],c=R.crit;
  const card=(l,v,u,eq,ms)=>v===null?`<div class="card na"><small>${l}</small><b>—</b><small>Needs: ${ms}</small></div>`:`<div class="card"><small>${l}</small><b>${v}</b> ${u}<div class="ceq">${eq}</div></div>`;
  const ML='T1, T2, belt direction φ',MT='Tm, T1, T2',g=v=>v===null?'?':f(v);
  let h=`<div class="card" style="grid-column:1/-1"><small>Material</small><b style="font-size:17px">${mt?mt[0]:($('mat').value==='custom'?'Custom material':'Not selected')}</b> <span class="muted">E = ${g(p.E)} GPa, G = ${g(p.G)} GPa, Sy = ${g(p.Sy)} MPa</span></div>`;
  h+=card('Reaction at A',m.load?f(m.RA):null,'N',m.load?`RA = √(RA,v² + RA,h²) = √(${f(m.RAv)}² + ${f(m.RAh)}²)`:'',ML);
  h+=card('Reaction at B',m.load?f(m.RB):null,'N',m.load?`RB = √(RB,v² + RB,h²) = √(${f(m.RBv)}² + ${f(m.RBh)}²)`:'',ML);
  h+=card('Max torque',R.Tmax!==undefined?f(R.Tmax):null,'N·m',R.Tmax!==undefined?`|T|max = max(|Tm|, |Tm − Tp|) = max(${f(Math.abs(p.Tm))}, ${f(Math.abs(p.Tm-m.Tp))})`:'',MT);
  h+=card('Max bending moment',m.load?f(R.Mmax):null,'N·m',m.load?`M = √(Mv² + Mh²) = √(${f(m.Mf(R.xM,m.Pv,m.RAv))}² + ${f(m.Mf(R.xM,m.Ph,m.RAh))}²), at x = ${f(R.xM*1e3)} mm`:'',ML);
  h+=card('Max bending stress',m.load?f(R.sig/1e6):null,'MPa',m.load?`σ = M/Z = ${f(R.Mmax)} / ${f(m.Z)}`:'',ML);
  h+=card('Max torsional shear',R.tau!==undefined?f(R.tau/1e6):null,'MPa',R.tau!==undefined?`τT = T·d/(2J) = ${f(R.Tmax)} × ${f(m.d)} / (2 × ${f(m.J)})`:'',MT);
  h+=card('Max transverse shear',m.load?f(R.tauV/1e6):null,'MPa',m.load?`τV = 4V/(3A) = 4 × ${f(R.Vmax)} / (3 × ${f(m.A)})`:'',ML);
  h+=card('Max von Mises stress',c?f(R.vm/1e6):null,'MPa',c?(c.pt==='A'?`σvm = √(σ² + 3τ²) = √(${f(c.s/1e6)}² + 3 × ${f(c.tT/1e6)}²)`:`σvm = √3·(τT + τV) = √3 × (${f(c.tT/1e6)} + ${f(c.tV/1e6)})`)+`<br>critical section x = ${f(c.x*1e3)} mm, point ${c.pt}`:'','T1, T2, φ, Tm');
  const pc=c?(c.pt==='A'?c.prA:c.prB):null,ss=c?(c.pt==='A'?c.s:0)/1e6:0,tt=c?(c.pt==='A'?c.tT:c.tT+c.tV)/1e6:0,hh=`√((${f(ss/2)})² + ${f(tt)}²)`;
  h+=card('Principal stress σ1',pc?f(pc.s1/1e6):null,'MPa',pc?`σ1 = σ/2 + √((σ/2)² + τ²) = ${f(ss/2)} + ${hh}<br>at critical point ${c.pt}, x = ${f(c.x*1e3)} mm`:'','T1, T2, φ, Tm');
  h+=card('Principal stress σ2',pc?f(pc.s2/1e6):null,'MPa',pc?`σ2 = σ/2 − √((σ/2)² + τ²) = ${f(ss/2)} − ${hh}`:'','T1, T2, φ, Tm');
  h+=card('Max in-plane shear τmax',pc?f(pc.tm/1e6):null,'MPa',pc?`τmax = √((σ/2)² + τ²) = ${hh}<br>θp = ½·atan2(2τ, σ) = ${f(pc.th)}°`:'','T1, T2, φ, Tm');
  let de='';if(R.yr){const i=R.yr.indexOf(R.ymax);de=`δ = √(δv² + δh²) = √(${f(R.yv[i]*1e3)}² + ${f(R.yh[i]*1e3)}²), at x = ${f(R.xy*1e3)} mm`;}
  h+=card('Max deflection',R.yr?f(R.ymax*1e3):null,'mm',de,'T1, T2, φ, E');
  h+=card('Max angle of twist',R.th!==undefined?f(Math.abs(R.th)):null,'rad',R.th!==undefined?`θ = ΣTL/(JG) = (${f(p.Tm)}×${f(m.a)} + ${f(p.Tm-m.Tp)}×${f(m.L-m.a)}) / (${f(m.J)}×${f(p.G*1e9)}) = ${f(Math.abs(R.thd))}°`:'','Tm, T1, T2, G');
  const ok=R.fos!==undefined,lim=p.req!==null?p.req:1,pass=ok&&R.fos>=lim;
  h+=ok?`<div class="card ${pass?'pass':'fail'}"><small>Factor of safety (von Mises)</small><b>${f(R.fos)}</b><span class="badge">${pass?'PASS':'FAIL'}</span><div class="ceq">FOS = Sy / σvm = ${f(p.Sy)} / ${f(R.vm/1e6)}<br>criterion: FOS ≥ ${lim}${p.req===null?' (no required FOS entered)':''}</div></div><div class="card"><small>Factor of safety (Tresca check)</small><b>${f(R.fosT)}</b><div class="ceq">FOS = Sy / (σ1 − σ3) = ${f(p.Sy)} / ${f(R.tr/1e6)}</div></div>`:card('Factor of safety',null,'','','T1, T2, φ, Tm, Sy');
  if(m.tqp&&m.tq&&Math.abs(p.Tm-m.Tp)>0.01*Math.max(Math.abs(p.Tm),Math.abs(m.Tp),1e-9))h+=`<div class="card" style="grid-column:1/-1"><span class="warn">Torque mismatch:</span> the motor torque (${f(p.Tm)} N·m) differs from the belt torque (T1−T2)·r = ${f(m.Tp)} N·m. In steady state they should match; the shaft beyond the pulley then carries the remaining ${f(p.Tm-m.Tp)} N·m.</div>`;
  $('dash').innerHTML=h;
}

function calcs(p,m,R){
  const mm=v=>f(v*1e3)+' mm';let h='';
  h+='<h3>A. Belt force analysis</h3>';
  if(!m.tqp)h+=need('Belt resultant and transmitted torque','T1 and T2');
  else{
    h+=blk('Resultant belt force (parallel spans)','F = T1 + T2','Both belt spans are assumed parallel, so the pulley load is the sum of the tensions.',`F = ${f(p.T1)} + ${f(p.T2)}`,`F = ${f(p.T1+p.T2)} N`);
    h+=blk('Transmitted torque','Tp = (T1 − T2) · r','Net belt pull times pulley radius gives the torque passed between belt and shaft.',`Tp = (${f(p.T1)} − ${f(p.T2)}) × ${f(m.r)} m`,`Tp = ${f(m.Tp)} N·m`);
  }
  if(m.load)h+=blk('Load components','Fv = F cos φ,  Fh = F sin φ','φ is the belt direction from the downward vertical toward the horizontal plane.',`Fv = ${f(m.F)} × cos(${f(p.phi)}°),  Fh = ${f(m.F)} × sin(${f(p.phi)}°)`,`Fv = ${f(m.Pv)} N,  Fh = ${f(m.Ph)} N`);
  else h+=need('Load components','belt direction φ (and T1, T2)');
  h+='<h3>B. Bearing reactions</h3>';
  if(!m.load)h+=need('Bearing reactions','T1, T2, φ');
  else{
    h+=blk('Statics in each plane','ΣM_B = 0 → RA = P (L − x)/L;  ΣF = 0 → RB = P x/L','Bearing A is a pin, B a roller. Reactions are positive when they oppose the pulley load.',
    `RA,v = ${f(m.Pv)} × (${f(m.L)} − ${f(m.a)})/${f(m.L)};  RB,v = ${f(m.Pv)} × ${f(m.a)}/${f(m.L)}<br>RA,h = ${f(m.Ph)} × (${f(m.L)} − ${f(m.a)})/${f(m.L)};  RB,h = ${f(m.Ph)} × ${f(m.a)}/${f(m.L)}`,
    `RA,v = ${f(m.RAv)} N, RB,v = ${f(m.RBv)} N, RA,h = ${f(m.RAh)} N, RB,h = ${f(m.RBh)} N`);
    h+=blk('Resultant reactions','R = √(R_v² + R_h²)','Vector sum of both planes at each bearing.',`RA = √(${f(m.RAv)}² + ${f(m.RAh)}²);  RB = √(${f(m.RBv)}² + ${f(m.RBh)}²)`,`RA = ${f(m.RA)} N,  RB = ${f(m.RB)} N`);
  }
  h+='<h3>C. Torque analysis</h3>';
  if(R.Tx===undefined)h+=need('Internal torque',(m.tq?'':'motor torque Tm')+(m.tq||m.tqp?'':', ')+(m.tqp?'':'T1 and T2'));
  else h+=blk('Torque distribution','T(x) = Tm for 0 ≤ x < x_p;  T(x) = Tm − Tp for x_p ≤ x ≤ L','The coupling feeds Tm into the shaft; the pulley takes Tp out at its location. The coupling sits on an overhang before Bearing A.',
    `0 ≤ x < ${f(p.a)} mm: T = ${f(p.Tm)} N·m<br>${f(p.a)} ≤ x ≤ ${f(p.L)} mm: T = ${f(p.Tm)} − ${f(m.Tp)}`,`T = ${f(p.Tm)} N·m, then ${f(p.Tm-m.Tp)} N·m;  max |T| = ${f(R.Tmax)} N·m`);
  h+='<h3>D. Bending moment analysis</h3>';
  if(!m.load)h+=need('Bending moments','T1, T2, φ');
  else h+=blk('Moment in each plane','M(x) = RA·x for x ≤ x_p;  M(x) = RA·x − P (x − x_p) for x > x_p;  M = √(Mv² + Mh²)','The resultant moment peaks under the pulley because the load is a single point force.',
    `Mv(x_p) = ${f(m.RAv)} × ${f(m.a)} = ${f(m.RAv*m.a)} N·m<br>Mh(x_p) = ${f(m.RAh)} × ${f(m.a)} = ${f(m.RAh*m.a)} N·m`,`M_max = ${f(R.Mmax)} N·m at x = ${mm(R.xM)}`);
  h+='<h3>E. Section properties (solid circle)</h3>';
  h+=blk('Area, I, J, Z','A = πd²/4;  I = πd⁴/64;  J = πd⁴/32;  Z = πd³/32','All computed with d in metres.',`d = ${f(m.d)} m`,`A = ${f(m.A)} m²,  I = ${f(m.I)} m⁴,  J = ${f(m.J)} m⁴,  Z = ${f(m.Z)} m³`);
  h+='<h3>F. Bending stress</h3>';
  h+=m.load?blk('Maximum bending stress','σ = M / Z','Outer fibre stress using the resultant moment of both planes.',`σ = ${f(R.Mmax)} / ${f(m.Z)}`,`σ = ${f(R.sig/1e6)} MPa`):need('Bending stress','T1, T2, φ');
  h+='<h3>G. Torsional shear stress</h3>';
  h+=R.tau!==undefined?blk('Maximum torsional shear stress','τ = T·d / (2J)','Largest at the outer surface, along every segment carrying the maximum torque.',`τ = ${f(R.Tmax)} × ${f(m.d)} / (2 × ${f(m.J)})`,`τ = ${f(R.tau/1e6)} MPa (outer surface, 0 ≤ x < x_p)`):need('Torsional shear stress','Tm, T1, T2');
  h+='<h3>G2. Transverse (direct) shear stress</h3>';
  h+=m.load?blk('Maximum transverse shear stress','V = √(Vv² + Vh²);  τV = 4V / (3A)','For a solid circle, transverse shear stress is largest at the neutral axis (4/3 of the average V/A) and zero at the outer fibre. V is largest next to the bearing with the larger reaction.',`V = max(RA, RB) = max(${f(m.RA)}, ${f(m.RB)}) = ${f(R.Vmax)} N<br>τV = 4 × ${f(R.Vmax)} / (3 × ${f(m.A)})`,`τV = ${f(R.tauV/1e6)} MPa`):need('Transverse shear stress','T1, T2, φ');
  h+='<h3>H. Combined stress, critical point and factor of safety</h3>';
  if(R.vm===undefined)h+=need('Combined stress at the critical point','T1, T2, φ and Tm');
  else{
    const c=R.crit;
    h+=blk('Point A: outer fibre in the bending plane','σ = M/Z;  τ = T·d/(2J);  σvm,A = √(σ² + 3τ²)','Bending stress is largest here and transverse shear is zero. Von Mises combines the normal and shear stress.',`σ = ${f(c.M)} / ${f(m.Z)} = ${f(c.s/1e6)} MPa<br>τ = ${f(Math.abs(c.Tq))} × ${f(m.d)} / (2 × ${f(m.J)}) = ${f(c.tT/1e6)} MPa<br>σvm,A = √(${f(c.s/1e6)}² + 3 × ${f(c.tT/1e6)}²)`,`σvm,A = ${f(c.vmA/1e6)} MPa`);
    h+=blk('Point B: neutral axis','σ = 0;  τ = τT + τV;  σvm,B = √3·τ','Bending stress is zero here. Torsional and transverse shear are parallel, so they add on one side of the shaft.',`τ = ${f(c.tT/1e6)} + ${f(c.tV/1e6)} = ${f((c.tT+c.tV)/1e6)} MPa<br>σvm,B = √3 × ${f((c.tT+c.tV)/1e6)}`,`σvm,B = ${f(c.vmB/1e6)} MPa`);
    h+=blk('Governing (critical) section and point','σvm,max = max over x of max(σvm,A, σvm,B)','Checked at 400 stations and on both sides of the pulley. Assumptions: static loading, no axial force, no stress concentrations (keyways, shoulders), no fatigue, belt spans parallel, self-weight ignored.',`max(${f(c.vmA/1e6)}, ${f(c.vmB/1e6)}) at x = ${mm(c.x)}`,`σvm = ${f(R.vm/1e6)} MPa at point ${c.pt}, x = ${mm(c.x)}`);
    const pA=c.prA,pB=c.prB,sA=c.s/1e6,tA=c.tT/1e6,tB=(c.tT+c.tV)/1e6;
    h+=blk('Principal stresses and maximum shear (plane stress)','σ1,2 = σ/2 ± √((σ/2)² + τ²);  τmax = √((σ/2)² + τ²);  tan 2θp = 2τ/σ','The shaft surface is in plane stress (σ along the axis, shear τ, nothing in the other direction), so the third principal stress is zero. Point C, the compression fibre opposite A, has σ1 = −σ2 and σ2 = −σ1 of point A.',`Point A: σ1 = ${f(sA/2)} + √(${f(sA/2)}² + ${f(tA)}²),  σ2 = ${f(sA/2)} − √(${f(sA/2)}² + ${f(tA)}²)<br>Point B: σ1 = 0 + √(0² + ${f(tB)}²),  σ2 = 0 − √(0² + ${f(tB)}²)`,`A: σ1 = ${f(pA.s1/1e6)} MPa, σ2 = ${f(pA.s2/1e6)} MPa, τmax = ${f(pA.tm/1e6)} MPa, θp = ${f(pA.th)}°<br>B: σ1 = ${f(pB.s1/1e6)} MPa, σ2 = ${f(pB.s2/1e6)} MPa, τmax = ${f(pB.tm/1e6)} MPa, θp = ${f(pB.th)}°`);
    h+=p.Sy===null?need('Factor of safety','yield strength Sy'):blk('Factor of safety (von Mises)','FOS = Sy / σvm','Ratio of yield strength to the governing equivalent stress.',`FOS = ${f(p.Sy)} / ${f(R.vm/1e6)}`,`FOS = ${f(R.fos)}`)+blk('Factor of safety (Tresca check)','σ1 − σ3 = √(σ² + 4τ²) at A,  2(τT + τV) at B;  FOS = Sy / (σ1 − σ3)','A more conservative check than von Mises.',`FOS = ${f(p.Sy)} / ${f(R.tr/1e6)}`,`FOS (Tresca) = ${f(R.fosT)}`);
  }
  h+='<h3>I. Shaft deflection</h3>';
  h+=R.yr!==undefined?blk('Deflection by double integration','E·I·y″ = M(x),  y(0) = y(L) = 0','Solved numerically (trapezoidal, 400 steps) for each plane; the resultant is √(yv² + yh²).',`E·I = ${f(p.E*1e9)} × ${f(m.I)} = ${f(p.E*1e9*m.I)} N·m²`,`max |y| = ${f(R.ymax*1e3)} mm at x = ${mm(R.xy)}  (max vertical ${f(Math.max(...R.yv.map(Math.abs))*1e3)} mm, max horizontal ${f(Math.max(...R.yh.map(Math.abs))*1e3)} mm)`):need('Deflection','T1, T2, φ and Young’s modulus E');
  h+='<h3>J. Angle of twist</h3>';
  h+=R.th!==undefined?blk('Twist with varying torque','θ = Σ Tᵢ Lᵢ / (J G)','Segment by segment between x = 0 and x = L, because the torque changes at the pulley.',`θ = [${f(p.Tm)} × ${f(m.a)} + ${f(p.Tm-m.Tp)} × ${f(m.L-m.a)}] / (${f(m.J)} × ${f(p.G*1e9)})`,`θ = ${f(R.th)} rad = ${f(R.thd)}°`):need('Angle of twist','Tm, T1, T2 and shear modulus G');
  $('calcs').innerHTML=h;
}

const ARR=(x1,y1,x2,y2,c,w=2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${({B:'#0b2545',R:'#c0392b',G:'#1e8449',O:'#d68910'})[c]}" stroke-width="${w}" marker-end="url(#ah${c})"/>`;
const T=(x,y,s,a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
const dimH=(x1,x2,y,s)=>`<line x1="${x1}" x2="${x1}" y1="${y-14}" y2="${y+5}" stroke="#555"/><line x1="${x2}" x2="${x2}" y1="${y-14}" y2="${y+5}" stroke="#555"/>${ARR(x1+8,y,x1,y,'B',1)}${ARR(x2-8,y,x2,y,'B',1)}<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" stroke="#0b2545"/>${T((x1+x2)/2,y-5,s)}`;
const dimV=(x,y1,y2,s,lx)=>`<line x1="${x-4}" x2="${x+10}" y1="${y1}" y2="${y1}" stroke="#555"/><line x1="${x-4}" x2="${x+10}" y1="${y2}" y2="${y2}" stroke="#555"/><line x1="${x}" x2="${x}" y1="${y1}" y2="${y2}" stroke="#0b2545" marker-start="url(#ahB)" marker-end="url(#ahB)"/>${T(lx||x+14,(y1+y2)/2+4,s,'start')}`;
const tri=(x,y)=>`<polygon points="${x},${y} ${x-16},${y+24} ${x+16},${y+24}" fill="#dfe6ef" stroke="#0b2545" stroke-width="1.5"/><line x1="${x-24}" x2="${x+24}" y1="${y+26}" y2="${y+26}" stroke="#0b2545" stroke-width="2"/>`;

function layout(p,m){
  const s=520/m.L,x0=110,X=x=>x0+x*s,cy=125,th=Math.max(8,Math.min(40,m.d*s)),pr=Math.max(20,Math.min(95,m.r*s));
  const R0=th/2+30,cx=X(0)-70,tc=p.cw?1:-1;
  const ang=a=>[cx+R0*Math.cos(a),cy+R0*Math.sin(a)];
  const [ax,ay]=ang(-0.8*tc),[bx,by]=ang(0.8*tc);
  let g=`<svg viewBox="0 0 760 390" role="img" aria-label="Shaft layout">
  <rect x="${X(0)-70}" y="${cy-th/2}" width="${s*m.L+110}" height="${th}" fill="#c9d3df" stroke="#0b2545" stroke-width="1.5"/>
  <line x1="${X(0)-100}" x2="${X(m.L)+60}" y1="${cy}" y2="${cy}" stroke="#7a8696" stroke-dasharray="10 3 2 3"/>
  <rect x="${X(0)-100}" y="${cy-th/2-14}" width="38" height="${th+28}" fill="#0b2545"/>${T(X(0)-81,cy-th/2-20,'Motor coupling')}
  <path d="M${ax},${ay} A${R0},${R0} 0 0 ${tc>0?1:0} ${bx},${by}" fill="none" stroke="#d68910" stroke-width="2.5" marker-end="url(#ahO)"/>
  ${T(X(0)-120,cy-R0-4,'Tm = '+(p.Tm===null?'? (enter)':f(p.Tm)+' N·m')+' '+(p.cw?'CW':'CCW'),'start')}
  ${tri(X(0),cy+th/2)}${tri(X(m.L),cy+th/2)}${T(X(0),cy+th/2+50,'Bearing A')}${T(X(m.L),cy+th/2+50,'Bearing B')}
  <rect x="${X(m.a)-10}" y="${cy-pr}" width="20" height="${2*pr}" fill="#e8edf3" stroke="#0b2545" stroke-width="2"/>
  ${T(X(m.a),cy-pr-8,'Flat pulley'+(m.Tp===undefined?'':'  |  Tp = (T1 − T2)·r = '+f(p.T1-p.T2)+' × '+f(m.r)+' = '+f(m.Tp)+' N·m'))}
  ${ARR(X(m.a)-8,cy+pr,X(m.a)-8,cy+pr+70,'R')}${ARR(X(m.a)+8,cy+pr,X(m.a)+8,cy+pr+70,'O')}
  ${T(X(m.a)-14,cy+pr+84,'T1 = '+(p.T1===null?'?':f(p.T1)+' N')+' (tight)','end')}${T(X(m.a)+14,cy+pr+84,'T2 = '+(p.T2===null?'?':f(p.T2)+' N')+' (slack)','start')}
  ${dimV(X(m.a)+26,cy-pr,cy,'r = '+f(p.r)+' mm')}${dimV(X(m.L)+50,cy-th/2,cy+th/2,'d = '+f(p.d)+' mm')}
  ${dimH(X(0),X(m.a),325,'x = '+f(p.a)+' mm')}${dimH(X(0),X(m.L),360,'L = '+f(p.L)+' mm')}
  </svg><p class="muted">Belt direction φ is measured from the downward vertical toward the horizontal plane (not drawn in this view). The coupling sits on an overhang left of Bearing A; no radial load is assumed on it.</p>`;
  return g;
}

function fbdPlane(title,P,RA,RB,m,pl){
  if(P===undefined)return `<div><h4>${title}</h4><p class="muted">Awaiting T1, T2 and φ.</p></div>`;
  const W=600,x0=50,s=500/m.L,y=112,XA=x0,XB=x0+500,XP=x0+m.a*s,Lm=f(m.L*1e3),am=f(m.a*1e3);
  const pe=pl==='v'?`Pv = F·cosφ = ${f(m.F)}·cos(${f(m.phi)}°)`:`Ph = F·sinφ = ${f(m.F)}·sin(${f(m.phi)}°)`;
  const ld=(P>=0?ARR(XP,y-76,XP,y-6,'R',3):ARR(XP,y+76,XP,y+6,'R',3))+T(XP,P>=0?y-96:y+92,pe)+T(XP,P>=0?y-84:y+104,`= ${f(P)} N ${P>=0?'↓':'↑'}`);
  const rc=(x,Rv,eq,an)=>(Rv>=0?ARR(x,y+74,x,y+28,'G',3):ARR(x,y+28,x,y+74,'G',3))+T(x,y+90,eq,an)+T(x,y+102,`= ${f(Rv)} N ${Rv>=0?'↑':'↓'}`,an);
  return `<div><h4>${title}</h4><svg viewBox="0 0 ${W} 300"><line x1="${XA}" x2="${XB}" y1="${y}" y2="${y}" stroke="#0b2545" stroke-width="6"/><polygon points="${XA},${y+4} ${XA-10},${y+22} ${XA+10},${y+22}" fill="#dfe6ef" stroke="#0b2545"/><circle cx="${XB}" cy="${y+12}" r="8" fill="#dfe6ef" stroke="#0b2545"/>${ld}${rc(XA,RA,`RA,${pl} = P(L − x)/L = ${f(P)}×(${Lm} − ${am})/${Lm}`,'start')}${rc(XB,RB,`RB,${pl} = P·x/L = ${f(P)}×${am}/${Lm}`,'end')}${dimH(XA,XP,y+140,'x = '+am+' mm')}${dimH(XA,XB,y+172,'L = '+Lm+' mm')}</svg></div>`;
}
function fbd(p,m){
  let h=fbdPlane('Vertical plane (downward load positive)',m.load?m.Pv:undefined,m.RAv,m.RBv,m,'v')+fbdPlane('Horizontal plane (toward +z positive)',m.load?m.Ph:undefined,m.RAh,m.RBh,m,'h');
  if(m.load){const ph=p.phi*Math.PI/180,cx=130,cy=70,k=60;
    h+=`<div><h4>Pulley load, end view</h4><svg viewBox="0 0 360 150"><circle cx="${cx}" cy="${cy}" r="9" fill="#dfe6ef" stroke="#0b2545"/>${ARR(cx,cy,cx,cy+k*Math.cos(ph),'B',1.5)}${ARR(cx,cy,cx+k*Math.sin(ph),cy,'B',1.5)}${ARR(cx,cy,cx+k*Math.sin(ph),cy+k*Math.cos(ph),'R',3)}${T(cx+k*Math.sin(ph)+8,cy+k*Math.cos(ph)+14,'F = T1 + T2 = '+f(p.T1)+' + '+f(p.T2)+' = '+f(m.F)+' N','start')}${T(cx-6,cy+k*Math.cos(ph)/2,'Fv = F·cosφ = '+f(m.Pv),'end')}${T(cx+k*Math.sin(ph)/2,cy-6,'Fh = F·sinφ = '+f(m.Ph))}</svg></div>`;}
  h+=`<div><h4>Torque balance</h4><p>Coupling torque in: ${p.Tm===null?'<i>not entered</i>':f(p.Tm)+' N·m'}<br>Pulley torque out: Tp = (T1 − T2)·r = ${m.Tp===undefined?'<i>needs T1, T2</i>':f(p.T1-p.T2)+' × '+f(m.r)+' = '+f(m.Tp)+' N·m'}<br>Shaft torque between coupling and pulley: Tm; beyond the pulley: Tm − Tp.</p></div>`;
  $('fbd').innerHTML=h;
}

function plot(id,xs,series,title,unit,pa,eq){
  const el=$(id);
  if(!series){el.innerHTML=`<h4>${title}</h4><p class="muted">Awaiting required inputs.</p>`;return;}
  const W=560,H=210,l=55,rr=15,t=20,b=34,hh=(H-t-b)/2,mid=t+hh,Lx=xs[xs.length-1];
  const mx=Math.max(...series.flatMap(s=>s.y.map(Math.abs)))||1;
  const X=x=>l+x/Lx*(W-l-rr),Y=y=>mid-y/mx*hh;
  const pts=s=>xs.map((x,i)=>X(x).toFixed(1)+','+Y(s.y[i]).toFixed(1)).join(' ');
  let g=`<polygon points="${X(0)},${mid} ${pts(series[0])} ${X(Lx)},${mid}" fill="${series[0].c}" fill-opacity=".15"/>`;
  series.forEach(s=>g+=`<polyline points="${pts(s)}" fill="none" stroke="${s.c}" stroke-width="2"/>`);
  const leg=series.length>1?series.map((s,i)=>`<text x="${l+8+i*90}" y="12" style="fill:${s.c}">${s.n}</text>`).join(''):'';
  el.innerHTML=`<h4>${title} [${unit}]</h4><div class="ceq">${eq||''}</div><svg viewBox="0 0 ${W} ${H}">${g}<line x1="${l}" x2="${W-rr}" y1="${mid}" y2="${mid}" stroke="#555"/><line x1="${l}" x2="${l}" y1="${t}" y2="${H-b}" stroke="#555"/><line x1="${X(pa)}" x2="${X(pa)}" y1="${t}" y2="${H-b}" stroke="#999" stroke-dasharray="4"/>${T(l-4,t+8,'+'+f(mx),'end')}${T(l-4,H-b,'−'+f(mx),'end')}${T(l-4,mid+4,'0','end')}${T(l,H-14,'0')}${T(X(pa),H-14,'x='+f(pa))}${T(W-rr,H-14,'L='+f(Lx))}${T(W/2,H-2,'position along shaft (mm)')}${leg}</svg>`;
}

function cut(){
  if(!ST){return;}
  const {p,m,R}=ST,xm=Number($('sx').value),x=xm/1e3;$('sxv').textContent=f(xm)+' mm';
  const left=x<m.a,rows=[];
  const row=(q,eq,sub,res)=>rows.push(`<tr><td>${q}</td><td>${eq}</td><td>${sub}</td><td><b>${res}</b></td></tr>`);
  let Mr,Tx,Vs,miss=[];
  if(m.load){
    const Vv=m.Vf(x,m.Pv,m.RAv),Vh=m.Vf(x,m.Ph,m.RAh),Mv=m.Mf(x,m.Pv,m.RAv),Mh=m.Mf(x,m.Ph,m.RAh);Mr=Math.hypot(Mv,Mh);
    row('Shear, vertical',left?'Vv = RA,v':'Vv = RA,v − Pv',left?`${f(m.RAv)}`:`${f(m.RAv)} − ${f(m.Pv)}`,f(Vv)+' N');
    row('Shear, horizontal',left?'Vh = RA,h':'Vh = RA,h − Ph',left?`${f(m.RAh)}`:`${f(m.RAh)} − ${f(m.Ph)}`,f(Vh)+' N');
    row('Moment, vertical',left?'Mv = RA,v·x':'Mv = RA,v·x − Pv(x − xp)',left?`${f(m.RAv)} × ${f(x)}`:`${f(m.RAv)} × ${f(x)} − ${f(m.Pv)} × (${f(x-m.a)})`,f(Mv)+' N·m');
    row('Moment, horizontal',left?'Mh = RA,h·x':'Mh = RA,h·x − Ph(x − xp)',left?`${f(m.RAh)} × ${f(x)}`:`${f(m.RAh)} × ${f(x)} − ${f(m.Ph)} × (${f(x-m.a)})`,f(Mh)+' N·m');
    row('Resultant moment','M = √(Mv² + Mh²)',`√(${f(Mv)}² + ${f(Mh)}²)`,f(Mr)+' N·m');
    row('Bending stress','σ = M/Z',`${f(Mr)} / ${f(m.Z)}`,f(Mr/m.Z/1e6)+' MPa');
    Vs=Math.hypot(Vv,Vh);
    row('Resultant shear force','V = √(Vv² + Vh²)',`√(${f(Vv)}² + ${f(Vh)}²)`,f(Vs)+' N');
    row('Transverse shear stress (neutral axis)','τV = 4V/(3A)',`4 × ${f(Vs)} / (3 × ${f(m.A)})`,f(4*Vs/(3*m.A)/1e6)+' MPa');
  }else miss.push('T1, T2, φ (shear, moment, bending stress)');
  if(R.Tx!==undefined){Tx=m.Tf(x);
    row('Internal torque',left?'T = Tm':'T = Tm − Tp',left?f(p.Tm):`${f(p.Tm)} − ${f(m.Tp)}`,f(Tx)+' N·m');
    row('Torsional shear stress','τ = T·d/(2J)',`${f(Tx)} × ${f(m.d)} / (2 × ${f(m.J)})`,f(Tx*m.d/(2*m.J)/1e6)+' MPa');
  }else miss.push('Tm, T1, T2 (torque, torsional shear)');
  if(Mr!==undefined&&Tx!==undefined){const s=Mr/m.Z,t=Math.abs(Tx)*m.d/(2*m.J),tv=4*Vs/(3*m.A),vA=Math.sqrt(s*s+3*t*t),vB=Math.sqrt(3)*(t+tv),v=Math.max(vA,vB);
    row('Von Mises, point A (outer fibre)','σvm = √(σ² + 3τ²)',`√(${f(s/1e6)}² + 3 × ${f(t/1e6)}²)`,f(vA/1e6)+' MPa');
    row('Von Mises, point B (neutral axis)','σvm = √3·(τT + τV)',`√3 × (${f(t/1e6)} + ${f(tv/1e6)})`,f(vB/1e6)+' MPa');
    const qa=pr(s,t),qb=pr(0,t+tv);
    row('Principal stresses, point A','σ1,2 = σ/2 ± √((σ/2)² + τ²)',`${f(s/2e6)} ± √(${f(s/2e6)}² + ${f(t/1e6)}²)`,`σ1 = ${f(qa.s1/1e6)} MPa, σ2 = ${f(qa.s2/1e6)} MPa; τmax = ${f(qa.tm/1e6)} MPa; θp = ${f(qa.th)}°`);
    row('Principal stresses, point B','σ1,2 = ±τ  (σ = 0)',`± √(0² + ${f((t+tv)/1e6)}²)`,`σ1 = ${f(qb.s1/1e6)} MPa, σ2 = ${f(qb.s2/1e6)} MPa; τmax = ${f(qb.tm/1e6)} MPa; θp = ${f(qb.th)}°`);
    row('Critical point at this section','σvm = max(A, B)',`max(${f(vA/1e6)}, ${f(vB/1e6)})`,'point '+(vA>=vB?'A':'B')+', '+f(v/1e6)+' MPa');
    if(p.Sy!==null)row('Factor of safety','FOS = Sy / σvm',`${f(p.Sy)} / ${f(v/1e6)}`,v>0?f(p.Sy*1e6/v):'∞');
  }
  $('cutOut').innerHTML=`<p class="muted">Section at x = ${f(xm)} mm from Bearing A, ${left?'left of':'at or right of'} the pulley (x_p = ${f(p.a)} mm).</p>`+
  (rows.length?`<table><tr><th>Quantity</th><th>Equation</th><th>Substitution (SI)</th><th>Result</th></tr>${rows.join('')}</table>`:'')+(miss.length?`<p class="warn">Missing inputs: ${miss.join('; ')}.</p>`:'');
}

function crit(p,m,R){
  const el=$('crit'),c=R.crit;
  if(!c){el.innerHTML=need('Critical sections and points','T1, T2, φ and Tm');return;}
  const mm=v=>f(v*1e3)+' mm',MP=v=>f(v/1e6)+' MPa',sy=p.Sy!==null,fo=v=>f(p.Sy*1e6/v);
  const RAmax=m.RA>=m.RB,TL=Math.abs(p.Tm)>=Math.abs(p.Tm-m.Tp);
  const r3=(a,b,d)=>`<tr><td>${a}</td><td>${b}</td><td>${d}</td></tr>`;
  let t1=r3('Governing section (highest von Mises stress)',`x = ${mm(c.x)}, ${c.x<m.a?'just left of':'at or right of'} the pulley (xp = ${mm(m.a)})`,`σvm,max = max over x of max(σvm,A, σvm,B) = ${MP(R.vm)} at point ${c.pt}`);
  t1+=r3('Maximum bending moment',`x = ${mm(R.xM)}`,`M = √(Mv² + Mh²) = √(${f(m.Mf(R.xM,m.Pv,m.RAv))}² + ${f(m.Mf(R.xM,m.Ph,m.RAh))}²) = ${f(R.Mmax)} N·m`);
  t1+=r3('Maximum shear force',RAmax?'0 ≤ x &lt; xp (Bearing A to pulley)':'xp ≤ x ≤ L (pulley to Bearing B)',RAmax?`V = RA = √(${f(m.RAv)}² + ${f(m.RAh)}²) = ${f(m.RA)} N`:`V = RB = √(${f(m.RBv)}² + ${f(m.RBh)}²) = ${f(m.RB)} N`);
  t1+=r3('Maximum torque',TL?'0 ≤ x &lt; xp (coupling to pulley)':'xp ≤ x ≤ L (pulley to Bearing B)',`|T| = max(|Tm|, |Tm − Tp|) = max(${f(Math.abs(p.Tm))}, ${f(Math.abs(p.Tm-m.Tp))}) = ${f(R.Tmax)} N·m`);
  if(R.yr){const i=R.yr.indexOf(R.ymax);t1+=r3('Maximum deflection',`x = ${mm(R.xy)}`,`δ = √(δv² + δh²) = √(${f(R.yv[i]*1e3)}² + ${f(R.yh[i]*1e3)}²) = ${f(R.ymax*1e3)} mm`);}
  const s=c.s,tT=c.tT,tV=c.tV,q=(a,b,A,B)=>`<tr><td>${a}</td><td>${b}</td><td>${A}</td><td>${B}</td></tr>`;
  let t2=q('Where on the section','','Outer fibre on the load side of the bending plane (tension). Point C, the opposite fibre, has the same stress in compression.','Neutral axis, 90° from the bending plane, on the side where torsional and transverse shear add');
  t2+=q('Bending stress','σ = M/Z',`${f(c.M)} / ${f(m.Z)} = ${MP(s)}`,'σ = 0');
  t2+=q('Torsional shear','τT = T·d/(2J)',`${f(Math.abs(c.Tq))} × ${f(m.d)} / (2 × ${f(m.J)}) = ${MP(tT)}`,`same = ${MP(tT)}`);
  t2+=q('Transverse shear','τV = 4V/(3A)','τV = 0',`4 × ${f(c.V)} / (3 × ${f(m.A)}) = ${MP(tV)}`);
  t2+=q('Total shear','A: τ = τT;  B: τ = τT + τV',`τ = ${MP(tT)}`,`${f(tT/1e6)} + ${f(tV/1e6)} = ${MP(tT+tV)}`);
  t2+=q('Von Mises','A: √(σ² + 3τ²);  B: √3·τ',`√(${f(s/1e6)}² + 3 × ${f(tT/1e6)}²) = ${MP(c.vmA)}`,`√3 × ${f((tT+tV)/1e6)} = ${MP(c.vmB)}`);
  const pA=c.prA,pB=c.prB,sA=s/1e6,tA=tT/1e6,tB=(tT+tV)/1e6,w=(x,t)=>`√((${f(x/2)})² + ${f(t)}²)`;
  t2+=q('Principal stress σ1','σ1 = σ/2 + √((σ/2)² + τ²)',`${f(sA/2)} + ${w(sA,tA)} = ${MP(pA.s1)}`,`0 + ${w(0,tB)} = ${MP(pB.s1)}`);
  t2+=q('Principal stress σ2','σ2 = σ/2 − √((σ/2)² + τ²)',`${f(sA/2)} − ${w(sA,tA)} = ${MP(pA.s2)}`,`0 − ${w(0,tB)} = ${MP(pB.s2)}`);
  t2+=q('Maximum shear stress','τmax = √((σ/2)² + τ²)',`${w(sA,tA)} = ${MP(pA.tm)}`,`${w(0,tB)} = ${MP(pB.tm)}`);
  t2+=q('Principal angle','θp = ½·atan2(2τ, σ)',`½·atan2(2 × ${f(tA)}, ${f(sA)}) = ${f(pA.th)}°`,`½·atan2(2 × ${f(tB)}, 0) = ${f(pB.th)}°`);
  t2+=q('Factor of safety','FOS = Sy / σvm',sy?`${f(p.Sy)} / ${f(c.vmA/1e6)} = ${fo(c.vmA)}`:'enter Sy',sy?`${f(p.Sy)} / ${f(c.vmB/1e6)} = ${fo(c.vmB)}`:'enter Sy');
  const ph=p.phi*Math.PI/180,cx=160,cy=105,Rr=70,sn=Math.sin(ph),cs=Math.cos(ph);
  const dot=(x,y,n,k)=>`<circle cx="${x}" cy="${y}" r="6" fill="${k}"/>${T(x+(x>=cx?10:-10),y+4,n,x>=cx?'start':'end')}`;
  const svg=`<svg viewBox="0 0 360 210"><circle cx="${cx}" cy="${cy}" r="${Rr}" fill="#e8edf3" stroke="#0b2545" stroke-width="2"/><line x1="${cx+Rr*cs}" y1="${cy-Rr*sn}" x2="${cx-Rr*cs}" y2="${cy+Rr*sn}" stroke="#1e8449" stroke-dasharray="5 3"/><line x1="${cx-Rr*sn}" y1="${cy-Rr*cs}" x2="${cx+Rr*sn}" y2="${cy+Rr*cs}" stroke="#7a8696" stroke-dasharray="2 3"/>${dot(cx+Rr*sn,cy+Rr*cs,'A (tension)','#c0392b')}${dot(cx-Rr*sn,cy-Rr*cs,'C (compression)','#2874a6')}${dot(cx+Rr*cs,cy-Rr*sn,'B (neutral axis)','#d68910')}${T(cx,200,'Cross-section seen along the shaft; neutral axis dashed green')}</svg>`;
  el.innerHTML=`<h3>Critical sections</h3><div class="tw"><table><tr><th>Criterion</th><th>Location</th><th>Equation and value</th></tr>${t1}</table></div><h3>Critical points at the governing section (x = ${mm(c.x)})</h3><div class="grid2"><div class="tw"><table><tr><th>Quantity</th><th>Equation</th><th>Point A${c.pt==='A'?' (governing)':''}</th><th>Point B${c.pt==='B'?' (governing)':''}</th></tr>${t2}</table></div><div>${svg}</div></div>`;
}

IDS.concat(['rot']).forEach(k=>$(k).addEventListener('input',update));
$('sx').addEventListener('input',cut);
$('mat').addEventListener('change',()=>{const v=MAT[$('mat').value];$('E').value=v?v[1]:'';$('G').value=v?v[2]:'';$('Sy').value=v?v[3]:'';$('matInfo').innerHTML=v?`<b>${v[0]}</b><br>E = ${v[1]} GPa &nbsp; G = ${v[2]} GPa &nbsp; Sy = ${v[3]} MPa`:'Select a material. E, G and yield strength are filled in automatically.';update();});
update();

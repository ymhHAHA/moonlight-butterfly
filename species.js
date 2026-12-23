/* Parametric surfaces in specimen space. X spans the body, Y is up, Z faces the observer. */
window.makeButterfly = function (count) {
  const tau = Math.PI * 2;
  let seed = 871013;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const mix = (a,b,t) => a+(b-a)*t;
  const tint = (a,b,t) => a.map((v,i)=>mix(v,b[i],t));
  const pearl=[1,.86,.59];
  const violet=[.42,.28,.91], orchid=[.97,.49,.87], amber=[1,.79,.44];
  const fore=[[.10,.13],[.44,.89],[1.42,1.63],[2.02,1.75],[2.13,1.53],[1.94,.79],[1.62,.38],[1.18,.08],[.58,-.13]];
  const hind=[[.12,-.06],[.62,.10],[1.38,.40],[1.57,.18],[1.43,-.44],[1.22,-.69],[1.05,-1.34],[.94,-.91],[.63,-.94],[.35,-.68]];
  function outline(poly,s) {
    const k=(s-Math.floor(s))*poly.length,i=Math.floor(k)%poly.length,t=k%1,n=poly.length;
    const a=poly[(i+n-1)%n],b=poly[i],c=poly[(i+1)%n],d=poly[(i+2)%n];
    return b.map((x,j)=>.5*((2*x)+(-a[j]+c[j])*t+(2*a[j]-5*x+4*c[j]-d[j])*t*t+(-a[j]+3*x-3*c[j]+d[j])*t*t*t));
  }
  function butterfly() {
    const r=random(),u=random(),v=random(),d=random(),side=random()<.5?-1:1;
    let x,y,z,c,shine=.65+.4*d;
    if(r<.95) {
      const top=r<.58,poly=top?fore:hind,root=top?[.18,.04]:[.20,-.13];
      let s=u,rad=Math.sqrt(v);
      const pattern=random();
      if(pattern<.18) rad=1-random()*.012;
      else if(pattern<.42) s=(Math.floor(u*12)+.17*Math.sin(rad*4))/12;
      else if(pattern<.56) rad=(Math.floor(rad*19)+.06*d)/19;
      const rim=outline(poly,s);
      x=mix(root[0],rim[0],rad);y=mix(root[1],rim[1],rad);
      z=.21*x+.17*Math.sin(Math.PI*rad)+.055*Math.sin(y*4+x*2);
      const band=.5+.5*Math.cos(rad*16+.7*Math.cos(s*20));
      c=tint(violet,orchid,.16+.68*band);
      if(!top)c=tint(c,[.48,.71,1],.24);
      if(rad>.78 && rad<.92)c=tint(c,amber,.65);
      if(pattern<.42){c=tint(c,rad>.95?amber:[.88,.74,1],.75);shine*=1.25;}
      // Elliptical eyespots with a gold crescent offset from the indigo centre.
      const spot=Math.hypot((x-(top?1.50:.98))/.23,(y-(top?.98:-.43))/.19);
      if(spot<1.25){
        if(spot>.87){c=tint(orchid,amber,.68);shine*=1.32;}
        else if(spot>.57){c=tint(violet,[.28,.84,.98],.75);}
        else {c=[.25,.18,.45];shine*=.7;}
      }
      if(Math.cos(s*84)>.63 && rad>.89 && rad<.965){c=pearl;shine=1.18;}
      x*=side;
    } else if(r<.986) {
      y=mix(-.79,.66,u);const radius=.092*Math.sin(u*Math.PI)**.54*(.82+.18*Math.cos(y*20));
      x=radius*Math.cos(v*tau);z=.13+radius*Math.sin(v*tau);c=tint(violet,pearl,.52+.35*d);
    } else {
      x=side*(.04+.39*u*u);y=.53+.62*u-.10*u*u;z=.14+.10*u;c=tint(orchid,pearl,u);
    }
    return [x*1.25,(y-.14)*1.25,z*1.25,...c.map(n=>n*shine)];
  }
  const wings=new Float32Array(count*6),seeds=new Float32Array(count*2);
  for(let i=0;i<count;i++) {
    wings.set(butterfly(),i*6);
    seeds.set([random(),random()],i*2);
  }
  // Longitude, current, cross-current offset and depth remain attached to each wing scale.
  const currents=new Float32Array(count*4);
  for(let i=0;i<count;i++){
    currents.set([random(),random(),random()+random()+random()-1.5,random()],4*i);
  }
  // A thin membrane behind the lead butterfly's scales gives its wings body.
  const membrane=[],rims=[];
  for(const side of [-1,1]){
    for(const poly of [hind,fore]){
      const root=poly===fore?[.18,.04]:[.20,-.13];
      const rows=[];
      for(let ring=0;ring<=10;ring++){
        const r=ring/10,row=[];
        for(let i=0;i<=80;i++){
          const edge=outline(poly,i/80);
          const x=mix(root[0],edge[0],r),y=mix(root[1],edge[1],r);
          const z=.21*x+.17*Math.sin(Math.PI*r)+.055*Math.sin(y*4+x*2);
          row.push([side*x*1.25,(y-.14)*1.25,z*1.25,r]);
        }
        rows.push(row);
      }
      rims.push(rows[10]);
      for(let r=0;r<10;r++)for(let i=0;i<80;i++){
        const a=rows[r],b=rows[r+1];
        membrane.push(...a[i],...b[i],...b[i+1],...a[i],...b[i+1],...a[i+1]);
      }
    }
  }
  // The odd stride visits each texel of a power-of-two plane at most once.
  function fillDustPlane(pixels,plane){
    pixels.fill(0);
    let state=58913+plane*7717;
    const grains=Math.floor(pixels.length*1600000/(2048*1024));
    for(let i=0;i<grains;i++){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const light=state/4294967296;
      pixels[(i*1301081+plane*7169)&(pixels.length-1)]=8+247*light*light*light*light*light;
    }
  }
  return {wings,seeds,currents,membrane:new Float32Array(membrane),rims,fillDustPlane};
};

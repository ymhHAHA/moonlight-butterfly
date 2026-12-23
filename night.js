/* A seeded star field, generated once per layout. The noise tile is shared with the ocean. */
window.makeNightSky = function(width,height) {
  const sky=document.createElement("canvas");
  const scale=Math.min(1,1900/Math.max(width,height));
  sky.width=Math.round(width*scale);
  sky.height=Math.round(height*scale);
  const ctx=sky.getContext("2d");
  const w=sky.width,h=sky.height;
  let seed=71304;
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const tile=Uint8Array.from({length:65536},()=>rand()*256);
  function noise(x,y) {
    const i=Math.floor(x),j=Math.floor(y);
    let u=x-i,v=y-j;
    u=u*u*(3-2*u);
    v=v*v*(3-2*v);
    const a=i&255,b=(i+1)&255,c=(j&255)*256,d=((j+1)&255)*256;
    return ((tile[c+a]*(1-u)+tile[c+b]*u)*(1-v)+(tile[d+a]*(1-u)+tile[d+b]*u)*v)/255;
  }
  function clouds(x,y) {
    let amp=.50,sum=0;
    for(let i=0;i<7;i++){
      sum+=amp*noise(x,y);
      const nx=x*1.68-y*1.22;
      y=x*1.22+y*1.68;
      x=nx;
      amp*=.51;
    }
    return sum;
  }
  const pixels=ctx.createImageData(w,h);
  const data=pixels.data;
  const aspect=w/h;
  for(let j=0;j<h;j++) {
    const y=j/h;
    const air=Math.exp(-Math.abs(y-.755)*9);
    for(let i=0;i<w;i++) {
      const x=(i/w-.5)*aspect;
      const gas=clouds(x*4+17,y*4+8);
      const lane=x+.28-y*.61+.29*(gas-.5);
      const dust=clouds(x*8+gas*2,y*8+gas*1.85);
      const mass=Math.exp(-lane*lane*12);
      const knots=Math.pow(Math.max(.04,gas*.67+dust*.56-.24),2.65);
      const light=mass*knots*3.8;
      const rose=.5+.5*Math.sin(y*10+x*5+gas*6);
      const vignette=Math.max(.42,1-.47*x*x-.7*(y-.48)**2);
      const veil=.28*gas+.60*dust;
      const haze=Math.exp(-((x-.02)**2)*3.3)*air;
      const speck=rand()*3;
      const k=(j*w+i)*4;
      data[k]=(4+11*veil+light*(47+112*rose)+air*24+haze*83+speck)*vignette;
      data[k+1]=(7+16*veil+light*(66+15*rose)+air*47+haze*89+speck)*vignette;
      data[k+2]=(19+39*veil+light*(160+60*rose)+air*83+haze*98+speck)*vignette;
      data[k+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  ctx.globalCompositeOperation="lighter";
  const starSize=Math.max(.68,Math.min(1.7,h/950));
  const n=Math.round(w*h/190);
  const candidates=[];
  for(let i=0;i<n;i++) {
    const y=rand()*.755;
    const x=i<n*.48 ? rand() : .5+(-.28+y*.61+(rand()+rand()+rand()-1.5)*.40)/aspect;
    if(x<0 || x>1)continue;
    const a=rand(),r=(.19+.58*rand()+1.1*a**25)*starSize;
    const px=x*w,py=y*h;
    const strength=(.10+.77*a**3)*Math.min(1,(.755-y)*9);
    const color=rand()<.16?"#ffdeca":"#badbff";
    if(a>.97)candidates.push({x,y,r,strength,color,a});
    else drawStar(px,py,r,strength,color,a);
  }
  function drawStar(px,py,r,strength,color,a){
    ctx.globalAlpha=strength;
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2);ctx.fill();
    if(a<.93)return;
    const radius=r*(a>.997?15:6);
    const g=ctx.createRadialGradient(px,py,0,px,py,radius);
    g.addColorStop(0,"rgba(221,225,255,.85)");
    g.addColorStop(.14,"rgba(114,160,255,.32)");
    g.addColorStop(1,"rgba(53,98,223,0)");
    ctx.fillStyle=g;ctx.fillRect(px-radius,py-radius,radius*2,radius*2);
    if(a>.997){
      ctx.globalAlpha*=.58;
      ctx.fillRect(px-radius,py-.48,2*radius,.96);
      ctx.fillRect(px-.48,py-radius,.96,2*radius);
    }
  }
  candidates.sort((left,right)=>right.strength-left.strength);
  const brightest=candidates.slice(0,Math.min(18,Math.max(4,Math.round(n*.002))));
  for(const star of candidates){
    const {x,y,r,strength,color,a}=star;
    drawStar(x*w,y*h,r,brightest.includes(star) ? strength*.35 : strength,color,a);
  }
  for(const star of brightest){
    star.phase=rand()*Math.PI*2;
    star.speed=1.1+rand()*1.05;
  }
  const flare=document.createElement("canvas");
  flare.width=flare.height=64;
  const brush=flare.getContext("2d");
  const halo=brush.createRadialGradient(32,32,0,32,32,32);
  halo.addColorStop(0,"#ffffff");
  halo.addColorStop(.09,"#dceaff");
  halo.addColorStop(.22,"rgba(142,188,255,.45)");
  halo.addColorStop(1,"rgba(89,126,255,0)");
  brush.fillStyle=halo;
  brush.fillRect(0,0,64,64);
  brush.fillStyle="rgba(238,246,255,.8)";
  brush.fillRect(3,31,58,2);
  brush.fillRect(31,3,2,58);
  ctx.globalAlpha=1;
  return {sky,tile,brightest,flare};
};

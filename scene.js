window.createHabitat = function (canvas, backdrop) {
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const state={spread:0,yaw:0,pitch:0,zoom:1,motion:1,flying:false};
  const gl=canvas.getContext("webgl",{alpha:true,antialias:false,depth:false,premultipliedAlpha:true});
  const count=gl?(innerWidth<700?16000:26000):4800;
  // Retain the previous whole-flock budget as the baseline for the expanded cloud.
  const previousScatterBudget=2*(count+8*Math.min(1500,count*.10));
  const scatterCount=3*previousScatterBudget;
  const tideSpeed=1.22;
  const points=makeButterfly(scatterCount);
  const ctx=backdrop.getContext("2d");
  let width,height,ratio,centerX,centerY,unit,frame=0,last=0,time=0,spread=0,yaw=0,pitch=0,zoom=1;
  let birth=-10,origin=[0,0],pulseTime=0,night,renderer,draw,inflow=0;
  const tau=Math.PI*2;
  const bodies=[];
  const launchTurn=.85, routeDuration=9.8;
  const fract=x=>x-Math.floor(x);
  const seaFlock=Array.from({length:18},(_,i)=>({
    id:i+1,delay:.18+Math.floor(i/6)*1.05+(i%6)*.14,
    u:.13+.66*fract(i*.618034+.29),v:.79+.12*fract(i*.414214+.23),
    size:[.11,.27,.49,.15,.36,.67][(i+Math.floor(i/6)*2)%6],
    phase:i*2.39996,slot:1+i%8,age:0,active:false,landing:0,rippleAge:2
  }));
  const routeEnd=launchTurn+routeDuration+.32*seaFlock[seaFlock.length-1].delay;
  let flightTime=0,extraBeat=0,returnTurn=0;
  const defaultCourse=Math.PI/4;
  let course=defaultCourse,targetCourse=defaultCourse,firstTip=null;
  const flockCourses=new Float32Array(9).fill(defaultCourse);
  state.steer=(x,y)=>{
    if(!state.flying || state.spread || flightTime>=routeEnd)return;
    if(!firstTip)firstTip={x,y};
    if(!firstTip.moved && Math.hypot(x-firstTip.x,y-firstTip.y)<.035)return;
    firstTip.moved=true;
    if(Math.hypot(x-.5,y-.5)<.065)return;
    const angle=Math.atan2(x-.5,.5-y);
    // Unwrap the heading so crossing the bottom edge takes the shorter turn.
    const delta=angle-course;
    targetCourse=course+Math.atan2(Math.sin(delta),Math.cos(delta));
  };
  function easeInOut(value){
    const t=clamp(value,0,1);
    return t*t*(3-2*t);
  }
  // Project the course past the viewport edge on both portrait and landscape screens.
  function flyAlongCourse(actor,index,delay=0,duration=routeDuration){
    const age=flightTime-delay;
    const lift=easeInOut(age/launchTurn);
    const travel=easeInOut((age-launchTurn*.5)/duration);
    const beat=actor.phase*1.85+extraBeat;
    actor.beat=beat;
    actor.lift=lift;
    if(lift===0)return;
    const arc=Math.sin(travel*Math.PI);
    const row=Math.ceil(index/2),side=index===0 ? 0 : index%2 ? -1 : 1;
    const direction=flockCourses[index];
    const horizontal=Math.sin(direction),vertical=Math.cos(direction);
    const edge=Math.max(Math.abs(horizontal),Math.abs(vertical));
    const dx=width*(.64-row*.013+side*.006)*horizontal/edge;
    const dy=height*(.58-row*.010-side*.008)*vertical/edge;
    actor.z-=travel*(11.5+row*.18);
    const scale=unit*zoom*8/(8-actor.z);
    const rise=arc*height*.041+height*.006*lift*(1-travel)*Math.sin(beat-.45);
    actor.x+=(dx/scale-actor.x)*travel;
    actor.y+=(dy/scale-actor.y)*travel+rise/scale;
    const adjustment=Math.atan2(dx*vertical-dy*horizontal,dx*horizontal+dy*vertical);
    const heading=-direction-adjustment+Math.PI*returnTurn;
    actor.turn+=(-1.06+.12*Math.sin(beat*.24)-actor.turn)*lift;
    actor.bank+=(heading+.17*arc+.07*Math.sin(beat*.5)-actor.bank)*lift;
    actor.size*=Math.exp(-travel*(index===0 ? 1.5 : .96));
    actor.glow*=(1+lift*.12)*(1-travel*.29);
  }
  function riseFromSea(dt){
    for(const butterfly of seaFlock){
      if(!butterfly.active){
        if(!state.flying || state.spread || flightTime<butterfly.delay)continue;
        butterfly.active=true;
        butterfly.age=0;
        butterfly.landing=0;
        butterfly.rippleAge=0;
      }
      butterfly.age+=dt;
      const phase=butterfly.phase;
      if(state.flying){
        butterfly.landing=Math.max(0,butterfly.landing-dt);
      }else if(flightTime<=butterfly.delay+.55 && spread<.22 && !state.spread){
        const previous=butterfly.landing;
        butterfly.landing+=dt/(1.58+.32*Math.sin(phase));
        if(previous<.81 && butterfly.landing>=.81)butterfly.rippleAge=0;
        if(butterfly.landing>=1){butterfly.active=false;continue;}
      }
      const dive=easeInOut(butterfly.landing);
      const rise=easeInOut(butterfly.age/1.8)*(1-dive);
      const submerged=easeInOut((butterfly.landing-.76)/.24);
      const opacity=Math.min(1,butterfly.age*1.65)*(1-submerged);
      const z=-.6+.55*Math.sin(phase);
      const projection=unit*zoom*8/(8-z);
      const u=butterfly.u+rise*(.04+.022*Math.sin(time*1.5+phase))+.045*Math.sin(dive*Math.PI)*Math.cos(phase);
      const v=butterfly.v-rise*(.17+.04*Math.cos(phase))+.035*submerged;
      const detail=Math.round((gl?1:.3)*(1040+butterfly.size*8500));
      const actor={
        x:(width*u-centerX)/projection,y:(centerY-height*v)/projection,z,
        turn:.52*Math.sin(time*.74+phase),bank:-.23+.26*Math.sin(phase+time*.85)+Math.PI*Math.max(returnTurn,dive),
        size:butterfly.size*(.24+.76*rise),cloudId:butterfly.id,
        phase:time*2.25+phase,glow:1.1*opacity,
        detail:Math.round(detail*(1+2*easeInOut(spread))),scatter:spread
      };
      flyAlongCourse(actor,butterfly.slot,butterfly.delay,routeDuration-.68*butterfly.delay);
      bodies.push(actor);
    }
  }
  function choreograph(dt) {
    const t=time;
    const detail=Math.round(count+(scatterCount-count)*easeInOut(spread));
    const host={x:0,y:0,z:-.9,turn:yaw,bank:0,size:1.19,leader:true,phase:t,glow:.96,detail,scatter:spread};
    flyAlongCourse(host,0);
    bodies.length=0;
    bodies.push(host);
    riseFromSea(dt);
    bodies.sort((a,b)=>a.z-b.z);
  }
  // Software projection keeps the exhibit usable when hardware acceleration is unavailable.
  function software() {
    const c=canvas.getContext("2d");
    const b=points.wings;
    const palette=Array.from({length:scatterCount},(_,i)=>"rgb("+[3,4,5].map(j=>Math.min(255,Math.round(b[i*6+j]*245))).join(",")+")");
    const haze=["#aaa1fa","#c398ed","#ccb4ee","#c5e4ff"];
    const grains=new Uint8Array(1024*512);
    const layers=[[96,187,255],[173,120,255],[111,217,255],[255,174,132]].map(([r,g,b],plane)=>{
      const sheet=document.createElement("canvas");
      sheet.width=1024;sheet.height=512;
      const brush=sheet.getContext("2d"),image=brush.createImageData(1024,512);
      points.fillDustPlane(grains,plane);
      for(let i=0;i<grains.length;i++){
        const y=Math.floor(i/1024)/512;
        const edge=Math.sin(y*Math.PI);
        image.data[i*4]=r;image.data[i*4+1]=g;image.data[i*4+2]=b;
        image.data[i*4+3]=grains[i]*edge*edge;
      }
      brush.putImageData(image,0,0);
      return sheet;
    });
    return function() {
      const tide=time*tideSpeed;
      c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,width,height);
      if(spread>.04){
        c.save();
        c.globalCompositeOperation="lighter";
        c.translate(centerX,centerY);
        layers.forEach((sheet,plane)=>{
          const open=easeInOut((spread-.04-.05*plane)/.8);
          const phase=plane*1.83+tide*(.15+.04*plane);
          c.save();
          c.rotate((1-open)*(1+inflow)+.35*Math.sin(phase));
          c.scale(.14+.86*open,.14+.86*open);
          c.globalAlpha=.51*open;
          c.drawImage(sheet,-width*.78+width*.13*Math.cos(phase),height*(.32*Math.sin(phase)-.42),width*1.56,height*.84);
          c.restore();
        });
        c.restore();
      }
      for(const actor of bodies){
      const cy=Math.cos(actor.turn),sy=Math.sin(actor.turn),cx=Math.cos(pitch),sx=Math.sin(pitch);
      const scale=unit*zoom;
      if(actor.leader && actor.scatter<.18){
        c.fillStyle="#68408b";
        c.globalAlpha=.49*(1-easeInOut(actor.scatter/.18));
        for(const rim of points.rims){
          c.beginPath();
          for(const [x,y,z] of rim){
            const flap=.32+.14*actor.lift+(.52+.29*actor.lift)*Math.sin(actor.beat+y*.13);
            const wx=x*Math.cos(flap),wz=z+Math.abs(x)*Math.sin(flap);
            const depth=wz*cy-wx*sy,qx=wx*cy+wz*sy,qy=y*cx-depth*sx;
            const lens=scale*8/Math.max(3.5,8-(y*sx+depth*cx)*actor.size-actor.z);
            const cs=Math.cos(actor.bank),sn=Math.sin(actor.bank);
            c.lineTo(centerX+(actor.x+(qx*cs-qy*sn)*actor.size)*lens,
              centerY-(actor.y+(qx*sn+qy*cs)*actor.size)*lens);
          }
          c.closePath();c.fill();
        }
      }
      const id=actor.cloudId||0;
      for(let i=0;i<actor.detail;i++) {
        const j=i*6,seed=points.seeds[i*2];
        const flap=.32+.14*actor.lift+(.52+.29*actor.lift)*Math.sin(actor.beat+b[j+1]*.13);
        const x=b[j]*Math.cos(flap),y=b[j+1],z=b[j+2]+Math.abs(b[j])*Math.sin(flap);
        const z1=z*cy-x*sy,depth=y*sx+z1*cx,persp=8/Math.max(3.5,8-depth*actor.size-actor.z);
        const qx=x*cy+z*sy,qy=y*cx-z1*sx,cs=Math.cos(actor.bank),sn=Math.sin(actor.bank);
        let px=centerX+((qx*cs-qy*sn)*actor.size+actor.x)*scale*persp,py=centerY-((qx*sn+qy*cs)*actor.size+actor.y)*scale*persp;
        const dx=px-origin[0],dy=py-origin[1],dist=Math.hypot(dx,dy);
        const push=Math.exp(-((dist/scale-pulseTime*2.6)**2)*25-pulseTime*1.5)*scale*.13/Math.max(1,dist);
        px+=dx*push;py+=dy*push;
        let color=palette[i],alpha=clamp((.6+.29*depth)*actor.glow,0,.98);
        let size=(.8+1.3*seed)*persp*Math.sqrt(actor.size);
        if(actor.scatter>0){
          const k=i*4,data=points.currents,layer=fract(data[k+3]+id*.38197);
          const stream=fract(data[k+1]+id*.41421)*7,lane=Math.floor(stream);
          const release=.095*(lane%3)+.14*points.seeds[i*2+1];
          const outward=easeInOut((actor.scatter-release)/.64);
          const x=2.42*(fract(data[k]+id*.61803+tide*(.009+.013*layer))-.5);
          const phase=x*2.85+lane*1.61-tide*.31;
          const swell=.5+.5*Math.sin(phase*.88+tide*.14);
          const y=lane===6 ? (fract(stream)-.5)*2.4+.062*Math.sin(phase) :
            (lane-2.5)*.39+.27*Math.sin(phase)+.14*Math.sin(1.7*x+lane*.74+tide*.17)
              +data[k+2]*(.033+.27*swell*swell)+.051*(layer-.5);
          const radius=easeInOut((actor.scatter+.09*(layer-.5)-.12)/.87);
          const angle=(1-radius)*(1.55+.14*lane+.32*layer);
          const arrival=.035+.11*(1-Math.min(1,Math.abs(b[j])*.38))+.08*seed;
          const loose=easeInOut((actor.scatter-arrival)/.32);
          const m=outward+(loose-outward)*inflow;
          const dy=y-(1-2*centerY/height);
          const spiralX=centerX+width*.5*radius*(x*Math.cos(angle)-dy*Math.sin(angle));
          const spiralY=centerY-height*.5*radius*(x*Math.sin(angle)+dy*Math.cos(angle));
          px+=(width*(.5+.5*x)-px)*outward*(1-inflow)+(spiralX-px)*loose*inflow;
          py+=(height*(.5-.5*y)-py)*outward*(1-inflow)+(spiralY-py)*loose*inflow;
          const crest=.5+.5*Math.cos(phase*1.52+tide*.37+data[k+2]);
          alpha+=((.17+.46*layer*layer)*(.60+.40*crest)*actor.glow-alpha)*m;
          alpha*=1-m*easeInOut((Math.abs(x)-1.07)/.14);
          alpha*=(1-.55*m)*(1-.58*(1-radius)*inflow*easeInOut(actor.scatter/.21));
          if(m>.5)color=haze[layer>.8 ? 3 : Math.floor(swell*2.99)];
          size+=(.85+1.05*layer-size)*m;
        }
        c.fillStyle=color;c.globalAlpha=alpha;c.fillRect(px,py,size,size);
      }
      }
      c.globalAlpha=1;
    };
  }
  function initialize(){
    if(gl){
      renderer=createStarlight(gl,points);
      draw=()=>renderer.render({width,height,ratio,centerX,centerY,scale:unit*zoom,pitch,origin,pulseTime,time,tide:time*tideSpeed,bodies,inflow});
    }else {
      canvas.parentElement.classList.add("software");
      draw=software();
    }
  }
  initialize();
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();cancelAnimationFrame(frame);});
  canvas.addEventListener("webglcontextrestored",()=>{initialize();resize(true);last=0;frame=requestAnimationFrame(animate);});
  function resize(force=false) {
    const dpr=Math.min(devicePixelRatio||1,1.65);
    if(!force && width===canvas.clientWidth && height===canvas.clientHeight && ratio===dpr)return;
    width=canvas.clientWidth;height=canvas.clientHeight;ratio=dpr;
    if(!width || !height)return;
    canvas.width=backdrop.width=Math.round(width*ratio);
    canvas.height=backdrop.height=Math.round(height*ratio);
    centerX=width*.5;centerY=height*.462;
    unit=Math.min(width*(height>width*1.24?.143:.135),height*.155);
    night=makeNightSky(canvas.width,canvas.height);
    renderer?.resize(canvas.width,canvas.height,night);
  }
  function ambient(dt) {
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,width,height);
    if(!gl)ctx.drawImage(night.sky,0,0,width,height);
    ctx.globalCompositeOperation="lighter";
    for(const butterfly of seaFlock){
      if(butterfly.rippleAge>1.6)continue;
      const age=butterfly.rippleAge/1.6;
      butterfly.rippleAge+=dt;
      const radius=(.004+.026*age)*Math.min(width,height);
      ctx.strokeStyle="rgba(204,182,255,"+(.52*(1-age))+")";
      ctx.lineWidth=.85;
      ctx.beginPath();
      ctx.ellipse(width*butterfly.u,height*butterfly.v,radius,radius*.19,0,0,tau);
      ctx.stroke();
    }
    for(const star of night.brightest){
      const pulse=(.5+.5*Math.sin(time*star.speed+star.phase))**2;
      const radius=star.r*height/night.sky.height*(6+6*pulse);
      ctx.globalAlpha=star.strength*(.24+.76*pulse);
      ctx.drawImage(night.flare,star.x*width-radius,star.y*height-radius,2*radius,2*radius);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation="source-over";
    if(pulseTime<2) {
      ctx.strokeStyle="rgba(177,234,233,"+(.40*Math.exp(-pulseTime*2))+")";
      ctx.lineWidth=1;ctx.beginPath();ctx.arc(origin[0],origin[1],Math.max(1,pulseTime*unit*zoom*2.6),0,tau);ctx.stroke();
    }
  }
  function animate(now) {
    const dt=Math.min((now-(last||now))/1000,.10);last=now;
    state.onFrame?.(now);time+=dt*state.motion;pulseTime=Math.max(0,now/1000-birth);
    const ease=1-Math.exp(-dt*5);
    if(state.flying && !state.spread){
      flightTime=Math.min(routeEnd,flightTime+dt);
      course+=(targetCourse-course)*(1-Math.exp(-dt*5));
      flockCourses[0]=course;
      for(let i=1;i<flockCourses.length;i++){
        flockCourses[i]+=(course-flockCourses[i])*(1-Math.exp(-dt*(5.6-i*.35)));
      }
    }else if(!state.flying){
      // Finish the return under the star cloud, before the wings become visible.
      flightTime=Math.max(0,flightTime-dt*(1.36+spread*9.6));
      if(flightTime===0){
        course=targetCourse=defaultCourse;
        flockCourses.fill(defaultCourse);
      }
    }
    returnTurn+=((!state.flying && flightTime>0 ? 1 : 0)-returnTurn)*(1-Math.exp(-dt*2.2));
    extraBeat+=dt*state.motion*2.15*easeInOut(flightTime/launchTurn);
    const gathering=!state.flying && !state.spread && spread>0;
    inflow+=((gathering ? 1 : 0)-inflow)*(1-Math.exp(-dt*4.5));
    spread+=clamp(state.spread-spread,-dt*state.motion*(gathering ? .34 : .80),dt*state.motion*.41);
    zoom+=(state.zoom-zoom)*ease;
    yaw+=(state.yaw+.10*Math.sin(time*.24)-yaw)*ease;
    pitch+=(state.pitch+.17+.045*Math.sin(time*.3)-pitch)*ease;
    choreograph(dt*state.motion);ambient(dt*state.motion);draw();frame=requestAnimationFrame(animate);
  }
  state.pulse=(x=centerX,y=centerY)=>{origin=[x,y];birth=performance.now()/1000;};
  state.fly=()=>{
    firstTip=null;
    state.flying=true;
    state.spread=0;
    state.zoom=1;
    state.yaw=0;
    state.pitch=0;
  };
  state.recall=()=>{
    state.flying=false;
    state.spread=0;
  };
  state.reset=()=>{
    state.flying=false;
    state.yaw=0;state.pitch=0;state.zoom=1;state.spread=0;
  };
  state.motion=matchMedia("(prefers-reduced-motion: reduce)").matches?.22:1;
  new ResizeObserver(()=>resize()).observe(canvas);resize();frame=requestAnimationFrame(animate);
  return state;
};

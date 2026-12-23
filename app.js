(() => {
  const $=id=>document.getElementById(id);
  const stage=$("observatory"),canvas=$("specimen");
  const scene=createHabitat(canvas,$("ocean"));
  const paths={
    hand:"M7 12 L7 6 Q8 4 9 6 L9 11 L9 4 Q10 2 12 4 L12 11 L12 4 Q14 2 15 5 L15 11 L15 6 Q17 4 18 7 L18 14 C18 23 10 24 6 17 L3 12 Q3 9 5 11 L7 13",
    sound:"M3 10 L7 10 L12 6 L12 18 L7 14 L3 14 Z M16 10 L20 14 M20 10 L16 14",
    playing:"M3 10 L7 10 L12 6 L12 18 L7 14 L3 14 Z M15 8 Q19 12 15 16 M18 5 Q24 12 18 19",
    help:"M21 12 A9 9 0 1 1 3 12 A9 9 0 1 1 21 12 M9 9 Q9 6 12 6 Q17 6 15 10 Q14 12 12 13 L12 14 M12 17 L12 17.3",
    reset:"M4 10 A8 8 0 1 1 5 17 M4 5 L4 10 L9 10"
  };
  function icons() {
    for(const host of document.querySelectorAll("[data-icon]")) {
      const icon=host.firstElementChild||host.appendChild(document.createElement("canvas"));
      icon.width=icon.height=64;
      const c=icon.getContext("2d");c.scale(64/26,64/26);c.translate(1,1);
      c.lineWidth=1.45;c.lineCap=c.lineJoin="round";c.strokeStyle=getComputedStyle(host).color;
      c.stroke(new Path2D(paths[host.dataset.icon]));
    }
  }
  function mark() {
    const c=document.querySelector(".brandmark").getContext("2d");c.scale(2,2);
    c.strokeStyle="#91e7df";c.lineWidth=1.2;
    for(let k=0;k<5;k++){
      c.beginPath();c.moveTo(3+k,25+k*2);c.bezierCurveTo(12,27+k*2,21,3+k*1.8,36-k,8+k*2.2);
      c.bezierCurveTo(31,14+k*2.2,27,32+k*1.5,15,35+k);c.stroke();
    }
  }
  let messageTimer;
  function message(text,delay=3500) {
    $("message").textContent=text;$("message").hidden=false;clearTimeout(messageTimer);
    messageTimer=setTimeout(()=>$("message").hidden=true,delay);
  }
  function fly(){
    if(scene.flying && !scene.spread)return;
    scene.fly();
    chime(784);
    label("单指 · 起飞");
  }
  $("reset").onclick=()=>{scene.reset();label(tracker?"手势已开启":"粒子共振中");message("视角已复位",1300);};
  function guide(open){$("guide").hidden=!open;$("help").setAttribute("aria-expanded",String(open));}
  $("help").onclick=()=>guide($("guide").hidden);
  $("close-help").onclick=()=>{guide(false);$("help").focus();};
  document.addEventListener("pointerdown",e=>{if(!$("guide").contains(e.target)&&!$("help").contains(e.target))guide(false);});
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const pointers=new Map();let distance=0,moved=false,startX=0,startY=0;
  function gap(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);}
  canvas.onpointerdown=e=>{
    if(e.pointerType==="mouse"&&e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1){startX=e.clientX;startY=e.clientY;moved=false;}
    else if(pointers.size===2){distance=gap();moved=true;}
  };
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){
      const next=gap();if(distance>1)scene.zoom=clamp(scene.zoom*next/distance,.55,2.15);distance=next;
    }else if(pointers.size===1){
      if(Math.hypot(e.clientX-startX,e.clientY-startY)>4)moved=true;
      scene.yaw+=(e.clientX-prev.x)*.007;scene.pitch=clamp(scene.pitch+(e.clientY-prev.y)*.006,-1.35,1.35);
    }
  };
  canvas.onpointerup=e=>{
    if(!pointers.has(e.pointerId))return;
    if(!moved && pointers.size===1){const r=canvas.getBoundingClientRect();scene.pulse(e.clientX-r.left,e.clientY-r.top);chime(659);}
    pointers.delete(e.pointerId);
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{pointers.delete(e.pointerId);moved=true;};
  canvas.addEventListener("wheel",e=>{e.preventDefault();scene.zoom=clamp(scene.zoom*Math.exp(-e.deltaY*(e.deltaMode===1?.028:.0014)),.55,2.15);},{passive:false});
  document.addEventListener("keydown",e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key==="Escape"){guide(false);return;}
    if(e.key.toLowerCase()==="r")$("reset").click();
    if(e.code==="KeyF" && !e.repeat){
      if(scene.flying){scene.recall();label("蝶群返航");}
      else fly();
    }
    if(e.key.startsWith("Arrow")){e.preventDefault();if(e.key==="ArrowLeft")scene.yaw-=.15;if(e.key==="ArrowRight")scene.yaw+=.15;
      if(e.key==="ArrowUp")scene.pitch=clamp(scene.pitch-.12,-1.35,1.35);if(e.key==="ArrowDown")scene.pitch=clamp(scene.pitch+.12,-1.35,1.35);}
  });
  let audio,master,soundOn=false;
  function chime(freq) {
    if(!soundOn)return;
    const osc=audio.createOscillator(),env=audio.createGain(),now=audio.currentTime;
    osc.frequency.value=freq;env.gain.setValueAtTime(.0001,now);env.gain.exponentialRampToValueAtTime(.12,now+.08);
    env.gain.exponentialRampToValueAtTime(.0001,now+1.8);osc.connect(env).connect(master);osc.start();osc.stop(now+1.85);
    osc.onended=()=>{osc.disconnect();env.disconnect();};
  }
  $("sound").onclick=async()=>{
    const btn=$("sound");btn.disabled=true;
    try{
      if(!audio){
        audio=new AudioContext();master=audio.createGain();master.gain.value=.32;master.connect(audio.destination);
        [73.42,110,146.94,220.18].forEach((f,i)=>{
          const osc=audio.createOscillator(),gain=audio.createGain(),lfo=audio.createOscillator(),depth=audio.createGain();
          osc.frequency.value=f;gain.gain.value=.055/(1+i*.45);lfo.frequency.value=.075+i*.019;depth.gain.value=.018/(i+1);
          lfo.connect(depth).connect(gain.gain);osc.connect(gain).connect(master);osc.start();lfo.start();
        });
      }
      if(soundOn)await audio.suspend();else await audio.resume();
      soundOn=!soundOn;btn.setAttribute("aria-pressed",String(soundOn));btn.title=soundOn?"关闭环境音":"开启环境音";
      btn.setAttribute("aria-label",btn.title);btn.firstElementChild.dataset.icon=soundOn?"playing":"sound";icons();chime(293.66);
    } catch{message("当前浏览器无法播放环境音。");}finally{btn.disabled=false;}
  };
  let tracker=null,trackerModule=null,lastGesture="",lastPalm=null,camSession=0;
  const preview=$("hand-preview"),video=$("camera-feed"),joints=$("hand-joints");
  const readout=$("status").parentElement,footer=readout.parentElement;
  function fitPreview(){
    if(!video.videoWidth || !video.videoHeight)return;
    preview.style.setProperty("--feed-aspect",video.videoWidth/video.videoHeight);
    joints.height=Math.round(joints.width*video.videoHeight/video.videoWidth);
  }
  video.addEventListener("resize",fitPreview);
  const skeleton=joints.getContext("2d");
  const bones=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];
  function drawHand(points,now){
    const {width,height}=joints;
    skeleton.clearRect(0,0,width,height);
    if(!points || points.length<21)return;
    const glow=skeleton.createLinearGradient(0,height,0,0);
    const crest=.5+.38*Math.sin(now*.0024);
    glow.addColorStop(0,"#9963ed");
    glow.addColorStop(crest-.1,"#c08aff");
    glow.addColorStop(crest,"#fff1ff");
    glow.addColorStop(crest+.1,"#ba89ff");
    glow.addColorStop(1,"#e4cfff");
    skeleton.save();
    skeleton.lineCap="round";
    skeleton.lineJoin="round";
    skeleton.strokeStyle=glow;
    skeleton.shadowColor="#ad53ff";
    skeleton.shadowBlur=9;
    skeleton.lineWidth=2.8;
    skeleton.beginPath();
    for(const chain of bones){
      for(const [i,index] of chain.entries()){
        const {x,y}=points[index];
        if(i===0)skeleton.moveTo(x*width,y*height);
        else skeleton.lineTo(x*width,y*height);
      }
    }
    skeleton.stroke();
    skeleton.fillStyle="#fff6ff";
    skeleton.beginPath();
    points.forEach(({x,y},i)=>{
      const radius=i>0 && i%4===0 ? 4.8 : 3.3;
      skeleton.moveTo(x*width+radius,y*height);
      skeleton.arc(x*width,y*height,radius,0,Math.PI*2);
    });
    skeleton.fill();
    skeleton.restore();
  }
  let pointingSince=null,pointingFrame=null;
  // Compare fingertip reach with its knuckle, independent of hand size and screen orientation.
  function singleFinger(hand){
    const joints=hand.landmarks;
    if(!joints || joints.length<21 || hand.gesture==="pinch")return false;
    const aspect=video.videoWidth/video.videoHeight || 4/3;
    function distance(i,j){
      const a=joints[i],b=joints[j];
      return Math.hypot((a.x-b.x)*aspect,a.y-b.y,(a.z-b.z)*aspect);
    }
    let extended=null;
    for(const tip of [8,12,16,20]){
      const reach=distance(tip,0)/Math.max(.001,distance(tip-2,0));
      const length=distance(tip,tip-3);
      const straight=length>.84*(distance(tip,tip-2)+distance(tip-2,tip-3));
      if(straight && reach>1.13){
        if(extended)return null;
        extended=joints[tip];
      }
    }
    return extended;
  }
  function gestureFor(hand,tip,now){
    if(!tip){
      pointingSince=null;
      pointingFrame=null;
      return hand.gesture;
    }
    if(pointingSince===null){
      pointingSince=now;
      pointingFrame=hand;
    }
    // Wait for a second camera result, since several display frames can share one detection.
    return hand!==pointingFrame && now-pointingSince>=180 ? "point" : "none";
  }
  function handModule(){
    if(!trackerModule)trackerModule=new Promise((resolve,reject)=>{
      const script=document.createElement("script");script.src="vendor/hand-tracking.js";
      script.onload=()=>loadHandTracker().then(resolve,reject);script.onerror=()=>reject(Error("model"));document.head.append(script);
    }).catch(err=>{trackerModule=null;throw err;});
    return trackerModule;
  }
  function label(text){if($("status").textContent!==text)$("status").textContent=text;}
  function cameraLabel(text,on){$("camera").lastElementChild.textContent=text;$("camera").setAttribute("aria-pressed",String(on));}
  function stopCamera(){
    camSession++;tracker?.stop();tracker=null;lastGesture="";lastPalm=null;scene.spread=0;
    preview.hidden=true;
    footer.prepend(readout);
    drawHand(null);
    pointingSince=null;pointingFrame=null;
    $("camera").disabled=false;cameraLabel("开启手势",false);label("粒子共振中");
  }
  $("camera").onclick=async()=>{
    if(tracker){stopCamera();return;}
    const session=++camSession,btn=$("camera");
    btn.disabled=true;cameraLabel("正在开启",false);
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw {reason:"insecure"};
      const {HandTracker}=await handModule();
      if(session!==camSession)return;
      const active=await HandTracker.start(video);
      if(session!==camSession){active.stop();return;}
      fitPreview();
      preview.append(readout);
      preview.hidden=false;
      video.srcObject.getVideoTracks()[0]?.addEventListener("ended",()=>{
        if(session===camSession)stopCamera();
      },{once:true});
      tracker=active;cameraLabel("关闭手势",true);label("等待手掌");
      message("张掌散开，伸出食指起飞，移动指尖转向，握拳召回。",5000);
    }catch(e){
      if(session!==camSession)return;
      stopCamera();
      const reasons={insecure:"请使用本机浏览器或 HTTPS 页面开启摄像头。",denied:"摄像头权限未开启，可在浏览器权限设置中允许后重试。",missing:"未找到可用摄像头，请连接设备后重试。"};
      message(reasons[e.reason]||"手势模型未能启动，请用新版 Chrome 或 Edge 重试。",6000);
    }finally{if(session===camSession)btn.disabled=false;}
  };
  scene.onFrame=now=>{
    if(!tracker)return;
    const hand=tracker.update(now);
    drawHand(hand?.landmarks,now);
    if(!hand){
      lastPalm=null;lastGesture="";pointingSince=null;pointingFrame=null;
      label("等待手掌");return;
    }
    const tip=singleFinger(hand);
    const gesture=gestureFor(hand,tip,now);
    if(lastPalm && !scene.flying && pointingSince===null){
      scene.yaw+=(hand.palm[0]-lastPalm[0])*3.6;
      scene.pitch=clamp(scene.pitch+(hand.palm[1]-lastPalm[1])*2,-1.35,1.35);
    }
    lastPalm=hand.palm;
    if(gesture!==lastGesture){
      if(gesture==="point")fly();
      if(gesture==="fist")scene.recall();
      if(gesture==="open")scene.spread=1;
      lastGesture=gesture;
    }
    if(gesture==="point")scene.steer(1-tip.x,tip.y);
    label(({open:"张掌 · 扩散",fist:"握拳 · 聚合",point:"指尖 · 引导"})[gesture]||"手掌已识别");
  };
  window.addEventListener("pagehide",stopCamera);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&(tracker||$("camera").disabled))stopCamera();});
  let hideTimer;
  function showControls(){
    stage.classList.remove("idle");
    clearTimeout(hideTimer);
    hideTimer=setTimeout(()=>{
      if($("guide").hidden && !$("camera").disabled && !stage.querySelector("button:focus-visible")){
        stage.classList.add("idle");
      }
    },3900);
  }
  for(const event of ["pointermove","pointerdown","keydown","focusin","click"]){
    document.addEventListener(event,showControls,{passive:true});
  }
  showControls();
  icons();mark();
})();

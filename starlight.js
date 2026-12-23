window.createStarlight = function(gl,points) {
  const transform=`
    uniform vec4 pose;
    uniform vec2 angles,viewport,center,waveOrigin;
    uniform float bank,scale,clock,spread,wave,radiance,dpr;
    mat2 rot(float a){
      return mat2(cos(a),sin(a),-sin(a),cos(a));
    }
    vec3 orient(vec3 p){
      p.xz=rot(-angles.x)*p.xz;
      p.yz=rot(angles.y)*p.yz;
      p.xy=rot(bank)*p.xy;
      return p;
    }
    float lens(vec3 p){return 8./max(3.5,8.-p.z);}
    float ripple;
    vec4 project(vec3 q){
      vec2 pos=q.xy*scale*lens(q);
      vec2 delta=pos-waveOrigin;
      float offset=(length(delta)/scale-wave*2.6)*5.;
      ripple=exp(-offset*offset-wave*1.5);
      pos+=delta/max(length(delta),1.)*ripple*scale*.13;
      return vec4((center+pos)*2./viewport,-q.z*.055,1.);
    }
  `;
  const dustVertex=`
    precision highp float;
    attribute vec3 wing,wingColor;
    attribute vec2 seed;
    attribute vec4 current;
    uniform float tide,cloudId,inflow;
    uniform float beat,lift;
    varying vec3 color;
    varying float star;
    ${transform}
    void main(){
      float flash=pow(.5+.5*sin(clock*(1.1+seed.x)+seed.y*506.),4.);
      float glint=step(.9980,seed.y);
      star=glint*flash;
      gl_Position=vec4(0.,0.,0.,1.);
      gl_PointSize=1.;
      color=vec3(0.);
      if(spread<.98){
        vec3 b=wing;
        float flap=.32+.14*lift+(.52+.29*lift)*sin(beat+.13*b.y);
        b.z+=abs(b.x)*sin(flap);
        b.x*=cos(flap);
        vec3 q=orient(b)*pose.w+pose.xyz;
        gl_Position=project(q);
        float depth=clamp(.79+(q.z-pose.z)/pose.w*.30,.4,1.3);
        color=wingColor*depth*radiance*.83*(.50+.73*flash)*(1.-.28*spread);
        color+=(ripple*vec3(.28,.34,.49)+star*.65)*min(1.,radiance);
        float size=1.2+1.53*seed.x;
        size+=step(.978,seed.y)*1.68+glint*(5.+star*21.);
        gl_PointSize=clamp(size*lens(q)*max(.51,sqrt(pose.w))*clamp(scale/130.,.76,1.35)*dpr,1.,56.);
      }
      if(spread>0.){
        float depthLayer=fract(current.w+cloudId*.38197);
        float stream=fract(current.y+cloudId*.41421)*7.;
        float lane=floor(stream);
        float release=.095*mod(lane,3.)+.14*seed.y;
        float m=smoothstep(release,release+.64,spread);
        float x=2.42*(fract(current.x+cloudId*.61803+tide*(.009+.013*depthLayer))-.5);
        float phase=x*2.85+lane*1.61-tide*.31;
        float swell=.5+.5*sin(phase*.88+tide*.14);
        float y=(lane-2.5)*.39+.27*sin(phase)+.14*sin(1.7*x+lane*.74+tide*.17)
          +current.z*(.033+.27*swell*swell)+.051*(depthLayer-.5);
        if(lane>5.)y=(fract(stream)-.5)*2.4+.062*sin(phase);
        vec2 cloud=vec2(x,y);
        vec2 outward=mix(gl_Position.xy,cloud,m);
        // First spiral into the centre, then let the wing roots settle before the tips.
        float radius=smoothstep(.12,.99,spread+.09*(depthLayer-.5));
        float angle=(1.-radius)*(1.55+.14*lane+.32*depthLayer);
        vec2 origin=2.*center/viewport;
        vec2 spiral=origin+rot(angle)*(cloud-origin)*radius;
        float arrival=.035+.11*(1.-min(1.,abs(wing.x)*.38))+.08*seed.x;
        float loose=smoothstep(arrival,arrival+.32,spread);
        gl_Position.xy=mix(outward,mix(gl_Position.xy,spiral,loose),inflow);
        m=mix(m,loose,inflow);
        float edge=1.-smoothstep(1.07,1.21,abs(x));
        float crest=.5+.5*cos(phase*1.52+tide*.37+current.z);
        vec3 hue=mix(vec3(.40,.38,.98),vec3(.93,.55,.90),swell);
        hue=mix(hue,vec3(.68,.91,1.),depthLayer*depthLayer);
        vec3 dust=hue*(.060+.26*depthLayer*depthLayer)*(.57+.70*crest)*(.63+.65*flash);
        float density=mix(1.,.67,m)*mix(1.,.44+.56*radius,inflow*smoothstep(0.,.21,spread));
        vec3 sparkle=mix(vec3(.62,.93,1.),vec3(1.,.71,.38),step(.5,seed.x));
        float ember=step(.968,seed.y)*(.18+.82*flash);
        color=mix(color,(dust*1.32+sparkle*(star*1.6+ember*.72))*radiance,m)*mix(1.,edge,m)*density;
        gl_PointSize=mix(gl_PointSize,(1.+1.29*depthLayer+ember*1.8+glint*(4.+star*12.))*dpr,m);
      }
    }
  `;
  const dustFragment=`
    precision mediump float;
    varying vec3 color;
    varying float star;
    void main(){
      vec2 p=abs(gl_PointCoord-.5)*2.;
      float r=length(p);
      float glow=exp(-r*r*(3.5+41.*star));
      glow+=star*exp(-min(p.x,p.y)*24.)*max(0.,1.-r);
      gl_FragColor=vec4(color*glow,0.);
    }
  `;
  const screenVertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=.5+.5*corner;
      gl_Position=vec4(corner,0.,1.);
    }
  `;
  const blurFragment=`
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D source;
    uniform vec2 texel;
    void main(){
      vec2 a=texel*vec2(.65,.65),b=vec2(a.x,-a.y);
      gl_FragColor=.25*(texture2D(source,uv-a)+texture2D(source,uv+a)+texture2D(source,uv-b)+texture2D(source,uv+b));
    }
  `;
  const composite=`
    precision highp float;
    uniform sampler2D source,soft,bloom,sky,grain;
    uniform float clock;
    uniform vec2 viewport;
    varying vec2 uv;
    float noise(vec2 p){return texture2D(grain,p/256.).r;}
    vec3 ocean(float y){
      float depth=(y-.755)/.245;
      float x=(uv.x-.5)*viewport.x/viewport.y;
      float t=clock*.33;
      float z=1./(.18+depth);
      vec2 p=vec2(x*7.8,z*4.6+1.36*noise(vec2(x*3.1,z*1.23+t*.44)));
      float swell=noise(p+vec2(1.,t));
      float crests=noise(p*vec2(2.8,3.5)+swell*2.8-vec2(t,.6*t));
      float chop=noise(p*vec2(9.7,11.5)+crests*1.41+vec2(.9*t,t));
      float fleck=noise(p*vec2(22.,34.)+chop*1.66-vec2(0.,t*2.));
      float light=.44*swell+.25*crests+.21*chop+.10*fleck;
      float path=exp(-abs(x+.11*(crests-.5))*(9.-depth*4.));
      vec3 water=mix(vec3(.010,.021,.065),vec3(.074,.19,.36),light);
      water+=vec3(.105,.20,.36)*pow(1.-depth,3.);
      water+=vec3(.25,.32,.66)*smoothstep(.49,.79,light)*(.32+.8*path);
      water+=vec3(.66,.74,.93)*smoothstep(.55,.80,.39*crests+.34*chop+.27*fleck)*path;
      vec2 reflected=vec2(uv.x+(swell-.5)*.09,.245+depth*.65+(crests-.5)*.33+(chop-.5)*.15);
      water+=texture2D(soft,reflected).rgb*(.13+chop*.47);
      water+=texture2D(bloom,reflected).rgb*.32;
      return water*(1.-.61*depth);
    }
    void main(){
      float y=1.-uv.y;
      vec3 bg=texture2D(sky,vec2(uv.x,y)).rgb;
      if(y>.755)bg=mix(bg,ocean(y),smoothstep(.755,.759,y));
      vec4 model=texture2D(source,uv);
      vec3 haze=texture2D(soft,uv).rgb*.19+texture2D(bloom,uv).rgb*.36;
      vec3 color=bg*(1.-.79*model.a)+model.rgb+haze;
      color+=vec3(.12,.12,.25)*haze.b;
      color*=1.-.31*dot(uv-.5,uv-.5);
      gl_FragColor=vec4(color,1.);
    }
  `;
  function program(vertex,fragment){
    const id=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(id,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id));
    const uniforms={},attributes={};
    for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){
      const name=gl.getActiveUniform(id,i).name;
      uniforms[name]=gl.getUniformLocation(id,name);
    }
    for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_ATTRIBUTES);i++){
      const name=gl.getActiveAttrib(id,i).name;
      attributes[name]=gl.getAttribLocation(id,name);
    }
    return {id,uniforms,attributes};
  }
  const dust=program(dustVertex,dustFragment);
  // Four independent depth planes, each subdivided into four moving ribbons.
  const veils=program(`
    precision highp float;
    attribute vec3 ribbon;
    uniform float tide,spread,inflow,plane;
    varying vec2 uv;
    varying vec3 tint;
    void main(){
      float lane=ribbon.z;
      float seed=lane*2.47+plane*1.73;
      float t=tide*(.23+.054*plane);
      float x=ribbon.x*2.6-1.3;
      float phase=x*(2.1+.44*plane)+seed-t;
      float fold=.5+.5*sin(phase*.81+t*.46);
      float y=(lane-1.5)*.48+.35*sin(phase)+.18*sin(x*1.7+t+seed);
      float width=.035+.35*fold*fold;
      y+=(ribbon.y-.5)*width*2.;
      float open=smoothstep(.04+.05*plane,.84+.05*plane,spread);
      float radius=mix(.16+.84*open,smoothstep(.1,.99,spread),inflow);
      float turn=(1.-radius)*(.45+inflow*(1.1+.18*plane));
      vec2 pos=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*vec2(x,y)*radius;
      gl_Position=vec4(pos+vec2(0.,.076*(1.-radius)),0.,1.);
      uv=vec2(ribbon.x-t*(.035+.008*plane)+.012*sin(phase+ribbon.y),ribbon.y);
      vec3 hue=mix(vec3(.18,.65,1.),vec3(.82,.33,1.),.5+.5*sin(seed+t*.39));
      if(plane>2.5)hue=mix(vec3(1.,.51,.24),vec3(1.,.67,.84),fold);
      float pulse=.68+.32*sin(phase*1.6+t*.6);
      tint=hue*pulse*open*(.21+.79*radius)*(.26+.48*(1.-fold))*(1.-smoothstep(1.02,1.3,abs(x)));
    }`,`
    precision mediump float;
    uniform sampler2D grains;
    uniform float offset;
    varying vec2 uv;
    varying vec3 tint;
    void main(){
      float intensity=texture2D(grains,vec2(uv.x,offset+uv.y*.25)).r;
      float edge=4.*uv.y*(1.-uv.y);
      gl_FragColor=vec4(tint*intensity*edge*edge,0.);
    }`);
  const silk=program(`
    precision highp float;
    attribute vec4 surface;
    uniform float beat,lift;
    varying vec2 wingUV;
    ${transform}
    void main(){
      vec3 b=surface.xyz;
      float flap=.32+.14*lift+(.52+.29*lift)*sin(beat+.13*b.y);
      b.z+=abs(b.x)*sin(flap);
      b.x*=cos(flap);
      wingUV=vec2(surface.w,b.y);
      gl_Position=project(orient(b)*pose.w+pose.xyz);
    }`,`
    precision mediump float;
    varying vec2 wingUV;
    uniform float spread;
    void main(){
      float band=.5+.5*cos(wingUV.x*16.+wingUV.y*1.9);
      vec3 tint=mix(vec3(.16,.10,.38),vec3(.49,.25,.59),band);
      float alpha=(.49+.12*band)*(1.-smoothstep(0.,.18,spread));
      gl_FragColor=vec4(tint*alpha,alpha);
    }`);
  const blur=program(screenVertex,blurFragment),finish=program(screenVertex,composite);
  function buffer(data,target=gl.ARRAY_BUFFER){
    const id=gl.createBuffer();
    gl.bindBuffer(target,id);
    gl.bufferData(target,data,gl.STATIC_DRAW);
    return id;
  }
  const wings=buffer(points.wings),seeds=buffer(points.seeds),currents=buffer(points.currents);
  const membrane=buffer(points.membrane);
  const screen=buffer(new Float32Array([-1,-1,3,-1,-1,3]));
  const strips=[];
  for(let lane=0;lane<4;lane++){
    for(let i=0;i<=128;i++)strips.push(i/128,0,lane,i/128,1,lane);
  }
  const ribbons=buffer(new Float32Array(strips));
  function bind(id,location,stride,offset=0,size=3){
    gl.bindBuffer(gl.ARRAY_BUFFER,id);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location,size,gl.FLOAT,false,4*stride,4*offset);
  }
  function texture(wrap=gl.CLAMP_TO_EDGE){
    const id=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,id);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
    return id;
  }
  const sky=texture(),grain=texture(gl.REPEAT);
  const grainPlanes=[];
  const pixels=new Uint8Array(2048*1024);
  for(let plane=0;plane<4;plane++){
    points.fillDustPlane(pixels,plane);
    grainPlanes.push(texture(gl.REPEAT));
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,2048,1024,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }
  const targets=[1,3,12].map(factor=>({factor,id:texture(),frame:gl.createFramebuffer()}));
  function resize(w,h,night){
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,sky);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,night.sky);
    gl.bindTexture(gl.TEXTURE_2D,grain);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,night.tile);
    for(const target of targets){
      target.width=Math.ceil(w/target.factor);
      target.height=Math.ceil(h/target.factor);
      gl.bindTexture(gl.TEXTURE_2D,target.id);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,target.width,target.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target.id,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("无法创建星光渲染缓冲区");
    }
  }
  function sampler(location,id,slot){
    gl.activeTexture(gl.TEXTURE0+slot);
    gl.bindTexture(gl.TEXTURE_2D,id);
    gl.uniform1i(location,slot);
  }
  function render({width,height,ratio,centerX,centerY,scale,pitch,origin,pulseTime,time,tide,bodies,inflow}){
    const [full,soft,wide]=targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER,full.frame);
    gl.viewport(0,0,full.width,full.height);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    function prepare(pass){
      gl.useProgram(pass.id);
      const u=pass.uniforms;
      gl.uniform2f(u.viewport,width,height);
      gl.uniform2f(u.center,centerX-width/2,height/2-centerY);
      gl.uniform2f(u.waveOrigin,origin[0]-centerX,centerY-origin[1]);
      gl.uniform1f(u.scale,scale);
      gl.uniform1f(u.wave,pulseTime);
    }
    function pose(u,actor){
      gl.uniform4f(u.pose,actor.x,actor.y,actor.z,actor.size);
      gl.uniform2f(u.angles,actor.turn,pitch);
      gl.uniform1f(u.clock,actor.phase);
      gl.uniform1f(u.bank,actor.bank);
      gl.uniform1f(u.radiance,actor.glow);
      gl.uniform1f(u.spread,actor.scatter);
    }
    const leader=bodies.find(actor=>actor.leader);
    if(leader.scatter<.18){
      prepare(silk);
      pose(silk.uniforms,leader);
      gl.uniform1f(silk.uniforms.beat,leader.beat);
      gl.uniform1f(silk.uniforms.lift,leader.lift);
      bind(membrane,silk.attributes.surface,4,0,4);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES,0,points.membrane.length/4);
    }
    prepare(dust);
    gl.uniform1f(dust.uniforms.dpr,ratio);
    gl.uniform1f(dust.uniforms.tide,tide);
    gl.uniform1f(dust.uniforms.inflow,inflow);
    bind(wings,dust.attributes.wing,6);
    bind(wings,dust.attributes.wingColor,6,3);
    bind(seeds,dust.attributes.seed,2,0,2);
    bind(currents,dust.attributes.current,4,0,4);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    for(const actor of bodies){
      pose(dust.uniforms,actor);
      gl.uniform1f(dust.uniforms.beat,actor.beat);
      gl.uniform1f(dust.uniforms.lift,actor.lift);
      gl.uniform1f(dust.uniforms.cloudId,actor.cloudId||0);
      gl.drawArrays(gl.POINTS,0,actor.detail);
    }
    if(leader.scatter>.04){
      gl.useProgram(veils.id);
      const u=veils.uniforms;
      bind(ribbons,veils.attributes.ribbon,3);
      gl.uniform1f(u.tide,tide);
      gl.uniform1f(u.spread,leader.scatter);
      gl.uniform1f(u.inflow,inflow);
      for(let plane=0;plane<grainPlanes.length;plane++){
        sampler(u.grains,grainPlanes[plane],0);
        gl.uniform1f(u.plane,plane);
        for(let lane=0;lane<4;lane++){
          gl.uniform1f(u.offset,lane*.25);
          gl.drawArrays(gl.TRIANGLE_STRIP,lane*258,258);
        }
      }
    }
    gl.disable(gl.BLEND);
    gl.useProgram(blur.id);
    bind(screen,blur.attributes.corner,2,0,2);
    for(const [from,to] of [[full,soft],[soft,wide]]){
      gl.bindFramebuffer(gl.FRAMEBUFFER,to.frame);
      gl.viewport(0,0,to.width,to.height);
      sampler(blur.uniforms.source,from.id,0);
      gl.uniform2f(blur.uniforms.texel,1/to.width,1/to.height);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,full.width,full.height);
    gl.useProgram(finish.id);
    bind(screen,finish.attributes.corner,2,0,2);
    const u=finish.uniforms;
    gl.uniform1f(u.clock,time);
    gl.uniform2f(u.viewport,width,height);
    sampler(u.source,full.id,0);
    sampler(u.soft,soft.id,1);
    sampler(u.bloom,wide.id,2);
    sampler(u.sky,sky,3);
    sampler(u.grain,grain,4);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {resize,render};
};

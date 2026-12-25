/* 首页背景轮播：4 张杭州风景，每张停留 3 秒，画面里的主体会动。
 *   1 西湖小船（湖水波澜、船夫摇橹）  2 集贤亭荷花（荷叶荷花随风摇）
 *   3 雷峰塔画舫（画舫驶过、水波）    4 梅家坞茶山（云雾流动、白鹭飞过）
 * 底下是 4 张静态图（index.html 里的 .hero-img / .hero-slide），上面叠一块 WebGL 画布画动的部分。
 * 拿不到 WebGL：只轮播静态图。系统开了「减弱动态效果」：不自动轮播，点圆点或左右滑动切换静态图。
 * 坐标一律按 1024×1024 的画面算。贴图内嵌在 hero-live-img.js（第 1 张）和 hero-slides-img.js（第 2–4 张）。
 * 首页不在前台、弹窗盖住、背景图滑出屏幕、切到后台时停止。想调手感改下面的 FEEL。 */
(() => {
  const FEEL = {
    stay: 3,       // 每张停留秒数
    fade: 0.7,     // 切换过渡秒数
    wave: 0.85,    // 小船：波澜幅度
    glint: 0.85,   // 小船：波光闪烁
    stroke: 2.8,   // 小船：摇一下橹的秒数
    swing: 0.13,   // 小船：橹的摆幅（弧度）
    glide: 110,    // 小船：向前划的距离，越来越慢，不倒退
    glideT: 16,
    wind: 1,       // 荷花：风的大小
    sail: 11,      // 画舫：每秒前进多少
    mist: 1,       // 茶山：云雾浓度
    fps: 30
  };
  const $ = id => document.getElementById(id);
  const cv = $('heroLive'), home = $('s-home'), dots = $('heroDots'), promo = $('promo');
  const IMG = { ...window.SHITU_HERO_IMG, ...window.SHITU_HERO_SLIDES };
  if (!cv || !home || !IMG.water) return;
  const calm = matchMedia('(prefers-reduced-motion:reduce)');

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const LIB = `precision highp float;
uniform float t,ramp;
vec2 at(){return vec2(gl_FragCoord.x,${cv.height}.-gl_FragCoord.y)*${(1024 / cv.height).toFixed(6)};}
const vec4 ALL=vec4(0.,0.,1024.,1024.);
float h(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec4 tx(sampler2D s,vec4 r,vec2 p){return texture2D(s,(p-r.xy)/r.zw);}
float box(vec4 r,vec2 p){vec2 q=step(r.xy+.5,p)*step(p,r.xy+r.zw-.5);return q.x*q.y;}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
float fbm(vec2 p){return n(p)*.5+n(p*2.03+7.1)*.28+n(p*4.1+3.7)*.22;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
`;

  /* 1 西湖小船 */
  const FS_BOAT = `uniform sampler2D uWater,uBoat,uMask,uOar;
uniform float wave,glint,ph,cyc,swing,glide;
const float HZ=697.;
const vec4 WR=vec4(0.,660.,1024.,364.), BR=vec4(448.,660.,448.,272.), OR=vec4(748.,700.,132.,90.);
const vec2 PIV=vec2(816.,745.), KEEL=vec2(650.,768.);
void main(){
  vec2 p=at();
  if(p.y<662.){gl_FragColor=vec4(0.);return;}
  float d=max(p.y-HZ,0.);
  // 船的姿态：前行、随水起伏、轻微前后倾
  float th=swing*ramp*sin(ph), sl=4.5*ramp*cos(ph);
  vec2 mv=vec2(-glide+1.6*ramp*sin(ph+.6), 1.7*ramp*sin(t*1.15));
  float tilt=.007*ramp*sin(t*.9+1.);
  vec2 b=rot(p-mv-KEEL,-tilt)+KEEL;
  // 湖面：远处细、近处宽
  float k=1./(d+34.), v=7.*log(d+26.);
  vec2 q=vec2((p.x-300.)*k*5.,v);
  float n1=n(q*vec2(1.,1.6)+vec2(-t*.22,-t*.55));
  float n2=n(q*vec2(2.1,3.1)+vec2(t*.30,-t*.80)+17.);
  float n3=n(q*vec2(1.3,2.2)+vec2(-t*.35,t*.25)+41.);
  float amp=(.5+d*.036)*smoothstep(0.,10.,d)*wave*ramp;
  vec2 w=amp*vec2((n1-.5)*2.+(n2-.5)*.8,(n3-.5)*1.1+(n2-.5)*.5);
  float lum=((n1-.5)*.13+(n2-.5)*.09)*smoothstep(2.,60.,d)*wave*ramp;
  // 橹尖划出的水圈
  vec2 tip=vec2(862.,776.)+mv;
  for(int i=0;i<2;i++){
    float age=cyc+float(i), r=age*46.+4.;
    float e=length((p-tip-vec2(age*7.,0.))*vec2(1.,3.4));
    float g=exp(-pow((e-r)/(4.+age*3.),2.))*max(0.,1.-age*.5)*ramp*step(766.,p.y)*min(age*5.,1.);
    w.y+=g*2.6; lum+=g*.13;
  }
  // 船尾一小段水痕
  float bx=b.x-822.;
  float trail=smoothstep(0.,14.,bx)*smoothstep(150.,30.,bx)*exp(-pow((b.y-774.-bx*.035)/(2.2+bx*.03),2.));
  lum+=trail*.22*ramp*(n(vec2(b.x*.11-t*1.6,b.y*.5))-.25);

  vec2 wp=p+w; wp.y=max(wp.y,min(p.y,HZ+1.)); wp=clamp(wp,vec2(1.,661.),vec2(1023.,1022.5));
  vec3 c=tx(uWater,WR,wp).rgb;
  // 倒影跟着船走，也跟着水晃
  vec2 rp=p-vec2(mv.x,0.)+w*1.25;
  rp.y=max(rp.y,774.);
  float rm=tx(uMask,BR,p-vec2(mv.x,mv.y)).g*box(BR,p-mv)*box(BR,rp);
  c=mix(c,tx(uBoat,BR,rp).rgb,rm);
  // 明暗起伏和波光
  c*=1.+lum;
  float br=smoothstep(.80,.97,min(c.r,c.g))*smoothstep(3.,20.,d);
  float tw=n(vec2(p.x*.09,p.y*.30)+vec2(t*.4,-t*.9));
  c=mix(c,vec3(.70,.86,.95),br*.42*glint*ramp*smoothstep(.4,.85,tw));
  float sun=smoothstep(470.,60.,p.x)*smoothstep(4.,30.,d);
  float sp=n(vec2(p.x*.16,p.y*.42)+vec2(-t*.5,t*.35))*n(vec2(p.x*.09,p.y*.3)+vec2(t*.8,-t*.55));
  c+=sun*glint*ramp*smoothstep(.42,.75,sp)*smoothstep(.45,.75,c.g)*.5;

  // 船夫：身体跟着橹前后倾，手跟着橹柄
  vec2 ax=vec2(.873,.487);
  float hgt=clamp((757.-b.y)/58.,0.,1.);
  vec2 lean=vec2(4.2*ramp*cos(ph-.25)*pow(hgt,1.3),.8*ramp*sin(ph)*hgt);
  vec2 od=rot(b-PIV,th)-(b-PIV)+ax*sl;
  float hw=max(exp(-dot(b-vec2(772.,723.),b-vec2(772.,723.))/70.),.8*exp(-dot(b-vec2(795.,735.),b-vec2(795.,735.))/50.));
  float mw=tx(uMask,BR,b).b*box(BR,b);
  vec2 sb=b-mw*mix(lean,od,hw);
  float am=tx(uMask,BR,b).r*box(BR,b);
  c=mix(c,tx(uBoat,BR,sb).rgb,am);
  // 橹：绕船尾支点摆，水面以下变淡
  vec2 ob=rot(b-ax*sl-PIV,-th)+PIV;
  vec4 o=tx(uOar,OR,ob)*box(OR,ob);
  o*=1.-.8*smoothstep(772.,777.,b.y);
  c=c*(1.-o.a)+o.rgb;
  float al=smoothstep(663.,672.,p.y);
  gl_FragColor=vec4(clamp(c,0.,1.)*al,al);
}`;

  /* 2 集贤亭荷花：一阵阵风从左往右吹过，近处摆得大 */
  const FS_LOTUS = `uniform sampler2D uImg;
uniform float wind;
void main(){
  vec2 p=at();
  float near=clamp((p.y-723.)/301.,0.,1.), on=smoothstep(729.,768.,p.y);
  float w1=sin(p.x*.010+p.y*.016-t*2.5+2.6*n(p*.007));
  float w2=sin(p.x*.034-p.y*.022-t*3.7+5.*n(p*.021+9.));
  float gust=.6+.4*sin(t*1.1-p.x*.005);
  vec2 off=vec2(w1*gust+.4*w2,.30*w2*gust-.25*w1)*mix(1.6,11.,near)*on;
  // 三朵荷花各自多摆一点
  vec2 a=p-vec2(388.,861.),b=p-vec2(568.,781.),c=p-vec2(1010.,871.);
  off.x+=7.*sin(t*2.2)*exp(-dot(a*vec2(1.,.7),a*vec2(1.,.7))/1300.)
        +4.*sin(t*2.6+1.)*exp(-dot(b,b)/500.)+5.*sin(t*2.3+2.)*exp(-dot(c,c)/800.);
  vec3 col=tx(uImg,ALL,clamp(p-off*wind,vec2(1.),vec2(1023.))).rgb;
  col*=1.+on*wind*(.075*w1*gust+.03*w2);
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;

  /* 3 雷峰塔画舫：画舫向右驶过，带倒影和水花 */
  const FS_SHIP = `uniform sampler2D uImg,uShore,uHull;
uniform float sail;
const vec4 HR=vec4(418.13,742.4,332.8,145.07);
void main(){
  vec2 p=at();
  float d=max(p.y-843.,0.), wet=smoothstep(0.,5.,d);
  float n1=n(vec2(p.x*.030-t*.55,p.y*.11-t*.9)), n2=n(vec2(p.x*.075+t*.7,p.y*.24-t*1.3)+13.);
  vec2 w=vec2((n1-.5)*2.+(n2-.5),(n2-.5)*1.1+(n1-.5)*.6)*(1.2+d*.045)*wet;
  vec2 q=p+w; q.y=mix(q.y,max(q.y,844.),step(843.,p.y));
  q=clamp(q,vec2(1.),vec2(1023.));
  vec3 c=tx(uImg,ALL,q).rgb;
  float e=min(min(q.x-HR.x,HR.x+HR.z-q.x),min(q.y-HR.y,HR.y+HR.w-q.y));
  c=mix(c,tx(uShore,HR,q).rgb,smoothstep(1.,5.,e));
  c*=1.+wet*((n1-.5)*.16+(n2-.5)*.14);
  vec2 mv=vec2(-26.+sail*t,1.1*sin(t*1.8)), K=vec2(590.,870.);
  vec2 b=rot(p-mv-K,-.0035*sin(t*1.4))+K;
  // 倒影
  vec2 r=vec2(b.x+w.x*2.5,2.*873.-b.y+w.y*3.);
  vec4 rf=tx(uHull,HR,r)*box(HR,r);
  float under=smoothstep(869.,875.,b.y);
  c=mix(c,c*.35+rf.rgb/max(rf.a,.01)*.35,rf.a*under*.62*exp(-(b.y-873.)/38.));
  // 船头和船尾的水花
  float hull=smoothstep(432.,446.,b.x)*smoothstep(742.,722.,b.x);
  float foam=exp(-pow((b.y-872.5-1.2*sin(b.x*.12-t*5.))/1.9,2.))*hull*(.35+.65*smoothstep(600.,725.,b.x));
  float tail=smoothstep(300.,440.,b.x)*smoothstep(452.,436.,b.x)*exp(-pow((b.y-872.-(446.-b.x)*.05)/(2.+(446.-b.x)*.03),2.));
  vec4 o=tx(uHull,HR,b)*box(HR,b);
  c=c*(1.-o.a)+o.rgb;
  c+=(foam*.75+tail*.6)*smoothstep(.35,.75,n(vec2(b.x*.16+t*3.2,b.y*.4)));
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

  /* 4 梅家坞茶山：云雾从左往右漫过山腰，几只白鹭飞过，风扫过茶垄 */
  const FS_TEA = `uniform sampler2D uImg;
uniform float mist;
float bird(vec2 q,float f){   // q 以翅展为单位，f 翅膀上下
  float b=seg(q,vec2(-.30,.02),vec2(.28,0.))-.10;
  b=min(b,seg(q,vec2(.28,0.),vec2(.56,-.04))-.035);
  b=min(b,seg(q,vec2(-.30,.02),vec2(-.72,.06))-.022);
  vec2 m=vec2(-.10,-.42*f), e=vec2(-.42,-.82*f);
  b=min(b,seg(q,vec2(.08,0.),m)-.12); b=min(b,seg(q,m,e)-.075);
  vec2 m2=vec2(.20,-.36*f), e2=vec2(.10,-.80*f);
  b=min(b,seg(q,vec2(.12,0.),m2)-.10); b=min(b,seg(q,m2,e2)-.06);
  return b;
}
void main(){
  vec2 p=at();
  float tea=smoothstep(806.,830.,p.y);
  float g=sin(p.x*.012+p.y*.01-t*2.1+3.*n(p*.01));
  vec2 off=vec2(g+(n(p*.06+t*.8)-.5)*2.,(n(p*.05-t*.7)-.5)*1.6)*1.5*tea;
  vec3 c=tx(uImg,ALL,clamp(p-off,vec2(1.),vec2(1023.))).rgb;
  c*=1.+tea*.09*g;
  // 云雾：两层，快慢不同
  vec2 u=vec2(p.x*.0034-t*.115,p.y*.0082+t*.012);
  float f=fbm(u+.7*vec2(n(u*1.3+t*.05),n(u*1.1+5.)));
  float f2=fbm(vec2(p.x*.0060-t*.27,p.y*.0150)+21.);
  float hi=smoothstep(120.,260.,p.y)*smoothstep(610.,380.,p.y), lo=smoothstep(560.,690.,p.y)*smoothstep(800.,745.,p.y);
  float m=smoothstep(.40,.72,f)*hi*.80+smoothstep(.44,.74,f2)*(hi*.35+lo*.42);
  c=mix(c,vec3(.955,.972,.975),clamp(m*mist,0.,.88));
  // 白鹭
  for(int i=0;i<5;i++){
    float k=float(i), side=mod(k,2.)*2.-1., row=ceil(k*.5);
    vec2 o=vec2(190.+t*66.-row*46.-k*5.,612.-t*13.+side*row*21.+3.*sin(t*1.7+k));
    float s=21.-row*2.;
    vec2 q=rot((p-o)/s,.12);
    if(abs(q.x)<1.3&&abs(q.y)<1.3){
      float a=smoothstep(.06,-.05,bird(q,sin(t*8.5+k*1.4)*.75+.12));
      c=mix(c,vec3(.99,.995,1.)-vec3(.13,.10,.07)*smoothstep(-.1,.35,q.y),a);
    }
  }
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

  const ramp = (T, s) => { const r = Math.min(1, T / s); return r * r * (3 - 2 * r); };
  const SCENES = [
    { name: '西湖小船', fs: FS_BOAT, tex: { uWater: 'water', uBoat: 'boat', uMask: 'mask', uOar: 'oar' },
      set: (f, T) => { const ph = T / FEEL.stroke * Math.PI * 2;
        f('ramp', ramp(T, 1)); f('wave', FEEL.wave); f('glint', FEEL.glint); f('swing', FEEL.swing);
        f('ph', ph % (Math.PI * 2)); f('cyc', (T / FEEL.stroke) % 1); f('glide', FEEL.glide * (1 - Math.exp(-T / FEEL.glideT))); } },
    { name: '集贤亭荷花', fs: FS_LOTUS, still: 'lotus', tex: { uImg: 'lotus' }, set: f => f('wind', FEEL.wind) },
    { name: '雷峰塔画舫', fs: FS_SHIP, still: 'ship', tex: { uImg: 'ship', uShore: 'shore', uHull: 'hull' }, set: f => f('sail', FEEL.sail) },
    { name: '梅家坞茶山', fs: FS_TEA, still: 'tea', tex: { uImg: 'tea' }, set: f => f('mist', FEEL.mist) }
  ].filter(s => Object.values(s.tex).every(k => IMG[k]));
  const stills = [...home.querySelectorAll('.hero-slide')];

  let gl = null, raf = 0, last = 0, cur = 0, next = -1, k = 0, held = 0, live = false;
  const pics = {}, texs = {};

  const loadPic = key => pics[key] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => { pics[key].img = i; ok(i); }; i.onerror = no; i.src = IMG[key]; });
  function program(s) {
    const pg = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, LIB + s.fs]]) {
      const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); gl.attachShader(pg, o);
    }
    gl.bindAttribLocation(pg, 0, 'a'); gl.linkProgram(pg);
    return gl.getProgramParameter(pg, gl.LINK_STATUS) ? pg : null;
  }
  function texture(key) {
    if (texs[key]) return texs[key];
    const x = texs[key] = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, key === 'oar' || key === 'hull');
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pics[key].img);
    for (const [n, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
    return x;
  }
  function start() {
    gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
  }
  /** 把一张图准备好（贴图上传、着色器编译），没准备好之前不切过去 */
  function prepare(s) {
    if (s.ok || !Object.values(s.tex).every(t => pics[t]?.img)) return !!s.ok;
    if (gl) {
      s.pg = program(s); s.loc = {};
      if (s.pg) { gl.activeTexture(gl.TEXTURE0); Object.values(s.tex).forEach(texture); }
    }
    return s.ok = true;
  }

  function paint(s, mix) {
    gl.useProgram(s.pg);
    const f = (n, v) => gl.uniform1f(n in s.loc ? s.loc[n] : (s.loc[n] = gl.getUniformLocation(s.pg, n)), v);
    Object.entries(s.tex).forEach(([n, key], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texs[key]);
      gl.uniform1i(n in s.loc ? s.loc[n] : (s.loc[n] = gl.getUniformLocation(s.pg, n)), i);
    });
    f('t', s.t); s.set(f, s.t);
    if (mix < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, mix); } else gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** 底下静态图的透明度，和画布同步过渡（stills[i] 对应第 i+1 张，后面的盖在前面的上面） */
  function layers(e) {
    stills.forEach((el, i) => {
      const n = i + 1; let o = 0;
      if (n === cur) o = next < 0 || next > cur ? 1 : 1 - e;
      if (n === next) o = next > cur ? e : 1;
      el.style.opacity = o;
    });
  }
  function mark(i) { [...dots.children].forEach((b, n) => { b.classList.toggle('on', n === i); b.setAttribute('aria-current', n === i); }); }
  function go(i) {
    i = (i + SCENES.length) % SCENES.length;
    if (i === cur && next < 0 || i === next || !prepare(SCENES[i])) return;
    if (next >= 0) { cur = next; }           // 过渡中又点了别的：先落到这张
    if (i === cur) { next = -1; k = held = 0; layers(0); mark(cur); return; }
    next = i; k = held = 0; SCENES[i].t = 0; mark(i);
    if (calm.matches) { cur = i; next = -1; layers(0); }
    else sync();
  }

  function draw(dt) {
    const A = SCENES[cur]; A.t += dt;
    if (next >= 0) { SCENES[next].t += dt; k += dt / FEEL.fade; if (k >= 1) { cur = next; next = -1; k = held = 0; } }
    else if ((held += dt) >= FEEL.stay && SCENES.length > 1) go(cur + 1);
    const e = k * k * (3 - 2 * k), a = SCENES[cur], b = SCENES[next];
    layers(e);
    if (!gl) return;
    const can = a.pg && (!b || b.pg);
    if (can) { paint(a, 1); if (b) paint(b, e); }
    if (can !== live) cv.classList.toggle('live', live = !!can);
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = now - last;
    if (dt < 1000 / FEEL.fps - 3) return;
    last = now; draw(Math.min(dt, 100) / 1000);  // 卡顿或切回来时接着上一帧，不跳
  }
  function sync() {
    const on = SCENES[0].ok && !calm.matches && !document.hidden && home.classList.contains('on') && (!promo || promo.hidden) && home.scrollTop < cv.offsetHeight - 40;
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (calm.matches) { cv.classList.remove('live'); live = false; if (next >= 0) { cur = next; next = -1; k = 0; } layers(0); }
  }

  SCENES.forEach((s, i) => {
    s.t = 0;
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `背景 ${i + 1}：${s.name}`);
    b.onclick = () => go(i); dots.append(b);
    if (s.still && stills[i - 1]) stills[i - 1].src = IMG[s.still];
  });
  dots.hidden = SCENES.length < 2; mark(0);

  // 在背景上左右滑动切换
  const hero = cv.parentElement; let x0 = null, y0 = 0;
  hero.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  hero.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go((next >= 0 ? next : cur) + (dx < 0 ? 1 : -1));
  }, { passive: true });

  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; live = false; cv.classList.remove('live'); });
  cv.addEventListener('webglcontextrestored', () => {
    for (const t in texs) delete texs[t];
    SCENES.forEach(s => { s.ok = false; s.pg = null; }); start(); SCENES.forEach(prepare); sync();
  });
  document.addEventListener('visibilitychange', sync);
  home.addEventListener('scroll', sync, { passive: true });
  calm.addEventListener?.('change', sync);
  const seen = new MutationObserver(sync);
  seen.observe(home, { attributes: true, attributeFilter: ['class'] });
  if (promo) seen.observe(promo, { attributes: true, attributeFilter: ['hidden'] });

  start();
  // 先准备第 1 张马上动起来，其余的依次在后台准备；哪张失败就停在能用的图上
  SCENES.reduce((p, s) => p.then(() => Promise.all(Object.values(s.tex).map(loadPic))).then(() => { prepare(s); sync(); }), Promise.resolve()).catch(() => {});
})();

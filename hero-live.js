/* 首页背景动效：湖水微微波澜，船夫摇橹，小船缓缓前行。
 * 画布叠在静态背景图上，只画湖面以下和船；拿不到 WebGL、系统开了「减弱动态效果」时，看到的就是原来的静态图。
 * 坐标都用原图 hero-xihu.jpg 的 1024×1024 像素。素材在 hero-live-img.js（内嵌，直接双击 index.html 也能用）。
 * 首页不在前台、背景图滑出屏幕、切到后台时停止绘制。想调手感改下面的 FEEL。 */
(() => {
  const FEEL = {
    wave: 0.85,    // 波澜幅度
    glint: 0.85,   // 左侧波光闪烁
    stroke: 3.4,   // 摇一下橹的秒数
    swing: 0.13,   // 橹的摆幅（弧度）
    glide: 60,     // 小船总共向前划多远（原图像素），越来越慢，不倒退
    glideT: 16,    // 前行的快慢（秒）
    fps: 30
  };
  const cv = document.getElementById('heroLive'), home = document.getElementById('s-home'), IMG = window.SHITU_HERO_IMG;
  if (!cv || !home || !IMG) return;
  const calm = matchMedia('(prefers-reduced-motion:reduce)');

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `precision highp float;
uniform sampler2D uWater,uBoat,uMask,uOar;
uniform float t,ramp,wave,glint,ph,cyc,swing,glide;
const float HZ=697.;
const vec4 WR=vec4(0.,660.,1024.,364.), BR=vec4(448.,660.,448.,272.), OR=vec4(748.,700.,132.,90.);
const vec2 PIV=vec2(816.,745.), KEEL=vec2(650.,768.);
float h(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec4 tx(sampler2D s,vec4 r,vec2 p){return texture2D(s,(p-r.xy)/r.zw);}
float box(vec4 r,vec2 p){vec2 q=step(r.xy+.5,p)*step(p,r.xy+r.zw-.5);return q.x*q.y;}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,1024.-gl_FragCoord.y);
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

  let gl, u, raf = 0, last = 0, clock = 0, ready = false;
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const pics = {};

  function build() {
    gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const pg = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pg, s);
    }
    gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return false;
    gl.useProgram(pg);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pg, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    u = new Proxy({}, { get: (o, k) => k in o ? o[k] : (o[k] = gl.getUniformLocation(pg, k)) });
    [['uWater', 'water'], ['uBoat', 'boat'], ['uMask', 'mask'], ['uOar', 'oar']].forEach(([name, key], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, key === 'oar');
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pics[key]);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(u[name], i);
    });
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1024, 1024 - 662);
    return true;
  }

  function draw() {
    const T = clock, ph = T / FEEL.stroke * Math.PI * 2, r = Math.min(1, T / 1.8);
    gl.uniform1f(u.t, T); gl.uniform1f(u.ramp, r * r * (3 - 2 * r));
    gl.uniform1f(u.wave, FEEL.wave); gl.uniform1f(u.glint, FEEL.glint); gl.uniform1f(u.swing, FEEL.swing);
    gl.uniform1f(u.ph, ph % (Math.PI * 2)); gl.uniform1f(u.cyc, (T / FEEL.stroke) % 1);
    gl.uniform1f(u.glide, FEEL.glide * (1 - Math.exp(-T / FEEL.glideT)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = now - last;
    if (dt < 1000 / FEEL.fps - 3) return;
    last = now; clock += Math.min(dt, 100) / 1000;  // 卡顿或切回来时接着上一帧，不跳
    draw(); cv.classList.add('live');
  }
  function sync() {
    const on = ready && !calm.matches && !document.hidden && home.classList.contains('on') && home.scrollTop < cv.offsetHeight - 40;
    if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
    if (calm.matches) { cv.classList.remove('live'); clock = 0; }
  }

  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; cv.classList.remove('live'); sync(); });
  cv.addEventListener('webglcontextrestored', () => { ready = build(); sync(); });
  document.addEventListener('visibilitychange', sync);
  home.addEventListener('scroll', sync, { passive: true });
  calm.addEventListener?.('change', sync);
  new MutationObserver(sync).observe(home, { attributes: true, attributeFilter: ['class'] });

  Promise.all(Object.keys(IMG).map(k => load(IMG[k]).then(i => { pics[k] = i; })))
    .then(() => { ready = build(); sync(); }).catch(() => {});  // 失败就保留静态图
})();

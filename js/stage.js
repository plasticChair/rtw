// One lamp in a dark room. The mouse or the phone's tilt moves the lamp, and everything holographic answers to it:
// the 3D pieces, the foil lettering, the photo and the flecks of light on the wall.
(function () {
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var paused = still, clock = 9, intro = still ? 1 : 0, root = document.documentElement;
  var mouse = null, tiltX = 0, tiltY = 0, tilted = false;
  var P = window.RavePieces, small = window.matchMedia('(max-width: 820px)'), touch = window.matchMedia('(max-width: 820px), (hover: none)');

  window.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') mouse = [e.clientX, e.clientY]; }, { passive: true });
  document.addEventListener('pointerleave', function () { mouse = null; });
  // On phones that allow it, tilting the phone moves the light. The way you hold it counts as the middle, and that
  // slowly follows you, so the light comes back when you sit up or lie down.
  // Some laptops have a tilt sensor too. There the mouse is in charge, so only touch screens listen to it.
  var rest = null, restAt = 0, handheld = window.matchMedia('(pointer: coarse)');
  window.addEventListener('deviceorientation', function (e) {
    if (e.gamma === null || e.beta === null || !handheld.matches) return;
    if (!tilted && ask) ask.hidden = true;        // it already works, so there is nothing to ask
    tilted = true;
    var b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180, deg = 180 / Math.PI, now = performance.now();
    var side = Math.asin(clamp(Math.cos(b) * Math.sin(g), -1, 1)) * deg, up = Math.atan2(Math.sin(b), Math.cos(b) * Math.cos(g)) * deg;
    if (!rest) rest = [side, up];
    var follow = 1 - Math.exp(-Math.min(500, now - (restAt || now)) / 7000), lift = ((up - rest[1] + 540) % 360) - 180;
    restAt = now;
    tiltX = clamp((side - rest[0]) / 25, -1, 1);
    tiltY = clamp(lift / 25, -1, 1);
    rest[0] += (side - rest[0]) * follow; rest[1] += lift * follow;
  });

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // Where the lamp is, seen from the middle of a box: about -1 to 1 each way. Left alone, it wanders.
  function lampFor(box, phase) {
    var t = clock + phase;
    if (tilted && !mouse) return [tiltX * 1.2, tiltY];
    if (mouse) return [clamp((mouse[0] - box.left - box.width / 2) / Math.max(260, box.width / 2), -1.6, 1.6),
                       clamp((mouse[1] - box.top - box.height / 2) / Math.max(260, box.height / 2), -1.4, 1.4)];
    return [Math.sin(t * 0.45) * 0.8, Math.cos(t * 0.33) * 0.55];
  }

  function program(gl, vert, frag) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    });
    ['pos', 'nrm', 'shard', 'tint'].forEach(function (n, i) { gl.bindAttribLocation(p, i, n); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { id: p, u: u };
  }

  // Visible light, from 400 (violet) to 700 (red) nanometers.
  var SPECTRUM = [
    'vec3 hump(vec3 x,vec3 y){ return clamp(1.-x*x-y,0.,1.); }',
    'vec3 spectrum(float nm){',
    '  float x=(nm-400.)/300.;',
    '  if(x<0.||x>1.) return vec3(0.);',
    '  return hump(vec3(3.5458,2.9323,2.4159)*(x-vec3(.6955,.4923,.2770)),vec3(.0231,.1523,.5261))',
    '        +hump(vec3(3.9031,3.2118,3.9659)*(x-vec3(.1175,.8676,.6608)),vec3(.8490,.8845,.7395));',
    '}',
    'float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
    'float noise(vec2 p){',
    '  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);',
    '  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);',
    '}'
  ].join('\n');

  /* ---------- The 3D pieces ---------- */

  var VERT = [
    'attribute vec3 pos,nrm; attribute vec4 shard,tint;',
    'uniform mat3 turn; uniform vec3 shift; uniform float size,aspect,snap;',
    'varying vec3 vP,vN,vG,vL; varying vec4 vS,vT; varying vec2 vQ;',
    'const float D=5.5;',
    'void main(){',
    '  vec3 a=normalize(abs(nrm.z)<.95?cross(nrm,vec3(0.,0.,1.)):cross(nrm,vec3(0.,1.,0.)));',
    '  vec3 b=cross(nrm,a), g=a*cos(shard.x)+b*sin(shard.x);',      // direction of the tiny grooves
    '  vQ=vec2(dot(pos,g),dot(pos,cross(nrm,g))); vL=pos;',
    // Snapping the bar: each piece slides away along the bar and twists a little.
    '  float k=shard.y, q=snap*sin(k*2.3+.6)*.17; mat2 R=mat2(cos(q),sin(q),-sin(q),cos(q));',
    '  vec3 p=pos, n=nrm; p.y-=k*.482; p.xy=R*p.xy; n.xy=R*n.xy; g.xy=R*g.xy;',
    '  p+=vec3(sin(k*1.9+.4)*.09*snap,k*(.482+.13*snap),cos(k*1.3)*.12*snap);',
    '  vec3 w=turn*(p*size)+shift;',
    '  vP=w; vN=turn*n; vG=turn*g; vS=shard; vT=tint;',
    '  float z=D-w.z;',
    '  gl_Position=vec4(D*w.x/aspect,D*w.y,(z*11.-2.*2.*9.)/7.,z);',
    '}'
  ].join('\n');

  var FRAG = [
    'precision highp float;',
    'varying vec3 vP,vN,vG,vL; varying vec4 vS,vT; varying vec2 vQ;',
    'uniform vec3 lamp; uniform float bright,holo,cocoa,melt,t;',
    SPECTRUM,
    // A dark studio: a soft light overhead, a warm strip on the right and a cool one on the left.
    'vec3 studio(vec3 d){',
    '  vec3 c=mix(vec3(.05,.03,.04),vec3(.20,.17,.20),d.y*.5+.5);',
    '  c+=vec3(1.5,1.4,1.4)*smoothstep(.45,.95,d.y)*smoothstep(1.,.1,abs(d.x));',
    '  c+=vec3(1.1,.66,.46)*smoothstep(.34,.0,abs(d.x-.80));',
    '  c+=vec3(.24,.32,.7)*smoothstep(.34,.0,abs(d.x+.82));',
    '  return c;',
    '}',
    'vec3 lit(vec3 L,vec3 color,vec3 N,vec3 V,vec3 base,float film,float grit){',
    '  float nl=dot(N,L), wrap=max((nl+.3)/1.3,0.), front=smoothstep(0.,.35,nl);',
    '  vec3 H=normalize(L+V);',
    '  vec3 c=base*color*wrap*bright;',
    '  c+=color*pow(max(dot(N,H),0.),mix(14.,80.,vT.a)+melt*170.)*mix(.05,.5,vT.a)*(1.-.8*film)*front*bright*(1.+melt*2.2);',
    '  if(film>0.){',
    // Real diffraction: the grooves split the light, so color depends on where the lamp and your eyes are.
    '    vec3 S=L+V, G=normalize(vG), X=cross(N,G);',
    '    float u=abs(dot(S,X)), v=dot(S,G), glow=exp(-v*v*6.);',
    '    vec3 r=spectrum(1750.*u)+.42*spectrum(875.*u)+.12*spectrum(583.*u);',
    '    c+=color*r*glow*front*film*holo*grit;',
    '  }',
    '  return c*vS.w;',
    '}',
    'void main(){',
    '  vec3 V=normalize(vec3(0.,0.,5.5)-vP), N=normalize(vN);',
    '  if(dot(N,V)<0.) N=-N;',
    '  float film=vS.z*(1.-melt*.92), grit=1.;',
    '  vec3 base=vT.rgb;',
    '  if(cocoa>0.){',
    // Chocolate is never perfectly smooth, and the hologram has faint streaks along its grooves.
    '    float a=noise(vL.xy*46.)-.5, b=noise(vL.yx*46.+9.)-.5;',
    '    N=normalize(N+vec3(a,b,0.)*.05*cocoa*(1.-film)*(1.-melt)+melt*.42*vec3(noise(vL.xy*vec2(3.2,5.)+t*.3)-.5,noise(vL.yx*3.4-t*.24+5.)-.5,0.));',
    '    base*=.9+(.22*noise(vL.xy*9.)+.12*(noise(vL.xy*90.)-.5))*cocoa;',
    '    grit=.62+.75*noise(vec2(vQ.y*120.,vQ.x*9.));',
    '    base=mix(base,vec3(dot(base,vec3(.4,.4,.2)))*vec3(1.95,1.32,.86),.34*film*(.7+.3*grit));',
    '  }',
    '  vec3 c=base*(.12+.08*N.y)*vS.w*bright;',
    '  c+=lit(normalize(lamp-vP),vec3(1.0,.94,.88),N,V,base,film,grit);',
    '  c+=lit(normalize(vec3(-2.6,2.4,2.2)-vP),vec3(.34,.33,.38),N,V,base,film,grit);',
    '  c+=lit(normalize(vec3(2.8,-1.2,1.9)-vP),vec3(.42,.31,.26),N,V,base,film,grit);',
    '  float edge=pow(1.-max(dot(N,V),0.),3.);',
    '  c+=studio(reflect(-V,N))*(.004+.012*vT.a+.26*edge+melt*.035)*vS.w*mix(.75,1.,bright);',
    '  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);',
    '  gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);',
    '}'
  ].join('\n');

  // Silver foil stamped with the same shards. Color only shows where the lamp catches it.
  var FOIL = [
    'precision highp float;',
    'varying vec3 vP,vN,vG,vL; varying vec4 vS,vT; varying vec2 vQ;',
    'uniform vec3 lamp; uniform float bright;',
    SPECTRUM,
    'void main(){',
    '  vec3 V=normalize(vec3(0.,0.,5.5)-vP), L=normalize(lamp-vP), N=normalize(vN), G=normalize(vG), S=L+V;',
    '  float u=abs(dot(S,cross(N,G))), v=dot(S,G), glow=exp(-v*v*3.);',
    '  vec3 r=spectrum(1500.*u+60.)+.7*spectrum(750.*u+30.);',
    '  float streak=.86+.28*noise(vec2(vQ.y*70.,vQ.x*5.)), facet=.5+.5*sin(vS.x*7.3);',
    '  vec3 silver=mix(vec3(.80,.74,.80),vec3(1.,.97,.95),facet)*(.84+.16*glow);',
    '  float k=clamp(max(r.r,max(r.g,r.b))*glow*1.3,0.,1.)*vS.z;',
    '  vec3 c=mix(silver,.26+.86*r,k*.86)*streak;',
    '  gl_FragColor=vec4(clamp(c,0.,1.)*bright,1.);',
    '}'
  ].join('\n');

  var board = document.createElement('canvas');
  var gl = board.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  var paint = gl && program(gl, VERT, FRAG), foil = paint && program(gl, VERT, FOIL), meshes = {}, slots = [];

  function mesh(name) {
    if (meshes[name]) return meshes[name];
    var data = new Float32Array(P[name].build()), buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return (meshes[name] = { buffer: buffer, count: data.length / P.stride });
  }

  function turn(x, y, z) {                        // z first, then y, then x; column by column
    var a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
    return [c * e, b * d * e + a * f, -a * d * e + b * f, -c * f, -b * d * f + a * e, a * d * f + b * e, d, -b * c, a * c];
  }

  function drawMesh(prog, name, rotation, shift, size, aspect, snap) {
    var m = mesh(name), at = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer);
    [3, 3, 4, 4].forEach(function (n, i) {
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, P.stride * 4, at);
      at += n * 4;
    });
    gl.uniformMatrix3fv(prog.u.turn, false, rotation);
    gl.uniform3f(prog.u.shift, shift[0], shift[1], shift[2]);
    gl.uniform1f(prog.u.size, size);
    gl.uniform1f(prog.u.aspect, aspect);
    gl.uniform1f(prog.u.snap, snap || 0);
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
  }

  function begin(prog, w, h) {
    gl.useProgram(prog.id);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  function setSlots() {
    slots = slots.filter(function (s) { return document.contains(s.canvas); });
    document.querySelectorAll('[data-piece]').forEach(function (c) {
      if (slots.some(function (s) { return s.canvas === c; })) return;
      var name = P[c.dataset.piece] && P[c.dataset.piece].build ? c.dataset.piece : 'gem';
      slots.push({ canvas: c, ctx: c.getContext('2d'), name: name, set: P[name], calm: !!c.closest('.flavor'), phase: slots.length * 1.7, grain: 1, x: 0, y: 0 });
    });
  }

  function drawSlot(s, dt) {
    var w = s.canvas.width, h = s.canvas.height;
    if (!w || !h) return;
    var box = s.canvas.getBoundingClientRect();
    if (box.bottom < -40 || box.top > innerHeight + 40) return;
    var to = lampFor(box, s.phase), ease = dt ? Math.min(1, dt * 3.5) : 1;
    s.x += (to[0] - s.x) * ease; s.y += (to[1] - s.y) * ease;
    // Foil is drawn smaller and stretched: only the edge of the letters has to be sharp, and that comes from the stencil.
    var bw = Math.round(w * s.grain), bh = Math.round(h * s.grain);
    if (s.text) drawFoil(s, bw, bh); else drawPiece(s, bw, bh, box);
    s.ctx.globalCompositeOperation = 'copy';
    s.ctx.drawImage(board, 0, board.height - bh, bw, bh, 0, 0, w, h);
    if (s.text) {                                 // keep the foil only where the letters are
      s.ctx.globalCompositeOperation = 'destination-in';
      s.ctx.drawImage(s.mask, 0, 0);
    }
  }

  function drawPiece(s, w, h, box) {
    var set = s.set, shift = set.shift || [0, 0, 0], t = clock + s.phase, aspect = w / h;
    var hero = s.name === 'bar', slab = s.name === 'slab', pad = s.name === 'pad';
    var dark = slab ? lights.level : hero ? 0.9 : pad ? 0.7 : 0.55;
    var late = hero ? 1 - Math.pow(1 - clamp(intro * 1.25, 0, 1), 3) : 1;    // the hero bar turns in when the page opens
    var passing = clamp((box.top + box.height / 2 - innerHeight / 2) / innerHeight, -1, 1);
    begin(paint, w, h);
    gl.uniform3f(paint.u.lamp, s.x * (pad ? aspect : 1.9), -s.y * 1.7 + 0.35, 2.3);
    gl.uniform1f(paint.u.bright, (1.05 - dark * 0.42) * (hero ? 0.25 + 0.75 * late : 1));
    gl.uniform1f(paint.u.holo, (0.3 + dark * 1.9) * (hero ? late : 1) + (slab ? demo.dim.now * lights.level * 0.7 : 0));
    gl.uniform1f(paint.u.melt, slab ? demo.melt.now : 0);
    gl.uniform1f(paint.u.t, clock);
    if (pad) {
      gl.uniform1f(paint.u.cocoa, 0.3);
      drawMesh(paint, 'pad', turn(0, 0, 0), [0, 0, 0], Math.max(1.25, aspect / 5), aspect);
      return;
    }
    var fit = hero || slab ? Math.min(1, aspect * 1.5) : Math.min(set.behind ? 0.84 : 1, aspect);
    if (set.behind) {                             // the chocolate that this flavor is made into
      var b = set.behind;
      gl.uniform1f(paint.u.cocoa, 1);
      drawMesh(paint, 'bar', turn(b.spin[0] + s.y * 0.12, b.spin[1] + s.x * 0.2 - passing * 0.5, b.spin[2]), b.shift, b.size * fit, aspect);
    }
    var swing = slab ? demo.tilt.now : 0, whole = slab && small.matches, size = whole ? 0.68 : set.size;   // phones show the whole bar
    if (whole) shift = [0, 0, 0];
    gl.uniform1f(paint.u.cocoa, set.build === P.bar.build ? 1 : 0);
    drawMesh(paint, s.name,
      turn(set.spin[0] + s.y * 0.22 + swing * Math.sin(clock * 1.5) * 0.3,
           set.spin[1] + s.x * 0.3 + Math.sin(t * 0.5) * set.sway - (hero ? (1 - late) * 1.5 : passing * 0.7) + swing * Math.sin(clock * 1.1) * 0.55,
           set.spin[2] + Math.sin(t * 0.37) * 0.03),
      [shift[0], shift[1] + Math.sin(t * 0.8) * 0.015 - (hero ? (1 - late) * 0.35 : 0), shift[2]],
      size * fit * (slab ? 1 - demo.snap.now * 0.14 : 1), aspect, slab ? demo.snap.now : 0);
  }

  /* ---------- Foil lettering ---------- */

  function drawFoil(s, w, h) {
    var aspect = w / h;
    begin(foil, w, h);
    gl.uniform3f(foil.u.lamp, s.x * aspect * 0.8, -s.y * 1.2, 1.7);
    gl.uniform1f(foil.u.bright, s.hero ? 0.12 + 0.88 * clamp(intro * 1.6 - 0.1, 0, 1) : 1);
    drawMesh(foil, 'foil', turn(-0.1 + s.y * 0.1, s.x * 0.12, 0), [s.at, 0, 0], Math.max(1, aspect / 5.5), aspect);
  }

  // Puts a canvas under the words of an element. The real text stays in the page for screen readers and search.
  function addFoil(el, at) {
    if (!foil || el.querySelector('canvas')) return;
    var c = document.createElement('canvas');
    c.className = 'foil';
    c.setAttribute('aria-hidden', 'true');
    el.appendChild(c);
    el.classList.add('foiled');
    slots.push({ canvas: c, ctx: c.getContext('2d'), text: el, mask: document.createElement('canvas'), hero: !!el.closest('.hero'), phase: 0, at: at, grain: 1, x: 0, y: 0 });
  }

  // Draws the words where the browser put them, line by line, as a stencil for the foil.
  function stencil(s, ratio) {
    var g = s.mask.getContext('2d'), css = getComputedStyle(s.text), box = s.canvas.getBoundingClientRect();
    s.mask.width = s.canvas.width; s.mask.height = s.canvas.height;
    g.scale(ratio, ratio);
    g.font = css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily;
    if ('letterSpacing' in g) g.letterSpacing = css.letterSpacing === 'normal' ? '0px' : css.letterSpacing;
    var walk = document.createTreeWalker(s.text, NodeFilter.SHOW_TEXT), node, m, words = /\S+/g;
    while ((node = walk.nextNode())) while ((m = words.exec(node.data))) {
      var range = document.createRange();
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      var r = range.getBoundingClientRect(), size = g.measureText(m[0]), up = size.fontBoundingBoxAscent, down = size.fontBoundingBoxDescent;
      g.fillText(m[0], r.left - box.left, r.top - box.top + (r.height - up - down) / 2 + up);
    }
  }

  /* ---------- The room: lamplight on the wall, and flecks thrown by the hologram ---------- */

  var room = document.getElementById('room');
  var rl = room.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  var FLECKS = 90;
  var wall = rl && program(rl, 'attribute vec2 pos; void main(){ gl_Position=vec4(pos,0.,1.); }', [
    'precision highp float; uniform vec2 area,lean; uniform float power;',
    SPECTRUM,
    'void main(){',
    '  vec2 p=(gl_FragCoord.xy/area*2.-1.)*vec2(area.x/area.y,1.);',
    '  vec2 d=p-lean*vec2(area.x/area.y,1.)*.55; d.y*=1.15;',
    '  float g=exp(-dot(d,d)*.75);',
    '  vec3 c=mix(vec3(.062,.031,.050),vec3(.215,.098,.150),g*(.45+.55*power));',
    '  c+=(hash(gl_FragCoord.xy+91.*hash(gl_FragCoord.yx))-.5)*.012;',         // fine grain, so the dark never shows bands
    '  gl_FragColor=vec4(c,1.);',
    '}'
  ].join('\n'));
  var fleck = wall && program(rl, [
    'attribute vec2 pos; attribute vec4 shard; uniform float t,aspect,power; uniform vec2 lean;',
    'varying vec2 q; varying float hue,on,cutA,cutB,soft;',
    'void main(){',
    '  float turn=fract(shard.x+t*.011)*6.28318, lat=(shard.y*2.-1.)*1.12;',
    '  float facing=cos(turn), stretch=1.+.7*(1.-max(facing,0.));',
    '  vec2 c=vec2(sin(turn)*1.45,lat*(.86+.2*facing))+lean*(.03+.05*shard.z);',
    '  float r=mix(.010,.085,pow(shard.z,4.))*1.5, a=shard.w*6.28318+sin(turn)*.5;',
    '  vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*(pos*vec2(r*stretch,r));',
    '  q=pos*1.7; hue=shard.w*7.; cutA=shard.x*13.; cutB=shard.y*11.; soft=mix(.08,.42,shard.z);',
    '  float wink=.55+.45*sin(t*(.35+shard.z*.5)+shard.w*40.);',
    '  on=smoothstep(.0,.45,facing)*wink*power*mix(.85,.2,shard.z);',
    '  gl_Position=vec4(c.x+p.x*1.7/aspect*1.2,c.y+p.y*1.7*1.2,0.,1.);',
    '}'
  ].join('\n'), [
    'precision highp float; varying vec2 q; varying float hue,on,cutA,cutB,soft;',
    SPECTRUM,
    'void main(){',
    '  float d=-1.;',                              // a four-sided shard with soft edges
    '  for(int i=0;i<4;i++){ float a=float(i)*1.5708+.55*sin(cutA+float(i)*2.4); d=max(d,dot(q,vec2(cos(a),sin(a)))-.42-.2*sin(cutB+float(i)*1.9)); }',
    '  float s=smoothstep(soft*.5,-soft,d)*smoothstep(1.7,1.2,max(abs(q.x),abs(q.y)));',
    '  vec3 c=spectrum(430.+240.*fract(hue*.37)+q.x*46.);',
    '  gl_FragColor=vec4(mix(c,vec3(1.,.88,.9),.25)*s*on,1.);',
    '}'
  ].join('\n'));
  var sides, seeds, lean = [0, 0], power = 1;

  if (fleck) {
    var rnd = 5, next = function () { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }, data = [];
    for (var i = 0; i < 9; i++) next();
    for (i = 0; i < FLECKS; i++) {
      var s = [next(), next(), next(), next()];
      [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { data.push(c[0], c[1], s[0], s[1], s[2], s[3]); });
    }
    sides = rl.createBuffer();
    rl.bindBuffer(rl.ARRAY_BUFFER, sides);
    rl.bufferData(rl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), rl.STATIC_DRAW);
    seeds = rl.createBuffer();
    rl.bindBuffer(rl.ARRAY_BUFFER, seeds);
    rl.bufferData(rl.ARRAY_BUFFER, new Float32Array(data), rl.STATIC_DRAW);
    rl.enableVertexAttribArray(0);
    rl.blendFunc(rl.ONE, rl.ONE);
  }

  // The flecks are for the first and last screens. While there is something to read, they fade back.
  var stagey = document.querySelectorAll('.hero, .rsvp, .lost');
  function party() {
    return Array.prototype.some.call(stagey, function (el) {
      var b = el.getBoundingClientRect();
      return b.top < innerHeight * 0.6 && b.bottom > innerHeight * 0.4;
    });
  }

  function drawRoom(dt) {
    if (!fleck) return;
    var to = tilted && !mouse ? [tiltX, tiltY] : mouse ? [mouse[0] / innerWidth * 2 - 1, mouse[1] / innerHeight * 2 - 1] : [Math.sin(clock * 0.3) * 0.25, -0.1];
    var ease = dt ? Math.min(1, dt * 3) : 1;
    lean[0] += (to[0] - lean[0]) * ease; lean[1] += (to[1] - lean[1]) * ease;
    power += ((party() ? 1 : 0.16) - power) * ease;
    var on = power * clamp(intro * 1.5 - 0.3, 0, 1);
    rl.viewport(0, 0, room.width, room.height);
    rl.disable(rl.BLEND);
    rl.useProgram(wall.id);
    rl.bindBuffer(rl.ARRAY_BUFFER, sides);
    rl.disableVertexAttribArray(2);
    rl.vertexAttribPointer(0, 2, rl.FLOAT, false, 0, 0);
    rl.uniform2f(wall.u.area, room.width, room.height);
    rl.uniform2f(wall.u.lean, lean[0], -lean[1]);
    rl.uniform1f(wall.u.power, clamp(intro * 1.5, 0, 1));
    rl.drawArrays(rl.TRIANGLES, 0, 3);
    rl.enable(rl.BLEND);
    rl.useProgram(fleck.id);
    rl.bindBuffer(rl.ARRAY_BUFFER, seeds);
    rl.enableVertexAttribArray(2);
    rl.vertexAttribPointer(0, 2, rl.FLOAT, false, 24, 0);
    rl.vertexAttribPointer(2, 4, rl.FLOAT, false, 24, 8);
    rl.uniform1f(fleck.u.t, clock);
    rl.uniform1f(fleck.u.aspect, room.width / room.height);
    rl.uniform1f(fleck.u.power, on);
    rl.uniform2f(fleck.u.lean, lean[0], -lean[1]);
    rl.drawArrays(rl.TRIANGLES, 0, FLECKS * 6);
  }

  /* ---------- The photo: a shade with a soft hole in it follows the lamp ---------- */

  var photo = document.querySelector('.shine'), shade = photo && photo.querySelector('.shade'), beam = [0.1, 0];
  function drawPhoto(dt) {
    if (!photo) return;
    var box = photo.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    var reach = mouse ? 0.5 : touch.matches ? 0.24 : 0.42;     // right under the mouse; on phones it stays on the chocolate
    var to = lampFor(box, 2), ease = dt ? Math.min(1, dt * 4) : 1;
    beam[0] += (clamp(to[0], -1, 1) - beam[0]) * ease; beam[1] += (clamp(to[1], -1, 1) - beam[1]) * ease;
    shade.style.transform = 'translate(' + (beam[0] * box.width * reach).toFixed(1) + 'px,' + (beam[1] * box.height * reach).toFixed(1) + 'px)';
  }

  /* ---------- House rules: the light switch, and rules that show themselves on the bar ---------- */

  var lights = { level: 1, off: true };             // starts dark; must match index.html
  var demo = { dim: { now: 0, to: 0 }, tilt: { now: 0, to: 0 }, snap: { now: 0, to: 0 }, melt: { now: 0, to: 0 } };
  var toggle = document.getElementById('lights'), rules = document.getElementById('rules'), rows = [];

  function settle() {                               // when motion is paused, jump straight to the result
    if (!paused) return;
    lights.level = lights.off ? 1 : 0;
    Object.keys(demo).forEach(function (k) { demo[k].now = demo[k].to; });
    draw(0);
  }
  function setLights(off) {
    lights.off = off;
    toggle.setAttribute('aria-checked', String(!off));
    rules.classList.toggle('dark', off);
  }
  function show(row) {
    rows.forEach(function (r) {
      r.el.classList.toggle('on', r === row);
      r.button.setAttribute('aria-pressed', String(r === row));
    });
    Object.keys(demo).forEach(function (k) { demo[k].to = row && row.does === k ? 1 : 0; });
    if (row && row.does === 'dim') setLights(true);
    settle();
  }

  // A rule gets a demonstration when its heading has one of these words in it.
  var ACTS = [['dim', /\b(dim|lights?|dark|lamp)\b/i], ['tilt', /\b(tilt|turn|look)\b/i], ['snap', /\b(share|snap|break|pieces?)\b/i], ['melt', /\b(cool|melts?|heat|warm)\b/i]];
  function setRules() {
    rows = [];
    if (!paint || !rules) return;
    rules.querySelectorAll('.rule').forEach(function (el) {
      var title = el.querySelector('h3'), act = ACTS.filter(function (a) { return a[1].test(title.textContent); })[0];
      if (!act) return;
      var button = document.createElement('button'), row = { el: el, button: button, does: act[0] };
      button.type = 'button';
      while (title.firstChild) button.appendChild(title.firstChild);
      title.appendChild(button);
      el.classList.add('acts');
      el.addEventListener('click', function () { show(row); });
      el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(row); });
      rows.push(row);
    });
    if (rows.length) show(rows[0]);
  }

  if (toggle) toggle.addEventListener('click', function () {
    setLights(!lights.off);
    var first = rows.filter(function (r) { return r.does === 'dim'; })[0];
    if (!lights.off && demo.dim.to) show(null);     // the lights are on, so that rule is no longer being followed
    else if (lights.off && first && !rows.some(function (r) { return r.el.classList.contains('on'); })) show(first);
    settle();
  });

  // iPhones only share their tilt after the visitor says yes, and only when asked from a tap.
  var ask = document.getElementById('tilt');
  if (ask && !still && window.matchMedia('(pointer: coarse)').matches && window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) {
    ask.hidden = false;
    ask.addEventListener('click', function () {
      DeviceOrientationEvent.requestPermission().then(function (answer) {
        if (answer === 'granted') ask.hidden = true;
        else ask.textContent = 'Tilt is blocked';
      }, function () { ask.hidden = true; });
    });
  }

  /* ---------- Sizing and loop ---------- */

  var quality = small.matches ? 2 : 1.75, slow = 0;       // pixels drawn per point; drops when a device can't keep up

  function resize() {
    var ratio = Math.min(quality, Math.max(1.25, window.devicePixelRatio || 1)), W = 1, H = 1;
    slots.forEach(function (s) {
      s.canvas.width = Math.round(s.canvas.clientWidth * ratio);
      s.canvas.height = Math.round(s.canvas.clientHeight * ratio);
      if (s.text) s.grain = Math.min(1, 1.15 / ratio);
      W = Math.max(W, Math.round(s.canvas.width * s.grain)); H = Math.max(H, Math.round(s.canvas.height * s.grain));
      if (s.text) stencil(s, ratio);
    });
    board.width = W; board.height = H;
    room.width = innerWidth;                      // soft light, so it doesn't need more
    room.height = innerHeight;
    draw(0);
  }

  var tick = 0;
  function draw(dt) {
    drawRoom(dt);
    drawPhoto(dt);
    if (!paint) return;
    tick++;
    slots.forEach(function (s, i) {               // the flavors turn slowly, so they take turns: half of them each frame
      if (!s.calm || !dt) drawSlot(s, dt);
      else if ((tick + i) % 2) drawSlot(s, dt * 2);
    });
  }

  var before = 0;
  function frame(now) {
    if (paused) return;
    var gap = now - before, dt = clamp(gap / 1000, 0.001, 0.05);
    before = now;
    clock += dt;
    intro = Math.min(1, intro + Math.min(gap, 400) / 1700);       // real time, so slow phones aren't left in the dark
    lights.level += ((lights.off ? 1 : 0) - lights.level) * Math.min(1, dt * 4);
    Object.keys(demo).forEach(function (k) { demo[k].now += (demo[k].to - demo[k].now) * Math.min(1, dt * 5); });
    if (gap < 250) slow = clamp(slow + (gap > 21 ? 1 : -1), 0, 40);
    if (slow === 40 && quality > 1) { quality = Math.max(1, quality - 0.375); slow = 0; resize(); }
    draw(dt);
    requestAnimationFrame(frame);
  }

  var button = document.getElementById('motion');
  function label() {
    if (!button) return;
    button.classList.toggle('paused', paused);
    button.setAttribute('aria-label', paused ? 'Play motion' : 'Pause motion');
    button.title = paused ? 'Play motion' : 'Pause motion';
  }
  if (button) button.addEventListener('click', function () {
    paused = !paused;
    label();
    if (paused) { intro = 1; settle(); }
    else { before = performance.now(); requestAnimationFrame(frame); }
  });
  window.addEventListener('scroll', function () { if (paused) draw(0); }, { passive: true });
  window.addEventListener('resize', resize);
  board.addEventListener('webglcontextlost', function () {
    paint = foil = null;
    root.classList.add('flat');
    document.querySelectorAll('.foiled').forEach(function (el) { el.classList.remove('foiled'); });
  });

  // The menu leaves with the first screen and comes back when you scroll up.
  var top = document.querySelector('.top'), last = 0;
  function menu() {
    var y = scrollY, past = y > innerHeight * 0.6;
    if (!top) return;
    top.classList.toggle('past', past);
    if (Math.abs(y - last) > 6 || !past) { top.classList.toggle('away', past && y > last); last = y; }
  }
  window.addEventListener('scroll', menu, { passive: true });
  if (top) top.addEventListener('focusin', function () { top.classList.remove('away'); });

  function start() {
    if (paint && foil) {
      [0, 1, 2, 3].forEach(function (n) { gl.enableVertexAttribArray(n); });
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
    } else { paint = foil = null; root.classList.add('flat'); }     // no 3D here: the page shows the photo instead
    setSlots();
    label();
    menu();
    resize();
    if (!paused) requestAnimationFrame(function (now) { before = now; frame(now); });
  }

  // The lettering needs its font first, or the stencil would be cut from the wrong one.
  function letter() {
    if (!foil || !document.fonts || !document.fonts.load) return;
    document.fonts.load('400 100px Kalnia').then(function (found) {
      if (!found.length || !foil) return;
      document.querySelectorAll('[data-foil], .rsvp h2').forEach(function (el, i) { addFoil(el, i * 2.1 - 1); });
      resize();
    }, function () {});
  }

  start();                                        // the top of the page doesn't wait for the words
  letter();
  document.addEventListener('content-ready', function () { setSlots(); setRules(); letter(); resize(); });
})();

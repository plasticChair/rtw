// Lights and draws the 3D pieces, the drifting flecks of light behind the page, and runs the light switch.
(function () {
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var paused = still, clock = 9, root = document.documentElement;
  var mouse = null, tiltX = 0, tiltY = 0, tilted = false;
  var P = window.RavePieces, small = window.matchMedia('(max-width: 820px)');

  window.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') mouse = [e.clientX, e.clientY]; }, { passive: true });
  document.addEventListener('pointerleave', function () { mouse = null; });
  // On phones that allow it, tilting the phone moves the light.
  window.addEventListener('deviceorientation', function (e) {
    if (e.gamma === null || e.beta === null) return;
    tilted = true;
    tiltX = Math.max(-1, Math.min(1, e.gamma / 30));
    tiltY = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
  });

  function program(gl, vert, frag) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    });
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
    '}'
  ].join('\n');

  /* ---------- The 3D pieces ---------- */

  var VERT = [
    'attribute vec3 pos,nrm; attribute vec4 shard,tint;',
    'uniform mat3 turn; uniform vec3 shift; uniform float size,aspect;',
    'varying vec3 vP,vN,vG; varying vec4 vS,vT;',
    'const float D=5.5;',
    'void main(){',
    '  vec3 w=turn*(pos*size)+shift;',
    '  vec3 a=normalize(abs(nrm.z)<.95?cross(nrm,vec3(0.,0.,1.)):cross(nrm,vec3(0.,1.,0.)));',
    '  vG=turn*(a*cos(shard.x)+cross(nrm,a)*sin(shard.x));',      // direction of the tiny grooves
    '  vP=w; vN=turn*nrm; vS=shard; vT=tint;',
    '  float z=D-w.z;',
    '  gl_Position=vec4(D*w.x/aspect,D*w.y,(z*11.-2.*2.*9.)/7.,z);',
    '}'
  ].join('\n');

  var FRAG = [
    'precision highp float;',
    'varying vec3 vP,vN,vG; varying vec4 vS,vT;',
    'uniform vec3 lamp; uniform float bright,holo;',
    SPECTRUM,
    // A dark studio with a soft light overhead and a colored strip on each side.
    'vec3 studio(vec3 d){',
    '  vec3 c=mix(vec3(.05,.03,.06),vec3(.20,.16,.25),d.y*.5+.5);',
    '  c+=vec3(1.5,1.4,1.6)*smoothstep(.45,.95,d.y)*smoothstep(1.,.1,abs(d.x));',
    '  c+=vec3(1.0,.5,.7)*smoothstep(.34,.0,abs(d.x-.80));',
    '  c+=vec3(.22,.34,.8)*smoothstep(.34,.0,abs(d.x+.82));',
    '  return c;',
    '}',
    'vec3 lit(vec3 L,vec3 color,vec3 N,vec3 V,vec3 base){',
    '  float nl=dot(N,L), wrap=max((nl+.3)/1.3,0.), front=smoothstep(0.,.35,nl);',
    '  vec3 H=normalize(L+V);',
    '  vec3 c=base*color*wrap*bright;',
    '  c+=color*pow(max(dot(N,H),0.),mix(14.,80.,vT.a))*mix(.05,.5,vT.a)*(1.-.75*vS.z)*front*bright;',
    '  if(vS.z>0.){',
    // Real diffraction: the grooves split the light, so color depends on where the lamp and your eyes are.
    '    vec3 S=L+V, G=normalize(vG), X=cross(N,G);',
    '    float u=abs(dot(S,X)), v=dot(S,G), glow=exp(-v*v*4.2);',
    '    vec3 r=spectrum(1750.*u)+.8*spectrum(875.*u)+.5*spectrum(583.*u);',
    '    c+=color*r*glow*front*vS.z*holo;',
    '  }',
    '  return c*vS.w;',
    '}',
    'void main(){',
    '  vec3 V=normalize(vec3(0.,0.,5.5)-vP), N=normalize(vN);',
    '  if(dot(N,V)<0.) N=-N;',
    '  vec3 base=vT.rgb*(1.+.25*vS.z);',
    '  vec3 c=base*(.12+.08*N.y)*vS.w*bright;',
    '  c+=lit(normalize(lamp-vP),vec3(1.0,.95,.92),N,V,base);',
    '  c+=lit(normalize(vec3(-2.6,2.4,2.2)-vP),vec3(.30,.38,.55),N,V,base);',
    '  c+=lit(normalize(vec3(2.8,-1.2,1.9)-vP),vec3(.40,.30,.34),N,V,base);',
    '  float edge=pow(1.-max(dot(N,V),0.),3.);',
    '  c+=studio(reflect(-V,N))*(.015+.02*vT.a+.30*edge)*vS.w*mix(.75,1.,bright);',
    '  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);',
    '  gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);',
    '}'
  ].join('\n');

  var board = document.createElement('canvas');
  var gl = board.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  var paint = gl && program(gl, VERT, FRAG), meshes = {}, slots = [];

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

  function setSlots() {
    slots = Array.prototype.map.call(document.querySelectorAll('[data-piece]'), function (c, i) {
      var name = P[c.dataset.piece] && P[c.dataset.piece].build ? c.dataset.piece : 'gem';
      return { canvas: c, ctx: c.getContext('2d'), name: name, set: P[name], phase: i * 1.7, x: 0, y: 0 };
    });
  }

  function drawSlot(s, dt) {
    var box = s.canvas.getBoundingClientRect();
    if (!s.canvas.width || box.bottom < -40 || box.top > innerHeight + 40) return;
    // The lamp follows the mouse or the phone; left alone, it wanders.
    var t = clock + s.phase, tx = Math.sin(t * 0.45) * 0.8, ty = Math.cos(t * 0.33) * 0.55;
    if (tilted) { tx = tiltX * 1.2; ty = tiltY; }
    else if (mouse) {
      tx = Math.max(-1.6, Math.min(1.6, (mouse[0] - box.left - box.width / 2) / Math.max(260, box.width / 2)));
      ty = Math.max(-1.4, Math.min(1.4, (mouse[1] - box.top - box.height / 2) / Math.max(260, box.height / 2)));
    }
    var ease = dt ? Math.min(1, dt * 3.5) : 1;
    s.x += (tx - s.x) * ease; s.y += (ty - s.y) * ease;

    var w = s.canvas.width, h = s.canvas.height, m = mesh(s.name), set = s.set, shift = set.shift || [0, 0, 0];
    var whole = s.name === 'slab' && small.matches, fill = whole ? 0.62 : set.size;   // phones show the whole bar
    if (whole) shift = [0, 0, 0];
    var dark = s.name === 'slab' ? lights.level : s.name === 'bar' ? 0.9 : 0.5;
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer);
    var at = 0;
    [['pos', 3], ['nrm', 3], ['shard', 4], ['tint', 4]].forEach(function (a) {
      gl.vertexAttribPointer(paint[a[0]], a[1], gl.FLOAT, false, P.stride * 4, at);
      at += a[1] * 4;
    });
    gl.uniformMatrix3fv(paint.u.turn, false, turn(set.spin[0] + s.y * 0.22, set.spin[1] + s.x * 0.3 + Math.sin(t * 0.5) * set.sway, set.spin[2] + Math.sin(t * 0.37) * 0.03));
    gl.uniform3f(paint.u.shift, shift[0], shift[1] + Math.sin(t * 0.8) * 0.015, shift[2]);
    gl.uniform1f(paint.u.size, fill * Math.min(1, w / h * (set.build === P.bar.build ? 1.5 : 1)));
    gl.uniform1f(paint.u.aspect, w / h);
    gl.uniform3f(paint.u.lamp, s.x * 1.9, -s.y * 1.7 + 0.35, 2.3);
    gl.uniform1f(paint.u.bright, 1.05 - dark * 0.5);
    gl.uniform1f(paint.u.holo, 0.3 + dark * 2.1);
    gl.drawArrays(gl.TRIANGLES, 0, m.count);
    s.ctx.clearRect(0, 0, w, h);
    s.ctx.drawImage(board, 0, board.height - h, w, h, 0, 0, w, h);
  }

  /* ---------- Flecks of light, thrown around the room like a slow mirror ball ---------- */

  var room = document.getElementById('room');
  var rl = room.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  var FLECKS = 120;
  var fleck = rl && program(rl, [
    'attribute vec2 corner; attribute vec4 seed; uniform float t,aspect,power; uniform vec2 lean;',
    'varying vec2 q; varying float hue,on,cutA,cutB,soft;',
    'void main(){',
    '  float turn=fract(seed.x+t*.011)*6.28318, lat=(seed.y*2.-1.)*1.12;',
    '  float facing=cos(turn), stretch=1.+.7*(1.-max(facing,0.));',
    '  vec2 c=vec2(sin(turn)*1.45,lat*(.86+.2*facing))+lean*(.03+.05*seed.z);',
    '  float r=mix(.016,.10,seed.z*seed.z*seed.z)*1.5, a=seed.w*6.28318+sin(turn)*.5;',
    '  vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*(corner*vec2(r*stretch,r));',
    '  q=corner; hue=seed.w*7.; cutA=seed.x*13.; cutB=seed.y*11.; soft=mix(.05,.2,seed.z);',
    '  float wink=.55+.45*sin(t*(.35+seed.z*.5)+seed.w*40.);',
    '  on=smoothstep(.0,.45,facing)*wink*power*mix(.9,.3,seed.z);',
    '  gl_Position=vec4(c.x+p.x/aspect*1.2,c.y+p.y*1.2,0.,1.);',
    '}'
  ].join('\n'), [
    'precision highp float; varying vec2 q; varying float hue,on,cutA,cutB,soft;',
    SPECTRUM,
    'void main(){',
    '  float d=-1.;',                              // a four-sided shard with slightly soft edges
    '  for(int i=0;i<4;i++){ float a=float(i)*1.5708+.55*sin(cutA+float(i)*2.4); d=max(d,dot(q,vec2(cos(a),sin(a)))-.42-.2*sin(cutB+float(i)*1.9)); }',
    '  float s=smoothstep(soft*.5,-soft,d);',
    '  vec3 c=spectrum(430.+240.*fract(hue*.37)+q.x*46.);',
    '  c=mix(c,vec3(.95,.86,1.),.34)*s*on;',
    '  gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));',
    '}'
  ].join('\n'));

  if (fleck) {
    var rnd = 5, next = function () { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }, data = [];
    for (var i = 0; i < 9; i++) next();
    for (i = 0; i < FLECKS; i++) {
      var s = [next(), next(), next(), next()];
      [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { data.push(c[0], c[1], s[0], s[1], s[2], s[3]); });
    }
    rl.useProgram(fleck.id);
    rl.bindBuffer(rl.ARRAY_BUFFER, rl.createBuffer());
    rl.bufferData(rl.ARRAY_BUFFER, new Float32Array(data), rl.STATIC_DRAW);
    [['corner', 2, 0], ['seed', 4, 8]].forEach(function (a) {
      var loc = rl.getAttribLocation(fleck.id, a[0]);
      rl.enableVertexAttribArray(loc);
      rl.vertexAttribPointer(loc, a[1], rl.FLOAT, false, 24, a[2]);
    });
    rl.enable(rl.BLEND);
    rl.blendFunc(rl.ONE, rl.ONE);
  }

  function drawRoom() {
    if (!fleck) return;
    var x = tilted ? tiltX : mouse ? mouse[0] / innerWidth * 2 - 1 : 0, y = tilted ? tiltY : mouse ? mouse[1] / innerHeight * 2 - 1 : 0;
    drawRoom.x = (drawRoom.x || 0) + (x - (drawRoom.x || 0)) * 0.05;
    drawRoom.y = (drawRoom.y || 0) + (y - (drawRoom.y || 0)) * 0.05;
    rl.viewport(0, 0, room.width, room.height);
    rl.clearColor(0, 0, 0, 0);
    rl.clear(rl.COLOR_BUFFER_BIT);
    rl.uniform1f(fleck.u.t, clock);
    rl.uniform1f(fleck.u.aspect, room.width / room.height);
    rl.uniform1f(fleck.u.power, 0.85);
    rl.uniform2f(fleck.u.lean, drawRoom.x, -drawRoom.y);
    rl.drawArrays(rl.TRIANGLES, 0, FLECKS * 6);
  }

  /* ---------- The light switch in the house rules ---------- */

  var lights = { level: 1, off: true };             // starts dark; must match index.html
  var toggle = document.getElementById('lights'), rules = document.getElementById('rules');
  toggle.addEventListener('click', function () {
    lights.off = !lights.off;
    toggle.setAttribute('aria-checked', String(!lights.off));
    rules.classList.toggle('dark', lights.off);
    if (paused) { lights.level = lights.off ? 1 : 0; draw(0); }
  });

  /* ---------- Sizing and loop ---------- */

  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1), W = 1, H = 1;
    slots.forEach(function (s) {
      s.canvas.width = Math.round(s.canvas.clientWidth * dpr);
      s.canvas.height = Math.round(s.canvas.clientHeight * dpr);
      W = Math.max(W, s.canvas.width); H = Math.max(H, s.canvas.height);
    });
    board.width = W; board.height = H;
    room.width = Math.round(innerWidth * Math.min(1.5, dpr));
    room.height = Math.round(innerHeight * Math.min(1.5, dpr));
    draw(0);
  }

  var title = document.querySelector('.hero h1');

  function draw(dt) {
    drawRoom();
    // The foil on the big lettering slides with the light.
    if (scrollY < innerHeight) title.style.setProperty('--shine', (50 + 32 * Math.sin(clock * 0.16) + 24 * (drawRoom.x || 0)).toFixed(2) + '%');
    if (paint) slots.forEach(function (s) { drawSlot(s, dt); });
  }

  var before = 0;
  function frame(now) {
    if (paused) return;
    var dt = Math.min(0.05, Math.max(0.001, (now - before) / 1000));
    before = now;
    clock += dt;
    lights.level += ((lights.off ? 1 : 0) - lights.level) * Math.min(1, dt * 4);
    draw(dt);
    requestAnimationFrame(frame);
  }

  var button = document.getElementById('motion');
  function label() {
    button.classList.toggle('paused', paused);
    button.setAttribute('aria-label', paused ? 'Play motion' : 'Pause motion');
    button.title = paused ? 'Play motion' : 'Pause motion';
  }
  button.addEventListener('click', function () {
    paused = !paused;
    label();
    if (!paused) { before = performance.now(); requestAnimationFrame(frame); }
  });
  window.addEventListener('scroll', function () { if (paused) draw(0); }, { passive: true });
  window.addEventListener('resize', resize);
  board.addEventListener('webglcontextlost', function () { paint = null; root.classList.add('flat'); });

  function start() {
    if (paint) {
      ['pos', 'nrm', 'shard', 'tint'].forEach(function (n) {
        paint[n] = gl.getAttribLocation(paint.id, n);
        gl.enableVertexAttribArray(paint[n]);
      });
      gl.useProgram(paint.id);
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
    } else root.classList.add('flat');            // no 3D here: the page shows the photo instead
    setSlots();
    label();
    resize();
    if (!paused) requestAnimationFrame(frame);
  }
  if (root.dataset.content === 'ready') start();
  else document.addEventListener('content-ready', start);
})();

// The moving background, the holographic mushroom and the squiggle around the photo.
(function () {
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var paused = reduced;
  var clock = 14;                               // starts mid-swirl so a still frame looks good too
  var light = { x: 0.15, y: -0.2 }, aim = { x: 0.15, y: -0.2 };

  window.addEventListener('pointermove', function (e) {
    aim.x = e.clientX / innerWidth * 2 - 1;
    aim.y = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });

  // On phones that allow it, tilting the phone tilts the light.
  window.addEventListener('deviceorientation', function (e) {
    if (e.gamma === null || e.beta === null) return;
    aim.x = Math.max(-1, Math.min(1, e.gamma / 35));
    aim.y = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
  });

  /* ---------- Background: concert-poster ripples ---------- */

  var waves = document.getElementById('waves');
  var gl = waves.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  var uni = {}, wavesReady = false;

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 size; uniform float t; uniform float dim; uniform float scroll; uniform vec2 light;',
    'vec3 spectrum(float x){ return .5+.5*cos(6.28318*(x+vec3(.0,.36,.66))); }',
    'void main(){',
    '  vec2 p=(gl_FragCoord.xy-.5*size)/min(size.x,size.y);',
    '  p.y-=.08+scroll*.35;',
    '  vec2 q=p;',
    '  for(int i=1;i<5;i++){',
    '    float f=float(i);',
    '    q+=vec2(sin(q.y*2.3*f+t*.11+f*1.7),cos(q.x*2.1*f-t*.09+f*2.3))*(.17/f);',
    '  }',
    '  float d=length(q)*5.5-t*.10;',
    '  float band=floor(d), f=fract(d);',
    '  float edge=smoothstep(.0,.05,f)*smoothstep(1.,.95,f);',
    '  float hue=band*.17+q.x/(length(q)+.25)*.16+light.x*.10+t*.008;',
    '  vec3 fill=spectrum(hue)*mix(.07,.30,f*f);',
    '  vec3 line=spectrum(hue+.12)*.75;',
    '  vec3 c=mix(line,fill,edge);',
    '  c*=1.-.45*smoothstep(.35,1.25,length(p));',
    '  c=mix(vec3(.055,.027,.035),c,dim);',
    '  gl_FragColor=vec4(c,1.);',
    '}'
  ].join('\n');

  function startWaves() {
    if (!gl) return;
    function compile(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;   // CSS background shows instead
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
    ['size', 't', 'dim', 'scroll', 'light'].forEach(function (n) { uni[n] = gl.getUniformLocation(prog, n); });
    wavesReady = true;
    waves.classList.add('on');
  }

  function drawWaves() {
    if (!wavesReady) return;
    var past = Math.min(1, scrollY / (innerHeight * 0.9));
    gl.viewport(0, 0, waves.width, waves.height);
    gl.uniform2f(uni.size, waves.width, waves.height);
    gl.uniform1f(uni.t, clock);
    gl.uniform1f(uni.dim, 1 - 0.6 * past);      // calm down behind the reading parts
    gl.uniform1f(uni.scroll, Math.min(2, scrollY / innerHeight));
    gl.uniform2f(uni.light, light.x, light.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- Mushroom: shards like the ones on the chocolate ---------- */

  var cap = document.getElementById('cap');
  var ctx = cap.getContext('2d');
  var STOPS = [[58, 104, 255], [48, 205, 255], [70, 255, 160], [226, 255, 84], [255, 178, 48], [255, 92, 84], [255, 78, 196], [138, 88, 255]];
  var facets = [], stem = [], skirt = [], spots = [], capW = 0, capH = 0, unit = 1;

  function color(t) {
    t = (t - Math.floor(t)) * STOPS.length;
    var i = Math.floor(t), f = t - i, a = STOPS[i % STOPS.length], b = STOPS[(i + 1) % STOPS.length];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function rgb(c, k) { return 'rgb(' + (c[0] * k | 0) + ',' + (c[1] * k | 0) + ',' + (c[2] * k | 0) + ')'; }

  function buildCap() {
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var rings = [0, 0.2, 0.42, 0.68, 0.96, 1.35], spokes = 22, pts = [];
    rings.forEach(function (r, i) {
      pts[i] = [];
      for (var s = 0; s < spokes; s++) {
        var a = (s + (i % 2) * 0.5 + (rnd() - 0.5) * 0.55) / spokes * Math.PI * 2;
        var rr = i ? r + (rnd() - 0.5) * 0.13 : 0;
        pts[i][s] = [Math.cos(a) * rr, Math.sin(a) * rr - 0.42];
      }
    });
    function add(a, b, c, list) {
      (list || facets).push({ p: [a, b, c], grain: rnd() * Math.PI * 2, phase: rnd(), film: rnd() < 0.86, tone: 0.75 + rnd() * 0.5 });
    }
    for (var i = 0; i < rings.length - 1; i++) for (var s = 0; s < spokes; s++) {
      var n = (s + 1) % spokes;
      add(pts[i][s], pts[i + 1][s], pts[i + 1][n]);
      if (i) add(pts[i][s], pts[i][n], pts[i + 1][n]);
    }
    // Stem: the same shards on a loose grid
    var rows = 10, cols = 6, grid = [];
    for (var y = 0; y <= rows; y++) {
      grid[y] = [];
      for (var x = 0; x <= cols; x++) {
        grid[y][x] = [(x / cols - 0.5) * 0.8 + (rnd() - 0.5) * 0.09, -0.06 + y / rows * 1.26 + (rnd() - 0.5) * 0.08];
      }
    }
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) {
      var A = grid[y][x], B = grid[y][x + 1], C = grid[y + 1][x], D = grid[y + 1][x + 1];
      if ((x + y) % 2) { add(A, B, C, stem); add(B, D, C, stem); } else { add(A, B, D, stem); add(A, D, C, stem); }
    }
    // Frilly ring around the stem
    var pleats = 13;
    for (x = 0; x < pleats; x++) {
      var l = x / pleats * 2 - 1, r = (x + 1) / pleats * 2 - 1, m = (l + r) / 2;
      var top = function (u) { return [u * 0.165, 0.25 + 0.03 * Math.sqrt(1 - u * u)]; };
      var hem = function (u, drop) { return [u * 0.33, 0.40 + 0.075 * Math.sqrt(1 - u * u) + drop]; };
      add(top(l), top(r), hem(m, 0.035), skirt);
      add(top(l), hem(l, 0), hem(m, 0.035), skirt);
      add(top(r), hem(r, 0), hem(m, 0.035), skirt);
    }
    spots = [
      [-0.05, -0.74, 0.150, 0.105], [0.42, -0.60, 0.115, 0.105], [-0.50, -0.55, 0.125, 0.115],
      [0.10, -0.40, 0.095, 0.085], [-0.24, -0.27, 0.070, 0.060], [0.73, -0.28, 0.075, 0.095],
      [-0.80, -0.22, 0.060, 0.085], [0.42, -0.25, 0.055, 0.050]
    ];
  }

  function capPath() {
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.bezierCurveTo(-1.02, -0.60, -0.55, -0.96, 0, -0.96);
    ctx.bezierCurveTo(0.55, -0.96, 1.02, -0.60, 1, 0);
    ctx.bezierCurveTo(0.75, -0.13, 0.35, -0.17, 0, -0.17);
    ctx.bezierCurveTo(-0.35, -0.17, -0.75, -0.13, -1, 0);
    ctx.closePath();
  }

  function stemPath() {
    ctx.beginPath();
    ctx.moveTo(-0.17, -0.01);
    ctx.quadraticCurveTo(0, -0.05, 0.17, -0.01);
    ctx.bezierCurveTo(0.15, 0.38, 0.17, 0.62, 0.27, 0.90);
    ctx.bezierCurveTo(0.35, 1.13, 0.17, 1.17, 0, 1.17);
    ctx.bezierCurveTo(-0.17, 1.17, -0.35, 1.13, -0.27, 0.90);
    ctx.bezierCurveTo(-0.17, 0.62, -0.15, 0.38, -0.17, -0.01);
    ctx.closePath();
  }

  function drawFacet(f) {
    var drift = clock * 0.05, p = f.p, v = Math.cos(f.grain) * light.x + Math.sin(f.grain) * light.y;
    var glow = f.film ? 0.42 + 0.68 * Math.pow(0.5 + 0.5 * Math.sin((v * 0.9 + f.phase + drift) * Math.PI * 2), 1.1) : 0;
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[1][0], p[1][1]); ctx.lineTo(p[2][0], p[2][1]);
    ctx.closePath();
    if (glow) {
      // Hue follows position too, so neighbors relate the way real foil does.
      var h = p[1][0] * 0.32 + p[1][1] * 0.22 + v * 0.45 + f.phase * 0.22 + drift * 0.6;
      var grad = ctx.createLinearGradient(p[0][0], p[0][1], p[1][0], p[1][1]);
      grad.addColorStop(0, rgb(color(h), glow));
      grad.addColorStop(1, rgb(color(h + 0.16), glow * 0.8));
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = rgb([92, 48, 38], f.tone);
    }
    ctx.fill();
    ctx.lineWidth = 0.004;
    ctx.strokeStyle = 'rgba(20,6,10,.55)';
    ctx.stroke();
  }

  function drawStem() {
    ctx.save();
    stemPath();
    ctx.clip();
    ctx.fillStyle = '#3a1c18';
    ctx.fillRect(-0.5, -0.1, 1, 1.4);
    stem.forEach(drawFacet);
    var side = ctx.createLinearGradient(-0.32, 0, 0.32, 0), c = 0.45 + light.x * 0.12;
    side.addColorStop(0, 'rgba(14,4,16,.8)');
    side.addColorStop(c - 0.15, 'rgba(14,4,16,0)');
    side.addColorStop(c, 'rgba(255,255,255,.14)');
    side.addColorStop(c + 0.15, 'rgba(14,4,16,0)');
    side.addColorStop(1, 'rgba(14,4,16,.8)');
    ctx.fillStyle = side;
    ctx.fillRect(-0.5, -0.1, 1, 1.4);
    function shadow(y0, y1, strength) {
      var s = ctx.createLinearGradient(0, y0, 0, y1);
      s.addColorStop(0, 'rgba(14,4,16,' + strength + ')');
      s.addColorStop(1, 'rgba(14,4,16,0)');
      ctx.fillStyle = s;
      ctx.fillRect(-0.5, y0, 1, y1 - y0);
    }
    shadow(-0.06, 0.26, 0.85);                  // under the cap
    shadow(0.42, 0.62, 0.7);                    // under the ring
    ctx.restore();
    skirt.forEach(drawFacet);
  }

  function drawCap() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, capW, capH);
    ctx.setTransform(unit, 0, 0, unit, capW / 2, unit * 1.0);
    var drift = clock * 0.05;

    // Underside with gills
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, 1, 0.175, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#1c0c10';
    ctx.fill();
    ctx.clip();
    ctx.lineWidth = 0.007;
    for (var g = 0; g < 72; g++) {
      var a = g / 72 * Math.PI * 2;
      ctx.strokeStyle = rgb(color(g / 36 + drift + light.x * 0.3), 0.62);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 0.2, Math.sin(a) * 0.03);
      ctx.lineTo(Math.cos(a), Math.sin(a) * 0.175);
      ctx.stroke();
    }
    ctx.restore();

    drawStem();

    ctx.save();
    capPath();
    ctx.clip();
    ctx.fillStyle = '#3a1c18';
    ctx.fillRect(-1.1, -1.1, 2.2, 1.3);

    facets.forEach(drawFacet);

    // Pale spots, each its own little starburst
    spots.forEach(function (s, n) {
      ctx.save();
      ctx.translate(s[0], s[1]); ctx.rotate(s[0] * 0.7); ctx.scale(s[2], s[3]);
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fillStyle = '#fff1dc'; ctx.fill(); ctx.clip();
      for (var w = 0; w < 7; w++) {
        var a0 = (w * 2 + n * 0.6) / 14 * Math.PI * 2, tint = color(w / 7 + n * 0.13 + light.x * 0.4 + drift);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 1.1, a0, a0 + Math.PI / 7); ctx.closePath();
        ctx.fillStyle = 'rgba(' + (tint[0] | 0) + ',' + (tint[1] | 0) + ',' + (tint[2] | 0) + ',.38)';
        ctx.fill();
      }
      ctx.restore();
    });

    // Roundness
    var shade = ctx.createRadialGradient(light.x * 0.35 - 0.05, -0.72 + light.y * 0.1, 0.05, 0, -0.35, 1.08);
    shade.addColorStop(0, 'rgba(255,255,255,.22)');
    shade.addColorStop(0.35, 'rgba(255,255,255,0)');
    shade.addColorStop(0.72, 'rgba(14,4,16,.12)');
    shade.addColorStop(1, 'rgba(14,4,16,.72)');
    ctx.fillStyle = shade;
    ctx.fillRect(-1.1, -1.1, 2.2, 1.3);
    ctx.restore();
  }

  /* ---------- Squiggle around the photo ---------- */

  var photo = document.querySelector('.photo');
  var blob = document.querySelector('#squiggle path');
  var rings = Array.prototype.slice.call(document.querySelectorAll('.rings path'));

  // A circle with 11 waves in its edge, inside a 1 x 1 box.
  function squiggle(scale, turn, wave) {
    var d = '';
    for (var i = 0; i < 220; i++) {
      var a = i / 220 * Math.PI * 2;
      var r = scale * (0.464 + 0.027 * Math.sin(11 * a + wave) + 0.008 * Math.sin(3 * a - wave * 0.6));
      d += (i ? 'L' : 'M') + (0.5 + Math.cos(a + turn) * r).toFixed(4) + ' ' + (0.5 + Math.sin(a + turn) * r).toFixed(4);
    }
    return d + 'Z';
  }
  function drawPhoto() {
    var box = photo.getBoundingClientRect();
    if (box.bottom < -80 || box.top > innerHeight + 80) return;
    var turn = clock * 0.03, wave = clock * 0.7;
    blob.setAttribute('d', squiggle(1, turn, wave));
    rings.forEach(function (ring, i) {
      var c = color(i * 0.21 + clock * 0.04);
      ring.setAttribute('d', squiggle(1.045 + i * 0.045, turn, wave - (i + 1) * 0.55));
      ring.setAttribute('stroke', rgb(c, 1 - i * 0.2));
    });
  }

  /* ---------- Sizing and loop ---------- */

  // Other files (logo.js) add their drawing here so everything shares one clock and one pause button.
  var layers = [];
  window.RaveFx = {
    add: function (layer) { layers.push(layer); resize(); }
  };

  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var box = cap.getBoundingClientRect();
    capW = cap.width = Math.round(box.width * dpr);
    capH = cap.height = Math.round(box.height * dpr);
    unit = capW / 2.04;
    layers.forEach(function (l) { l.resize(); });
    waves.width = Math.round(innerWidth * 0.75);
    waves.height = Math.round(innerHeight * 0.75);
    draw();
  }

  function draw() {
    drawWaves();
    if (cap.getBoundingClientRect().bottom > 0) drawCap();
    drawPhoto();
    layers.forEach(function (l) { l.draw({ clock: clock, light: light, color: color }); });
  }

  var before = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (paused) return;
    clock += dt;
    light.x += (aim.x - light.x) * Math.min(1, dt * 4);
    light.y += (aim.y - light.y) * Math.min(1, dt * 4);
    draw();
    requestAnimationFrame(frame);
  }

  var button = document.getElementById('motion');
  function label() {
    button.textContent = paused ? 'Play motion' : 'Pause motion';
  }
  button.removeAttribute('aria-pressed');
  button.addEventListener('click', function () {
    paused = !paused;
    label();
    if (!paused) { before = performance.now(); requestAnimationFrame(frame); }
  });
  window.addEventListener('scroll', function () { if (paused) draw(); }, { passive: true });
  window.addEventListener('resize', resize);

  label();
  startWaves();
  buildCap();
  resize();
  if (!paused) requestAnimationFrame(frame);
})();

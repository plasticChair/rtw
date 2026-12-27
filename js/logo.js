// Makes every letter of the logo sway, melt and change color on its own.
// The numbers in CUTS match images/logo.png. If you swap in a different logo
// under a different file name, it simply shows as a normal picture.
(function () {
  var FILE = 'logo.png', TEX_W = 1640, TEX_H = 334;
  // Slanted cuts between letters: x at y=62 and x at y=260, in logo.png pixels.
  var CUTS = [[-900, -900], [320, 267], [475, 418], [567, 549], [717, 646], [850, 815], [1022, 936],
              [1136, 1088], [1267, 1200], [1361, 1342], [1505, 1428], [2600, 2600]];
  var ECHOES = 3;

  var VERT = [
    'attribute vec2 a; varying vec2 p;',
    'uniform vec4 quad; uniform vec2 mid; uniform vec2 move; uniform vec2 turn; uniform vec4 view;',
    'void main(){',
    '  p=mix(quad.xy,quad.zw,a);',
    '  vec2 q=p-mid;',
    '  q=vec2(q.x*turn.x-q.y*turn.y,q.x*turn.y+q.y*turn.x)+mid+move;',
    '  vec2 c=(q-view.xy)/view.zw*2.-1.;',
    '  gl_Position=vec4(c.x,-c.y,0.,1.);',
    '}'
  ].join('\n');
  var FRAG = [
    'precision highp float; varying vec2 p;',
    'uniform sampler2D tex; uniform vec4 cut; uniform float t; uniform float n; uniform float lean; uniform vec4 echo;',
    'void main(){',
    '  vec2 q=p+4.5*vec2(sin(p.y*.036+t*2.+n),sin(p.x*.031-t*1.6+n*1.7));',
    '  float f=(q.y-62.)/198.;',
    '  float mask=smoothstep(-1.,1.,q.x-mix(cut.x,cut.y,f))*smoothstep(-1.,1.,mix(cut.z,cut.w,f)-q.x);',
    '  vec2 uv=q/vec2(1640.,334.);',
    '  if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) discard;',
    '  vec4 c=texture2D(tex,uv);',
    '  float al=c.a*mask;',
    '  if(echo.a>0.){ gl_FragColor=vec4(echo.rgb,1.)*al; return; }',
    '  float h=t*.7+n*.55+(q.y+q.x*.3)*.007+lean*1.2;',
    '  vec3 k=vec3(.57735); vec3 rgb=c.rgb/max(c.a,.001);',
    '  rgb=rgb*cos(h)+cross(k,rgb)*sin(h)+k*dot(k,rgb)*(1.-cos(h));',      // spin the hue
    '  rgb=clamp(rgb*1.12,0.,1.);',
    '  gl_FragColor=vec4(rgb,1.)*al;',
    '}'
  ].join('\n');

  function setup(h1, img) {
    var canvas = document.createElement('canvas');
    canvas.className = 'logo-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return;
    function shader(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      return s;
    }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;       // plain logo stays visible
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    var at = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
     [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (o) {
      gl.texParameteri(gl.TEXTURE_2D, o[0], o[1]);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    var u = {};
    ['quad', 'mid', 'move', 'turn', 'view', 'cut', 't', 'n', 'lean', 'echo'].forEach(function (n) {
      u[n] = gl.getUniformLocation(prog, n);
    });

    var letters = [];
    for (var i = 0; i < CUTS.length - 1; i++) {
      var l = CUTS[i], r = CUTS[i + 1];
      var x0 = Math.max(0, Math.min(l[0], l[1])) - 12, x1 = Math.min(TEX_W, Math.max(r[0], r[1]) + 60);
      letters.push({
        cut: [l[0], l[1], r[0], r[1]], quad: [x0, -8, x1, TEX_H + 8], swell: 0,
        mid: [(Math.max(20, (l[0] + l[1]) / 2) + Math.min(1620, (r[0] + r[1]) / 2)) / 2, 160]
      });
    }

    var stacked = false, W = TEX_W, H = TEX_H, M = 60, mouse = null;
    window.addEventListener('pointermove', function (e) { mouse = [e.clientX, e.clientY]; }, { passive: true });

    function resize() {
      stacked = window.matchMedia('(max-width: 820px)').matches;     // phones: RAVE over TREATS
      W = stacked ? 855 : TEX_W; H = stacked ? 540 : TEX_H; M = stacked ? 45 : 60;
      h1.style.aspectRatio = W + ' / ' + H;
      canvas.style.left = -M / W * 100 + '%';  canvas.style.width = (W + 2 * M) / W * 100 + '%';
      canvas.style.top = -M / H * 100 + '%';   canvas.style.height = (H + 2 * M) / H * 100 + '%';
      var box = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
    }

    function draw(fx) {
      var box = canvas.getBoundingClientRect();
      if (box.bottom < 0) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(u.view, -M, -M, W + 2 * M, H + 2 * M);
      gl.uniform1f(u.lean, fx.light.x);

      for (var k = ECHOES; k >= 0; k--) {
        var t = fx.clock - k * 0.17;
        gl.uniform1f(u.t, t);
        letters.forEach(function (L, i) {
          var dx = 0, dy = 0;
          if (stacked && i > 4) { dx = -810; dy = 245; }
          if (!k) {
            // Letters puff up as the pointer gets close.
            var near = 0;
            if (mouse) {
              var mx = (mouse[0] - box.left) / box.width * (W + 2 * M) - M - dx - L.mid[0];
              var my = (mouse[1] - box.top) / box.height * (H + 2 * M) - M - dy - L.mid[1];
              near = Math.exp(-(mx * mx + my * my) / 22000);
            }
            L.swell += (near - L.swell) * 0.12;
          }
          var angle = Math.sin(t * 1.1 + i * 0.9) * 0.045;
          var size = (1 + 0.03 * Math.sin(t * 1.3 + i * 1.3) + 0.13 * L.swell) * (1 + 0.05 * k);
          var c = fx.color(i * 0.09 + k * 0.17 + t * 0.09), dim = [1, 0.95, 0.62, 0.34][k] / 255;
          gl.uniform4f(u.echo, c[0] * dim, c[1] * dim, c[2] * dim, k ? 1 : 0);
          gl.uniform1f(u.n, i);
          gl.uniform4fv(u.quad, L.quad);
          gl.uniform4fv(u.cut, L.cut);
          gl.uniform2fv(u.mid, L.mid);
          gl.uniform2f(u.move, dx, dy + Math.sin(t * 1.6 + i * 0.75) * 8 + k * 6);
          gl.uniform2f(u.turn, Math.cos(angle) * size, Math.sin(angle) * size);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });
      }
    }

    h1.classList.add('logo');
    h1.appendChild(canvas);
    canvas.addEventListener('webglcontextlost', function () { h1.classList.remove('logo'); canvas.remove(); });
    window.RaveFx.add({ resize: resize, draw: draw });
  }

  function start() {
    var img = document.querySelector('.hero h1 img');
    if (!img || img.getAttribute('src').split('/').pop() !== FILE) return;
    img.loading = 'eager';
    var h1 = img.closest('h1');
    img.decode().then(function () { setup(h1, img); }).catch(function () {});
  }
  if (document.documentElement.dataset.content === 'ready') start();
  else document.addEventListener('content-ready', start);
})();

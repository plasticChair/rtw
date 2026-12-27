// Builds the 3D shapes: the chocolate bar, the flavor fruits and the Rave Treats gem.
// Every shape is a flat list of triangles. stage.js lights and draws them.
(function () {
  var STRIDE = 14;                                // position 3, normal 3, shard 4, tint 4

  function random(seed) {
    return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  }
  function tone(hex, k) {
    k = k === undefined ? 1 : k;
    return [1, 3, 5].map(function (i) { return Math.pow(parseInt(hex.substr(i, 2), 16) / 255, 2.2) * k; });
  }
  function mix(a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function unit(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }

  // look: { tint, gloss, film (0-1 hologram), grain (angle), ao (0-1 shade), out (point the face should look away from),
  //         part (which of the bar's five pieces it belongs to, 2 at the top to -2 at the bottom) }
  function tri(list, a, b, c, look, normals, aos) {
    var n = unit(cross(sub(b, a), sub(c, a)));
    if (look.out && dot(n, sub(a, look.out)) < 0) n = mul(n, -1);
    [a, b, c].forEach(function (p, i) {
      var q = normals ? normals[i] : n;
      list.push(p[0], p[1], p[2], q[0], q[1], q[2], look.grain || 0, look.part || 0, look.film || 0,
                aos ? aos[i] : (look.ao === undefined ? 1 : look.ao),
                look.tint[0], look.tint[1], look.tint[2], look.gloss === undefined ? 0.4 : look.gloss);
    });
  }

  /* ---------- Chocolate ---------- */

  function outline(cx, cy, hw, hh, r) {
    var pts = [];
    [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(function (c) {
      for (var i = 0; i <= 4; i++) {
        var a = (c[2] + i * 22.5) * Math.PI / 180, x = Math.cos(a), y = Math.sin(a);
        pts.push([cx + c[0] * (hw - r) + x * r, cy + c[1] * (hh - r) + y * r, x, y]);
      }
    });
    return pts;
  }

  // A block with sloped sides and a softly rounded top edge. Returns the outline of its flat top.
  function block(list, o) {
    var slope = o.slope * Math.PI / 180, r = o.round, height = o.z1 - o.z0;
    var top = r * Math.cos(slope) + (height - r + r * Math.sin(slope)) * Math.tan(slope);
    var steps = [{ d: 0, z: o.z0, a: slope, ao: o.ao0 }];
    for (var i = 0; i <= 5; i++) {
      var a = slope + (Math.PI / 2 - slope) * i / 5;
      steps.push({ d: top - r * Math.cos(a), z: o.z1 - r + r * Math.sin(a), a: a, ao: o.ao1 });
    }
    var loops = steps.map(function (s) {
      return outline(o.x, o.y, o.hw - s.d, o.hh - s.d, Math.max(0.004, o.corner - s.d)).map(function (p) {
        return { p: [p[0], p[1], s.z], n: [p[2] * Math.cos(s.a), p[3] * Math.cos(s.a), Math.sin(s.a)], ao: s.ao };
      });
    });
    var look = { tint: o.tint, gloss: o.gloss, part: o.part };
    for (i = 0; i < loops.length - 1; i++) loops[i].forEach(function (a, j) {
      var k = (j + 1) % loops[i].length, b = loops[i][k], c = loops[i + 1][j], d = loops[i + 1][k];
      tri(list, a.p, b.p, c.p, look, [a.n, b.n, c.n], [a.ao, b.ao, c.ao]);
      tri(list, b.p, d.p, c.p, look, [b.n, d.n, c.n], [b.ao, d.ao, c.ao]);
    });
    return loops[loops.length - 1].map(function (v) { return v.p; });
  }

  function clip(poly, edge) {                     // keep the part of poly inside a convex, counter-clockwise edge
    for (var i = 0; i < edge.length && poly.length; i++) {
      var a = edge[i], b = edge[(i + 1) % edge.length], out = [];
      var side = function (p) { return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); };
      for (var j = 0; j < poly.length; j++) {
        var p = poly[j], q = poly[(j + 1) % poly.length], sp = side(p), sq = side(q);
        if (sp >= 0) out.push(p);
        if (sp * sq < 0) { var t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
      }
      poly = out;
    }
    return poly;
  }

  // The kaleidoscope pattern: long shards bursting from a point, as on the real bars.
  function shards(list, edge, z, cx, cy, spokes, rnd, tint, part, cover) {
    var rings = [0, 0.1, 0.23, 0.42, 0.7, 1.15], pts = rings.map(function (r, i) {
      var row = [];
      for (var s = 0; s < spokes; s++) {
        var a = (s + (i % 2) * 0.5 + (rnd() - 0.5) * 0.6) / spokes * Math.PI * 2;
        var d = i ? r * (1 + (rnd() - 0.5) * 0.48) : 0;
        row.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]);
      }
      return row;
    });
    function add(a, b, c) {
      var film = rnd() < (cover || 0.6) ? 0.55 + rnd() * 0.45 : 0, grain = rnd() * Math.PI;
      var poly = clip([a, b, c], edge);
      for (var i = 1; i < poly.length - 1; i++) {
        tri(list, [poly[0][0], poly[0][1], z], [poly[i][0], poly[i][1], z], [poly[i + 1][0], poly[i + 1][1], z],
            { tint: tint, gloss: 0.55, film: film, grain: grain, part: part }, [[0, 0, 1], [0, 0, 1], [0, 0, 1]]);
      }
    }
    for (var i = 0; i < rings.length - 1; i++) for (var s = 0; s < spokes; s++) {
      // Every second ring is offset by half a step, so the outer point that sits between two inner ones alternates.
      var n = (s + 1) % spokes, between = i % 2 ? n : s, before = i % 2 ? s : (s + spokes - 1) % spokes;
      if (i) add(pts[i][s], pts[i + 1][between], pts[i][n]);
      add(pts[i][s], pts[i + 1][before], pts[i + 1][between]);
    }
  }

  // Five pieces that touch along the grooves, so the bar can snap apart in the house rules.
  function bar() {
    var list = [], rnd = random(29), tint = tone('#5f3d28');
    var bursts = [[0.12, 0.05, 11], [-0.02, 0.0, 15], [0.08, -0.17, 12], [-0.16, 0.03, 9], [-0.2, -0.1, 11]];
    var cuts = [1.25, 0.723, 0.241, -0.241, -0.723, -1.25];
    for (var i = 0; i < 5; i++) {
      var part = 2 - i, y = part * 0.482, middle = (cuts[i] + cuts[i + 1]) / 2, half = (cuts[i] - cuts[i + 1]) / 2;
      var flat = block(list, { x: 0, y: middle, hw: 0.5, hh: half, corner: 0.02, z0: -0.14, z1: 0, slope: 2, round: 0.016, ao0: 0.6, ao1: 0.85, tint: tint, gloss: 0.45, part: part });
      for (var j = 1; j < flat.length - 1; j++) tri(list, flat[0], flat[j], flat[j + 1], { tint: tint, gloss: 0.4, ao: 0.42, out: [0, 0, -9], part: part });
      var top = block(list, { x: 0, y: y, hw: 0.452, hh: 0.222, corner: 0.02, z0: 0, z1: 0.1, slope: 12, round: 0.014, ao0: 0.2, ao1: 1, tint: tint, gloss: 0.55, part: part });
      shards(list, top, 0.1, bursts[i][0], y + bursts[i][1], bursts[i][2], rnd, tint, part);
    }
    return list;
  }

  // A flat sheet of the same pattern, for the foil lettering and the first piece of "Good to know".
  function sheet(tint, cover, seed) {
    var list = [], rnd = random(seed), cells = 13, edges = [];
    var back = [[-9, -2, -0.01], [9, -2, -0.01], [9, 2, -0.01], [-9, 2, -0.01]], plain = { tint: tint, gloss: 0.5, film: cover === 1 ? 0.6 : 0, grain: 1.1 };
    tri(list, back[0], back[1], back[2], plain);
    tri(list, back[0], back[2], back[3], plain);
    for (var i = 0; i <= cells; i++) edges.push([-6.5 + i + (rnd() - 0.5) * 0.5, -6.5 + i + (rnd() - 0.5) * 0.5]);
    for (i = 0; i < cells; i++) {
      var l = edges[i], r = edges[i + 1];
      shards(list, [[l[0], -1.3], [r[0], -1.3], [r[1], 1.3], [l[1], 1.3]], 0,
             (l[0] + r[0]) / 2 + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.9, 9 + Math.floor(rnd() * 5), rnd, tint, 0, cover);
    }
    return list;
  }

  /* ---------- The gem: the diamond from the logo ---------- */

  function gem() {
    var list = [], rnd = random(7), tint = tone('#4a2630');
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (c) {
      var x = c[0] * 0.44, y = c[1] * 0.44, h = 0.4;
      var rim = [[x - h, y - h, 0.16], [x + h, y - h, 0.16], [x + h, y + h, 0.16], [x - h, y + h, 0.16]], tip = [x, y, 0.5];
      rim.forEach(function (a, i) {
        var b = rim[(i + 1) % 4], a0 = [a[0], a[1], -0.16], b0 = [b[0], b[1], -0.16], inside = [x, y, -0.4];
        tri(list, a, b, a0, { tint: tint, ao: 0.6, film: 0.4, grain: 0.3, out: inside });
        tri(list, b, b0, a0, { tint: tint, ao: 0.4, film: 0.4, grain: 0.3, out: inside });
        // Each face breaks into three shards that meet at the tip.
        var u = mix(a, b, 0.3 + rnd() * 0.1), v = mix(a, b, 0.62 + rnd() * 0.1), bow = mix(mix(u, v, 0.5), tip, 0.45);
        bow[2] -= 0.03;
        [[a, u, tip], [u, bow, tip], [bow, v, tip], [u, v, bow], [v, b, tip]].forEach(function (t) {
          tri(list, t[0], t[1], t[2], { tint: tint, gloss: 0.95, film: 0.75 + rnd() * 0.25, grain: rnd() * Math.PI, out: inside });
        });
      });
    });
    return list;
  }

  /* ---------- Fruit ---------- */

  function sphere(levels) {
    var g = (1 + Math.sqrt(5)) / 2, pts = [], level = [], seen = {};
    [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]]
      .forEach(function (p) { pts.push(unit(p)); level.push(0); });
    var faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
                 [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (var l = 1; l <= levels; l++) {
      var next = [];
      var half = function (a, b) {
        var key = Math.min(a, b) + '_' + Math.max(a, b);
        if (seen[key] === undefined) { seen[key] = pts.length; pts.push(unit(mix(pts[a], pts[b], 0.5))); level.push(l); }
        return seen[key];
      };
      faces.forEach(function (f) {
        var a = half(f[0], f[1]), b = half(f[1], f[2]), c = half(f[2], f[0]);
        next.push([f[0], a, c], [f[1], b, a], [f[2], c, b], [a, b, c]);
      });
      faces = next;
    }
    return { pts: pts, level: level, faces: faces };
  }

  function leaf(list, from, along, up, length, width, curl, tint, rnd) {
    var side = unit(cross(along, up)), n = 6, rows = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, w = width * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.9), bend = curl * t * t;
      var mid = [0, 1, 2].map(function (k) { return from[k] + along[k] * length * t + up[k] * bend; });
      var lift = mul(up, w * 0.35);
      rows.push([mid, [0, 1, 2].map(function (k) { return mid[k] + side[k] * w + lift[k]; }),
                 [0, 1, 2].map(function (k) { return mid[k] - side[k] * w + lift[k]; })]);
    }
    for (i = 0; i < n; i++) [1, 2].forEach(function (s) {
      var look = { tint: mul(tint, 0.75 + rnd() * 0.5), gloss: 0.6, film: rnd() < 0.25 ? 0.3 : 0, grain: rnd() * 3 };
      tri(list, rows[i][0], rows[i + 1][0], rows[i + 1][s], look);
      tri(list, rows[i][0], rows[i + 1][s], rows[i][s], look);
    });
  }

  // Rings stacked along y, joined by triangles. shape(t) gives [radius, y].
  function lathe(list, sides, rows, shape, jitter, rnd, look, bend) {
    var grid = [];
    for (var i = 0; i <= rows; i++) {
      grid[i] = [];
      for (var s = 0; s < sides; s++) {
        var p = shape(i / rows), a = (s + (i % 2) * 0.5) / sides * Math.PI * 2, r = p[0] * (1 + (rnd() - 0.5) * jitter);
        var v = [Math.cos(a) * r, p[1] + (i && i < rows ? (rnd() - 0.5) * jitter * 0.25 : 0), Math.sin(a) * r];
        grid[i][s] = bend ? bend(v) : v;
      }
    }
    for (i = 0; i < rows; i++) for (s = 0; s < sides; s++) {
      var n = (s + 1) % sides, odd = i % 2, y = shape((i + 0.5) / rows)[1];
      var hub = bend ? bend([0, y, 0]) : [0, y, 0];
      var A = grid[i][s], B = grid[i][n], C = grid[i + 1][s], D = grid[i + 1][n];
      [odd ? [A, B, D] : [A, B, C], odd ? [A, D, C] : [B, D, C]].forEach(function (t) {
        var l = look(i / rows, t); l.out = hub;
        tri(list, t[0], t[1], t[2], l);
      });
    }
    return grid;
  }

  function lychee() {
    var list = [], rnd = random(41), ball = sphere(3), peel = unit([0.5, -0.42, 0.95]);
    var size = ball.pts.map(function (p, i) { return ball.level[i] < 3 ? 1.045 + rnd() * 0.035 : 0.965; });
    var rag = ball.pts.map(function () { return (rnd() - 0.5) * 0.17; });
    var red = tone('#c42a45'), pink = tone('#ee7f86'), lime = tone('#c9a05a'), edges = {};
    ball.faces.forEach(function (f) {
      var mid = unit(mix(mix(ball.pts[f[0]], ball.pts[f[1]], 0.5), ball.pts[f[2]], 1 / 3));
      if (dot(mid, peel) + rag[f[0]] > 0.56) return;
      var tint = mul(mix(mix(red, pink, rnd() * 0.45), lime, Math.max(0, mid[1] - 0.55) * 1.3), 0.7 + rnd() * 0.55);
      var p = f.map(function (i) { return mul(ball.pts[i], size[i]); });
      tri(list, p[0], p[1], p[2], { tint: tint, gloss: 0.55, film: rnd() < 0.24 ? 0.4 : 0, grain: rnd() * 3, out: [0, 0, 0] });
      [[0, 1], [1, 2], [2, 0]].forEach(function (e) {
        var a = f[e[0]], b = f[e[1]], key = Math.min(a, b) + '_' + Math.max(a, b);
        edges[key] = edges[key] ? 0 : [a, b];
      });
    });
    Object.keys(edges).forEach(function (k) {       // the torn edge of the peel
      if (!edges[k]) return;
      var a = edges[k][0], b = edges[k][1], A = mul(ball.pts[a], size[a]), B = mul(ball.pts[b], size[b]);
      var look = { tint: tone('#f6c9c4'), gloss: 0.2, out: mul(peel, -1) };
      tri(list, A, B, mul(ball.pts[a], 0.86), look);
      tri(list, B, mul(ball.pts[b], 0.86), mul(ball.pts[a], 0.86), look);
    });
    var white = tone('#eadfe6');
    ball.faces.forEach(function (f) {
      var n = f.map(function (i) { return ball.pts[i]; });
      var near = f.map(function (i) { return 0.45 + 0.55 * Math.min(1, Math.max(0, (dot(ball.pts[i], peel) - 0.5) * 3)); });
      tri(list, mul(n[0], 0.9), mul(n[1], 0.9), mul(n[2], 0.9), { tint: white, gloss: 1, film: 0.13, grain: 0.6 }, n, near);
    });
    lathe(list, 6, 3, function (t) { return [0.05 - t * 0.012, 0.95 + t * 0.4]; }, 0.2, rnd, function () { return { tint: tone('#6b4a35'), gloss: 0.2 }; });
    leaf(list, [0, 1.12, 0], unit([-0.9, 0.5, 0.35]), unit([0.4, 0.9, 0.1]), 1.0, 0.22, -0.28, tone('#2f7a4f'), rnd);
    return list;
  }

  function ube() {
    var list = [], rnd = random(17), skin = tone('#6d4350'), dark = tone('#3f2233'), flesh = tone('#7a2fd0'), pale = tone('#c79bf2');
    function cut(cx, cy, cz, r, turn, squash) {       // a slice face, looking along +z before turning
      var spokes = 13, rings = [0, 0.36, 0.7, 0.9, 1], rows = rings.map(function (q, i) {
        var row = [];
        for (var s = 0; s < spokes; s++) {
          var a = (s + (i % 2 && i < 3 ? 0.5 : 0) + (i && i < 3 ? (rnd() - 0.5) * 0.6 : 0)) / spokes * Math.PI * 2;
          var d = r * q * (i && i < 3 ? 1 + (rnd() - 0.5) * 0.25 : 1);
          row.push(turn([cx + Math.cos(a) * d, cy + Math.sin(a) * d * squash, cz]));
        }
        return row;
      });
      var back = turn([cx, cy, cz - 1]);
      for (var i = 0; i < rings.length - 1; i++) for (var s = 0; s < spokes; s++) {
        var n = (s + 1) % spokes;
        [[rows[i][s], rows[i + 1][s], rows[i + 1][n]], [rows[i][s], rows[i + 1][n], rows[i][n]]].forEach(function (t, k) {
          if (!i && k) return;
          var tint = i === 3 ? skin : i === 2 ? mix(flesh, pale, 0.42) : mul(mix(flesh, pale, rnd() * 0.3), 0.75 + rnd() * 0.6);
          tri(list, t[0], t[1], t[2], { tint: tint, gloss: 0.6, film: i < 2 && rnd() < 0.55 ? 0.5 : 0, grain: rnd() * 3, out: back });
        });
      }
    }
    // The yam, with its end cut off to show the color
    var ry = -0.62, c = Math.cos(ry), s0 = Math.sin(ry);
    var turn = function (p) {
      var z = p[2] * c + p[0] * s0, x = p[0] * c - p[2] * s0;
      return [x - 0.16, p[1] + 0.22, z];
    };
    lathe(list, 13, 11, function (t) {
      return [0.66 * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.6) * (1 + 0.1 * Math.sin(t * 9)) + 0.001, 0.75 - t * 2.3];
    }, 0.16, rnd, function () {
      return { tint: mul(mix(skin, dark, rnd()), 0.8 + rnd() * 0.7), gloss: 0.3, film: rnd() < 0.2 ? 0.35 : 0, grain: rnd() * 3 };
    }, function (p) { return turn([p[0], p[2] + 0.1 * Math.sin(p[1] * 2.4), p[1]]); });
    cut(0, 0.1 * Math.sin(0.75 * 2.4), 0.75, 0.665, turn, 1);
    // A slice leaning in front
    var tilt = -0.42, tc = Math.cos(tilt), ts = Math.sin(tilt), yaw = 0.35, yc = Math.cos(yaw), ys = Math.sin(yaw);
    var lean = function (p) {
      var y = p[1] * tc - p[2] * ts, z = p[1] * ts + p[2] * tc;
      return [p[0] * yc + z * ys - 0.52, y - 0.62, -p[0] * ys + z * yc + 0.95];
    };
    lathe(list, 13, 1, function (t) { return [0.52, t * -0.17]; }, 0, rnd, function () {
      return { tint: mul(mix(skin, dark, rnd()), 1 + rnd() * 0.5), gloss: 0.3 };
    }, function (p) { return lean([p[0], p[2], p[1]]); });
    cut(0, 0, 0, 0.525, lean, 1);
    return list;
  }

  function strawberry() {
    var list = [], rnd = random(23), red = tone('#d3203a'), deep = tone('#94102e'), blush = tone('#f2604f');
    var shape = function (t) {
      var r = t < 0.22 ? 0.8 * Math.pow(Math.sin(t / 0.22 * Math.PI / 2), 0.7) : 0.8 * Math.pow(Math.cos((t - 0.22) / 0.78 * Math.PI / 2), 0.72);
      return [Math.max(0.004, r), 0.72 - 1.72 * (1 - Math.pow(1 - t, 1.12))];
    };
    lathe(list, 18, 10, shape, 0.05, rnd, function (t) {
      return { tint: mul(mix(mix(blush, red, Math.min(1, 0.62 + t * 3)), deep, rnd() * 0.6), 0.8 + rnd() * 0.45), gloss: 0.75, film: rnd() < 0.24 ? 0.42 : 0, grain: rnd() * 3 };
    });
    for (var i = 1; i < 9; i++) for (var s = 0; s < 14; s += 2) {      // seeds
      var t = (i + 0.1) / 9, p = shape(t), q = shape(t + 0.06), a = (s + (i % 2) + 0.5) / 14 * Math.PI * 2;
      if (p[0] < 0.16) continue;
      var down = unit([Math.cos(a) * (q[0] - p[0]), q[1] - p[1], Math.sin(a) * (q[0] - p[0])]);
      var across = [-Math.sin(a), 0, Math.cos(a)], out = unit(cross(across, down));
      if (out[0] * Math.cos(a) + out[2] * Math.sin(a) < 0) out = mul(out, -1);
      var at = [0, 1, 2].map(function (k) { return [Math.cos(a) * p[0], p[1], Math.sin(a) * p[0]][k] - out[k] * 0.012; });
      var pt = function (x, y, z) { return [0, 1, 2].map(function (k) { return at[k] + across[k] * x + down[k] * y + out[k] * z; }); };
      var peak = pt(0, 0.01, 0.035), rim = [pt(0, -0.055, 0), pt(0.028, 0.01, 0), pt(0, 0.05, 0), pt(-0.028, 0.01, 0)];
      rim.forEach(function (v, k) { tri(list, v, rim[(k + 1) % 4], peak, { tint: tone('#f5cf7a'), gloss: 1, out: [0, p[1], 0] }); });
    }
    for (i = 0; i < 9; i++) {
      var b = i / 9 * Math.PI * 2 + rnd() * 0.3;
      leaf(list, [Math.cos(b) * 0.04, 0.74, Math.sin(b) * 0.04], unit([Math.cos(b), 0.12, Math.sin(b)]), [0, 1, 0], 0.62 + rnd() * 0.2, 0.15, -0.24 + rnd() * 0.42, tone('#3f9a5b'), rnd);
    }
    lathe(list, 6, 3, function (t) { return [0.05 - t * 0.01, 0.72 + t * 0.36]; }, 0.2, rnd, function () { return { tint: tone('#4f9a5f'), gloss: 0.3 }; });
    return list;
  }

  window.RavePieces = {
    stride: STRIDE,
    // spin = resting angles (x, y, z), size = how much of the frame it fills, sway = how far it turns by itself
    bar:        { build: bar,        spin: [-0.24, -0.3, -0.2], size: 0.655, sway: 0.3 },
    slab:       { build: bar,        spin: [-0.5, -0.3, -0.52], size: 0.82,  sway: 0.1, shift: [0.18, 0.13, 0] },
    // behind = the bar standing behind the fruit
    ube:        { build: ube,        spin: [0.1, 0.1, 0.05],    size: 0.42,  sway: 0.3, shift: [0.16, -0.36, 0.5],
                  behind: { spin: [-0.16, 0.3, 0.2], size: 0.62, shift: [-0.12, 0.2, -0.5] } },
    lychee:     { build: lychee,     spin: [0.12, 0, 0.1],      size: 0.4,   sway: 0.35, shift: [-0.12, -0.4, 0.5],
                  behind: { spin: [-0.16, -0.3, -0.17], size: 0.62, shift: [0.14, 0.2, -0.5] } },
    strawberry: { build: strawberry, spin: [0.3, 0.2, 0.2],     size: 0.47,  sway: 0.4, shift: [0.13, -0.38, 0.5],
                  behind: { spin: [-0.16, 0.26, 0.12], size: 0.62, shift: [-0.12, 0.2, -0.5] } },
    foil:       { build: function () { return sheet(tone('#ffffff'), 1, 77); } },
    pad:        { build: function () { return sheet(tone('#54321f'), 0.4, 131); } },
    gem:        { build: gem,        spin: [-0.25, 0.1, 0.785], size: 0.5,   sway: 0.5 }
  };
})();

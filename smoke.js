// Smoke rising off the footer. The smoke itself is domain-warped noise in a
// WebGL shader; a small fluid simulation carries it when the pointer stirs it.
// Without WebGL 2 the CSS gradient shows on its own.
(function () {
  var footer = document.querySelector(".site-footer");
  if (!footer) return;

  var canvas = document.createElement("canvas");
  canvas.className = "smoke";
  canvas.setAttribute("aria-hidden", "true");
  var gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "low-power" });
  if (!gl) return;

  var VERTEX = "attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }";

  var FRAGMENT = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH",
    "precision highp float;",
    "#else",
    "precision mediump float;",
    "#endif",
    "uniform vec2 size;",
    "uniform float time;",
    "uniform vec3 shadow;",
    "uniform vec3 light;",
    "uniform float unit;",
    "uniform float blend;",
    "uniform sampler2D flow;",
    "uniform sampler2D thin;",

    "float hash(vec2 p) {",
    "  vec3 q = fract(vec3(p.xyx) * 0.1031);",
    "  q += dot(q, q.yzx + 33.33);",
    "  return fract((q.x + q.y) * q.z);",
    "}",
    "float noise(vec2 p) {",
    "  vec2 i = floor(p), f = fract(p);",
    "  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);",
    "  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),",
    "             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);",
    "}",
    "float fbm(vec2 p) {",
    "  float sum = 0.0, amp = 0.5;",
    "  for (int i = 0; i < 5; i++) {",
    "    sum += amp * noise(p);",
    "    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;",
    "    amp *= 0.46;",
    "  }",
    "  return sum;",
    "}",

    // Density, density a little toward the light, and the sideways warp
    "vec3 smoke(vec2 p) {",
    "  vec2 q = p * vec2(1.5, 2.2);",
    "  q.x -= time * 0.06;",
    "  vec2 warp = vec2(fbm(q + vec2(0.0, -time * 0.05)),",
    "                   fbm(q + vec2(5.2, 1.3 + time * 0.04))) - 0.5;",
    "  vec2 r = q + warp * 1.7 + vec2(0.0, -time * 0.05);",
    "  return vec3(fbm(r), fbm(r + vec2(-0.16, 0.22)), warp.x);",
    "}",

    "void main() {",
    "  vec2 uv = gl_FragCoord.xy / size;",
    "  vec2 p = gl_FragCoord.xy / unit;",
    // Two records of where the smoke here was carried from. Each is wiped in
    // turn while the other shows, so stirred smoke dissolves, never springs back
    "  vec4 from = texture2D(flow, uv);",
    // Moving air frays into fine turbulence; without this the curls look oily
    "  vec2 fray = vec2(noise(p * 14.0 + time * 0.3), noise(p * 14.0 + 40.0 - time * 0.3))",
    "            + 0.5 * vec2(noise(p * 31.0 - time * 0.4), noise(p * 31.0 + 70.0)) - 0.75;",
    "  from += fray.xyxy * 0.16 * min(vec4(length(from.xy), length(from.xy),",
    "                                      length(from.zw), length(from.zw)), 0.6);",
    "  vec2 gap = from.xy - from.zw;",
    "  vec3 s = smoke(p - from.xy);",
    "  if (dot(gap, gap) > 0.000001) s = mix(smoke(p - from.zw), s, blend);",
    "  float d = s.x;",
    "  float lit = clamp(0.5 + (d - s.y) * 3.2, 0.0, 1.0);",

    "  float top = uv.y + (d - 0.5) * 0.7 + s.z * 0.25;",
    "  float body = pow(smoothstep(1.0, 0.0, top), 1.3) * smoothstep(1.0, 0.65, uv.y);",
    "  float torn = texture2D(thin, uv).r * 0.28;",
    "  float a = body * smoothstep(0.2 + torn, 0.7 + torn, d + (1.0 - uv.y) * 0.12);",
    // Dither so the soft gradients do not band
    "  a = clamp(a + (hash(gl_FragCoord.xy) - 0.5) / 90.0 * step(0.004, a), 0.0, 1.0);",
    "  gl_FragColor = vec4(mix(shadow, light, lit) * a, a);",
    "}",
  ].join("\n");

  function compile(type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  var program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  var uniforms = {};
  ["size", "time", "shadow", "light", "unit", "blend", "flow", "thin"].forEach(function (name) {
    uniforms[name] = gl.getUniformLocation(program, name);
  });

  gl.uniform1i(uniforms.flow, 0);
  gl.uniform1i(uniforms.thin, 1);
  [0, 1].forEach(function (slot) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });

  // The air: a coarse grid of square cells, row 0 on the floor. Velocities are
  // in cells per second.
  var UNIT = 370; // CSS pixels per shader unit; sets the size of the billows
  var DRAG = 0.6; // how fast the air slows down, per second
  var CURL = 5; // how strongly eddies keep spinning
  var CYCLE = 7; // seconds before stirred smoke has fully dissolved
  var cell = 12;
  var cols = 0;
  var rows = 0;
  var air = null;
  var calmAt = 0;

  function buildAir() {
    var nextCell = Math.max(12, width / 160);
    var nextCols = Math.ceil(width / nextCell);
    var nextRows = Math.ceil(height / nextCell);
    cell = nextCell;
    if (nextCols === cols && nextRows === rows) return;
    cols = nextCols;
    rows = nextRows;
    air = { flowData: new Float32Array(cols * rows * 4) };
    ["vx", "vy", "ax", "ay", "bx", "by", "thin", "curl", "pressure", "div", "next"].forEach(function (name) {
      air[name] = new Float32Array(cols * rows);
    });
    calmAt = 0;
  }

  // Carries a field along the air, looking back to where each cell came from
  function advect(name, dt, keep) {
    var field = air[name];
    var next = air.next;
    var vx = air.fromX;
    var vy = air.fromY;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var i = y * cols + x;
        var sx = Math.max(0, Math.min(cols - 1.001, x - vx[i] * dt));
        var sy = Math.max(0, Math.min(rows - 1.001, y - vy[i] * dt));
        var x0 = sx | 0;
        var y0 = sy | 0;
        var fx = sx - x0;
        var fy = sy - y0;
        var j = y0 * cols + x0;
        next[i] =
          ((field[j] * (1 - fx) + field[j + 1] * fx) * (1 - fy) +
            (field[j + cols] * (1 - fx) + field[j + cols + 1] * fx) * fy) *
          keep;
      }
    }
    air[name] = next;
    air.next = field;
  }

  // Feeds energy back into eddies that the coarse grid would smear away
  function spin(dt) {
    var vx = air.vx;
    var vy = air.vy;
    var curl = air.curl;
    var x, y, i;
    for (y = 1; y < rows - 1; y++) {
      for (x = 1; x < cols - 1; x++) {
        i = y * cols + x;
        curl[i] = (vy[i + 1] - vy[i - 1] - vx[i + cols] + vx[i - cols]) / 2;
      }
    }
    for (y = 1; y < rows - 1; y++) {
      for (x = 1; x < cols - 1; x++) {
        i = y * cols + x;
        var gx = Math.abs(curl[i + 1]) - Math.abs(curl[i - 1]);
        var gy = Math.abs(curl[i + cols]) - Math.abs(curl[i - cols]);
        var scale = (CURL * dt * curl[i]) / (Math.sqrt(gx * gx + gy * gy) + 0.5);
        vx[i] += gy * scale;
        vy[i] -= gx * scale;
      }
    }
  }

  // Removes any squeezing, which is what makes the air roll around the pointer
  function project() {
    var vx = air.vx;
    var vy = air.vy;
    var pressure = air.pressure;
    var div = air.div;
    var x, y, i;
    for (x = 0; x < cols; x++) vy[x] = 0;
    for (y = 1; y < rows - 1; y++) {
      for (x = 1; x < cols - 1; x++) {
        i = y * cols + x;
        div[i] = (vx[i + 1] - vx[i - 1] + vy[i + cols] - vy[i - cols]) / 2;
      }
    }
    for (var pass = 0; pass < 14; pass++) {
      for (x = 0; x < cols; x++) pressure[x] = pressure[x + cols];
      for (y = 1; y < rows - 1; y++) {
        for (x = 1; x < cols - 1; x++) {
          i = y * cols + x;
          pressure[i] =
            (pressure[i - 1] + pressure[i + 1] + pressure[i - cols] + pressure[i + cols] - div[i]) / 4;
        }
      }
    }
    for (y = 1; y < rows - 1; y++) {
      for (x = 1; x < cols - 1; x++) {
        i = y * cols + x;
        vx[i] -= (pressure[i + 1] - pressure[i - 1]) / 2;
        vy[i] -= (pressure[i + cols] - pressure[i - cols]) / 2;
      }
    }
  }

  function moveAir(dt) {
    // Wipe whichever record of movement is fully hidden right now
    var before = (time - dt) / CYCLE;
    var now = time / CYCLE;
    if (Math.floor(before) !== Math.floor(now)) {
      air.ax.fill(0);
      air.ay.fill(0);
    }
    if (Math.floor(before + 0.5) !== Math.floor(now + 0.5)) {
      air.bx.fill(0);
      air.by.fill(0);
    }
    if (!calmAt) return;
    if (time > calmAt) {
      clearAir();
      return;
    }

    spin(dt);
    project();
    air.fromX = air.vx.slice();
    air.fromY = air.vy.slice();
    var slow = Math.exp(-dt * DRAG);
    advect("vx", dt, slow);
    advect("vy", dt, slow);
    advect("thin", dt, Math.exp(-dt * 0.7));
    ["ax", "ay", "bx", "by"].forEach(function (name) {
      advect(name, dt, 1);
      var field = air[name];
      var speed = name[1] === "x" ? air.fromX : air.fromY;
      for (var i = 0; i < field.length; i++) field[i] += speed[i] * dt;
    });
  }

  function clearAir() {
    ["vx", "vy", "ax", "ay", "bx", "by", "thin", "pressure"].forEach(function (name) {
      air[name].fill(0);
    });
    calmAt = 0;
  }

  function uploadAir() {
    var data = air.flowData;
    var scale = cell / UNIT;
    for (var i = 0; i < air.ax.length; i++) {
      data[i * 4] = air.ax[i] * scale;
      data[i * 4 + 1] = air.ay[i] * scale;
      data[i * 4 + 2] = air.bx[i] * scale;
      data[i * 4 + 3] = air.by[i] * scale;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, cols, rows, 0, gl.RGBA, gl.FLOAT, data);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, cols, rows, 0, gl.RED, gl.FLOAT, air.thin);
    var phase = (time / CYCLE) % 1;
    gl.uniform1f(uniforms.blend, 1 - Math.abs(2 * phase - 1));
  }

  var width = 0;
  var height = 0;
  var time = 20 + Math.random() * 200;
  var last = 0;
  var frame = 0;
  var visible = false;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");

  function readColors() {
    var styles = getComputedStyle(footer);
    ["shadow", "light"].forEach(function (name) {
      // Hex as written in the CSS, or rgb() where the browser can fade the variable
      var value = styles.getPropertyValue("--smoke-" + name).trim();
      var hex = parseInt(value.slice(1), 16);
      var rgb = value[0] === "#" ? [hex >> 16, (hex >> 8) & 255, hex & 255] : value.match(/[\d.]+/g);
      gl.uniform3f(uniforms[name], rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    });
  }

  function draw() {
    gl.uniform1f(uniforms.time, time);
    uploadAir();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    moveAir(dt);
    if (document.documentElement.classList.contains("theme-fading")) readColors();
    draw();
    frame = requestAnimationFrame(tick);
  }

  function update() {
    cancelAnimationFrame(frame);
    if (!visible) return;
    if (still.matches) {
      clearAir();
      draw();
    } else {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    // The footer sits inside the text column; the smoke runs edge to edge
    width = document.documentElement.clientWidth;
    // Rises past the footer, behind the end of the page. Rounded up so a
    // fractional page height leaves no sliver at the bottom
    var rise = parseFloat(getComputedStyle(canvas).getPropertyValue("--smoke-rise"));
    rise *= parseFloat(getComputedStyle(document.documentElement).fontSize);
    height = Math.ceil(footer.getBoundingClientRect().height + rise) + 8;
    buildAir();
    canvas.style.top = -rise + "px";
    canvas.style.left = -footer.getBoundingClientRect().left + "px";
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    // Smoke is soft, so a reduced resolution looks the same and costs far less
    canvas.width = Math.round(width * 0.5);
    canvas.height = Math.round(height * 0.5);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform1f(uniforms.unit, UNIT * 0.5);
    if (visible) draw();
  }

  var pointer = null;

  // Drags the air along the line the pointer just travelled
  function stir(event) {
    if (!visible || still.matches) return;
    var rect = canvas.getBoundingClientRect();
    var x = (event.clientX - rect.left) / cell;
    var y = (rect.bottom - event.clientY) / cell;
    var from = pointer;
    pointer = { x: x, y: y, at: event.timeStamp };
    if (!from || event.timeStamp - from.at > 120 || y > rows + 4) return;

    var seconds = Math.max(0.008, (event.timeStamp - from.at) / 1000);
    var dx = x - from.x;
    var dy = y - from.y;
    var length = dx * dx + dy * dy;
    if (!length) return;
    var speed = Math.sqrt(length) / seconds;
    var pull = (0.45 * Math.min(1, 110 / speed)) / seconds;
    var tear = Math.min(1, speed / 90);

    for (var row = 0; row < rows; row++) {
      for (var col = 0; col < cols; col++) {
        var gx = col + 0.5 - from.x;
        var gy = row + 0.5 - from.y;
        var along = Math.max(0, Math.min(1, (gx * dx + gy * dy) / length));
        gx -= dx * along;
        gy -= dy * along;
        var reach = Math.exp(-(gx * gx + gy * gy) / 7);
        if (reach < 0.01) continue;
        var i = row * cols + col;
        air.vx[i] += (dx * pull - air.vx[i]) * reach;
        air.vy[i] += (dy * pull - air.vy[i]) * reach;
        air.thin[i] = Math.max(air.thin[i], reach * tear);
      }
    }
    calmAt = time + 14;
  }

  footer.prepend(canvas);
  readColors();
  resize();

  new ResizeObserver(resize).observe(footer);
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", stir, { passive: true });
  still.addEventListener("change", update);
  new MutationObserver(function () {
    readColors();
    if (visible) draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
  canvas.addEventListener("webglcontextlost", function () {
    visible = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    canvas.remove();
  });

  var observer = new IntersectionObserver(function (entries) {
    visible = entries[entries.length - 1].isIntersecting;
    update();
  });
  observer.observe(canvas);
})();

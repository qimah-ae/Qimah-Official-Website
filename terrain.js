(() => {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const flights = [...document.querySelectorAll(".mountain-flight")];
  if (!flights.length || preference.matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "flight-terrain";
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true });
  if (!gl) return;

  const vertex = `
    attribute vec3 point;
    attribute vec3 normal;
    uniform vec3 eye, forward;
    uniform float aspect;
    varying vec3 position, surfaceNormal;
    varying float depth;

    void main() {
      vec3 right = normalize(cross(forward, vec3(0., 1., 0.)));
      vec3 up = cross(right, forward);
      vec3 delta = point - eye;
      depth = dot(delta, forward);
      position = point;
      surfaceNormal = normal;
      gl_Position = vec4(
        1.66 * dot(delta, right) / aspect,
        1.66 * dot(delta, up),
        1.002 * depth - .22,
        depth
      );
    }
  `;
  const fragment = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 position, surfaceNormal;
    varying float depth;

    float grain(vec2 p) {
      vec3 cell = fract(vec3(p.xyx) * .1031);
      cell += dot(cell, cell.yzx + 27.93);
      return fract((cell.x + cell.y) * cell.z);
    }

    float rockNoise(vec2 p) {
      vec2 cell = floor(p);
      vec2 f = fract(p);
      vec2 smoothF = f * f * (3. - 2. * f);
      return mix(
        mix(grain(cell), grain(cell + vec2(1., 0.)), smoothF.x),
        mix(grain(cell + vec2(0., 1.)), grain(cell + 1.), smoothF.x),
        smoothF.y
      );
    }

    void main() {
      vec3 normal = normalize(surfaceNormal);
      vec3 sun = normalize(vec3(-.62, .52, -.33));
      float light = max(0., dot(normal, sun));
      float slope = 1. - normal.y;
      vec2 ground = position.xz;
      float grainNear = rockNoise(ground * 14. + position.y * 6.);
      float fracture = rockNoise(ground * 3.7 + vec2(position.y * 2., -.7 * position.y));
      float broad = rockNoise(ground * .86);
      float seam = smoothstep(.72, .98, sin(position.y * 10. + broad * 5. + position.x * .45));
      vec3 base = mix(vec3(.092,.139,.211), vec3(.25,.33,.43),
        smoothstep(1.8, 10., position.y));
      base *= .75 + broad * .21 + fracture * .16 + grainNear * .09 - seam * .065 + slope * .065;
      vec3 rock = base * (.4 + light * .93);
      rock += vec3(.049,.047,.036) * pow(light, 4.);
      float haze = 1. - exp(-pow(max(depth, 0.) * .022, 1.22));
      vec3 air = mix(vec3(.18,.29,.43), vec3(.27,.40,.52),
        smoothstep(-24., 28., -position.x));
      air += vec3(.024,.029,.036) * (1. - smoothstep(.2, 7., position.y));
      gl_FragColor = vec4(mix(rock, air, haze * .85), 1.);
    }
  `;
  const skyVertex = `
    attribute vec2 point;
    varying vec2 screen;
    void main() {
      screen = point;
      gl_Position = vec4(point, 0., 1.);
    }
  `;
  const skyFragment = `
    precision mediump float;
    varying vec2 screen;
    uniform float pitch;
    void main() {
      float altitude = clamp(screen.y * .52 + pitch * .9 + .49, 0., 1.);
      vec3 low = vec3(.28,.42,.55);
      vec3 high = vec3(.025,.058,.13);
      float glow = exp(-length(vec2((screen.x + .63) * .75, (altitude - .22) * 3.2)) * 2.);
      vec3 color = mix(low, high, smoothstep(.12, .97, altitude));
      color += vec3(.20,.106,.036) * glow;
      gl_FragColor = vec4(color, 1.);
    }
  `;

  function createProgram(vertexSource, fragmentSource) {
    const shaders = [
      [gl.VERTEX_SHADER, vertexSource],
      [gl.FRAGMENT_SHADER, fragmentSource],
    ].map(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    });
    const program = gl.createProgram();
    shaders.forEach((shader) => gl.attachShader(program, shader));
    gl.linkProgram(program);
    shaders.forEach((shader) => gl.deleteShader(shader));
    return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
  }

  const terrain = createProgram(vertex, fragment);
  const sky = createProgram(skyVertex, skyFragment);
  if (!terrain || !sky) return;

  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (number) => Math.max(0, Math.min(1, number));
  function smooth(a, b, number) {
    const t = clamp((number - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function hash(x, z) {
    const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return value - Math.floor(value);
  }
  function noise(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const u = smooth(0, 1, x - ix);
    const v = smooth(0, 1, z - iz);
    return mix(
      mix(hash(ix, iz), hash(ix + 1, iz), u),
      mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), u),
      v,
    );
  }

  // Each profile describes a solid ridge in world coordinates, with erosion
  // detail shared by both flights so the views read as one continuous range.
  const ridges = [
    [1, -16, 12.6, 8, 10],
    [-10, -7, 8.4, 9, 12],
    [13, -11, 10.5, 7, 14],
    [-20, -20, 11, 13, 20],
    [24, -22, 13, 10, 23],
    [-12, -31, 9.4, 8, 10],
    [10, -34, 9.8, 7, 15],
    [-20, -48, 12.4, 15, 15],
    [17, -50, 12, 14, 12],
    [-15, 13, 6.7, 11, 16],
    [14, 15, 7.4, 10, 14],
  ];

  function height(x, z) {
    const warp = (noise(x * 0.16, z * 0.15) - 0.5) * 2.4;
    let summit = 0;
    for (const [cx, cz, elevation, width, length] of ridges) {
      const dx = (x - cx + warp) / width;
      const dz = (z - cz - warp * 0.55) / length;
      const distance = Math.hypot(dx, dz);
      summit = Math.max(
        summit,
        Math.max(0, 1 - distance * 0.67) ** 1.48 * elevation,
      );
    }
    const rough =
      (noise(x * 0.56, z * 0.54) - 0.5) * 0.85 +
      (noise(x * 1.42, z * 1.34) - 0.5) * 0.33 +
      (noise(x * 3.1, z * 2.9) - 0.5) * 0.14;
    const gullies = Math.abs(noise(x * 0.25 + z * 0.28, z * 0.42) - 0.52);
    return (
      0.38 +
      summit +
      rough * (0.55 + summit * 0.18) -
      gullies * Math.min(summit * 0.27, 2.45)
    );
  }

  const columns = 177;
  const rows = 219;
  const vertices = new Float32Array(columns * rows * 6);
  const indices = new Uint16Array((columns - 1) * (rows - 1) * 6);
  let cursor = 0;
  for (let row = 0; row < rows; row++) {
    const z = mix(-72, 42, row / (rows - 1));
    for (let col = 0; col < columns; col++) {
      const x = mix(-47, 47, col / (columns - 1));
      const y = height(x, z);
      const dx = (height(x - 0.2, z) - height(x + 0.2, z)) / 0.4;
      const dz = (height(x, z - 0.2) - height(x, z + 0.2)) / 0.4;
      const length = Math.hypot(dx, 1, dz);
      vertices.set([x, y, z, dx / length, 1 / length, dz / length], cursor);
      cursor += 6;
    }
  }
  cursor = 0;
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < columns - 1; col++) {
      const i = row * columns + col;
      indices.set(
        [i, i + columns, i + 1, i + 1, i + columns, i + columns + 1],
        cursor,
      );
      cursor += 6;
    }
  }

  function buffer(target, data) {
    const handle = gl.createBuffer();
    gl.bindBuffer(target, handle);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return handle;
  }
  const terrainBuffer = buffer(gl.ARRAY_BUFFER, vertices);
  const indexBuffer = buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  const skyBuffer = buffer(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
  );
  const skyPoint = gl.getAttribLocation(sky, "point");
  const skyPitch = gl.getUniformLocation(sky, "pitch");
  const point = gl.getAttribLocation(terrain, "point");
  const normal = gl.getAttribLocation(terrain, "normal");
  const eye = gl.getUniformLocation(terrain, "eye");
  const forward = gl.getUniformLocation(terrain, "forward");
  const aspect = gl.getUniformLocation(terrain, "aspect");

  function camera(path, t) {
    let x, y, z, look;
    if (path === "ascent") {
      x = mix(3.6, -0.6, t) + Math.sin(t * Math.PI) * 1.25;
      z = mix(23, -16, t);
      y = mix(2.9, 14.8, smooth(0.06, 0.94, t));
      look = [mix(0.5, -1.9, t), mix(8.4, 11.8, t), mix(-18, -29, t)];
    } else {
      x = mix(-0.6, -0.5, t) - Math.sin(t * Math.PI) * 2.5;
      z = mix(-16, -49, t);
      y = mix(14.8, 4.5, smooth(0, 1, t));
      look = [mix(-2.5, 0, t), mix(7.7, 4.9, t), z - 13];
    }
    y = Math.max(y, height(x, z) + 1.35);
    const direction = [look[0] - x, look[1] - y, look[2] - z];
    const length = Math.hypot(...direction);
    return {
      position: [x, y, z],
      direction: direction.map((axis) => axis / length),
    };
  }

  function draw(path, progress) {
    const { position, direction } = camera(path, progress);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(sky);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
    gl.enableVertexAttribArray(skyPoint);
    gl.vertexAttribPointer(skyPoint, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(skyPitch, direction[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(skyPoint);

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(terrain);
    gl.bindBuffer(gl.ARRAY_BUFFER, terrainBuffer);
    gl.enableVertexAttribArray(point);
    gl.enableVertexAttribArray(normal);
    gl.vertexAttribPointer(point, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, 24, 12);
    gl.uniform3fv(eye, position);
    gl.uniform3fv(forward, direction);
    gl.uniform1f(aspect, canvas.clientWidth / canvas.clientHeight);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(point);
    gl.disableVertexAttribArray(normal);
  }

  let frameId;
  let contextLost = false;
  const root = document.documentElement;
  const frames = flights.map((flight) => flight.querySelector(".flight-frame"));

  function render() {
    frameId = null;
    if (preference.matches || contextLost) return;
    const active = flights.find((flight) => {
      const bounds = flight.getBoundingClientRect();
      return bounds.bottom > 0 && bounds.top < innerHeight;
    });
    if (!active) return;

    const frame = active.querySelector(".flight-frame");
    if (canvas.parentNode !== frame) {
      frames.forEach((element) => element.classList.remove("has-terrain"));
      frame.append(canvas);
    }
    frame.classList.add("has-terrain");
    const travel = Math.max(1, active.offsetHeight - frame.offsetHeight);
    const progress = clamp(-active.getBoundingClientRect().top / travel);
    const scale = Math.min(
      devicePixelRatio || 1,
      1.45,
      1600 / frame.clientWidth,
    );
    const width = Math.round(frame.clientWidth * scale);
    const height = Math.round(frame.clientHeight * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    canvas.style.opacity = String(
      smooth(0.04, 0.16, progress) * (1 - smooth(0.83, 1, progress)),
    );
    draw(active.dataset.flight, progress);
  }

  function schedule() {
    if (!frameId && !contextLost && !preference.matches) {
      frameId = requestAnimationFrame(render);
    }
  }

  function updateMode() {
    root.classList.toggle(
      "has-terrain-flight",
      !preference.matches && !contextLost,
    );
    if (preference.matches || contextLost) {
      frames.forEach((frame) => frame.classList.remove("has-terrain"));
    } else {
      schedule();
    }
  }

  canvas.addEventListener("webglcontextlost", () => {
    contextLost = true;
    updateMode();
  });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  preference.addEventListener("change", updateMode);
  updateMode();
})();

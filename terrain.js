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
    attribute float skyExposure;
    uniform vec3 eye, forward;
    uniform float aspect;
    varying vec3 position, surfaceNormal;
    varying float depth, exposure;

    void main() {
      vec3 right = normalize(cross(forward, vec3(0., 1., 0.)));
      vec3 up = cross(right, forward);
      vec3 delta = point - eye;
      depth = dot(delta, forward);
      position = point;
      surfaceNormal = normal;
      exposure = skyExposure;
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
    varying float depth, exposure;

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
      vec3 sun = normalize(vec3(-.85, .36, -.53));
      float light = max(0., dot(normal, sun)) * exposure;
      float slope = 1. - normal.y;
      vec2 ground = position.xz;
      float broad = rockNoise(ground * .65);
      float talus = rockNoise(ground * 5.9 + position.y * 2.);
      float chips = grain(floor((ground + position.y * .36) * 52.));
      float stoneDetail = 1. - smoothstep(14., 62., depth);
      float bed = position.y * 4.9 + position.x * .48 - position.z * .22;
      bed += rockNoise(ground * 1.6) * 1.25 + broad * 5.;
      float seam = smoothstep(.43, .91, sin(bed));
      float strata = seam * smoothstep(.25, .72, slope) * stoneDetail;
      vec3 stone = mix(vec3(.14,.161,.184), vec3(.31,.307,.288),
        smoothstep(.30, .83, broad + slope * .29));
      stone *= .76 + talus * .34 - strata * .21 + (chips - .5) * .14 * stoneDetail;
      vec3 ambient = vec3(.31,.43,.63) * (.73 + exposure * .19 + normal.y * .14);
      vec3 rock = stone * (ambient + light * vec3(1.01,.84,.67));
      rock += vec3(.027,.041,.061) * (1. - slope);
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
    [1, -16, 12.5, 7, 13, -0.25],
    [-10, -8, 8.9, 9, 15, 0.48],
    [13, -11, 10.8, 6.5, 17, -0.65],
    [-20, -20, 10.6, 11, 22, 0.38],
    [24, -22, 12.9, 10, 23, -0.24],
    [-12, -31, 8.7, 7, 14, 0.42],
    [10, -34, 9.8, 6, 17, -0.31],
    [-20, -48, 12.4, 12, 17, -0.34],
    [17, -50, 12, 11, 14, 0.36],
    [-15, 13, 6.7, 10, 19, 0.66],
    [14, 15, 7.4, 9, 16, -0.41],
    [3, -63, 7.2, 12, 9, 0.3],
    [-33, -54, 13, 9, 18, 0.35],
    [32, -57, 11.3, 11, 16, -0.33],
  ].map(([x, z, peak, width, length, angle]) => ({
    x,
    z,
    peak,
    width,
    length,
    cos: Math.cos(angle),
    sin: Math.sin(angle),
  }));

  function height(x, z) {
    const warpX = (noise(x * 0.15 + 17, z * 0.15) - 0.5) * 4.3;
    const warpZ = (noise(x * 0.18, z * 0.14 + 7) - 0.5) * 3.6;
    let summit = 0;
    for (const ridge of ridges) {
      const dx = x - ridge.x + warpX;
      const dz = z - ridge.z + warpZ;
      const across = (dx * ridge.cos - dz * ridge.sin) / ridge.width;
      const along = (dx * ridge.sin + dz * ridge.cos) / ridge.length;
      const shoulder = across < 0 ? 1.1 : 0.76;
      const profile =
        Math.abs(across) * shoulder * 0.68 + Math.abs(along) * 0.54;
      const roundFoot = Math.hypot(across, along) * 0.65;
      summit = Math.max(
        summit,
        Math.max(0, 1 - mix(roundFoot, profile, 0.64)) ** 1.34 * ridge.peak,
      );
    }
    const structure = noise(x * 0.33 + z * 0.21, z * 0.7 - x * 0.16);
    const cut = smooth(0.49, 0.81, structure) * Math.min(summit * 0.23, 2.3);
    const fractured =
      (noise(x * 0.61, z * 0.63) - 0.5) * 0.82 +
      (noise(x * 1.21 + z * 0.35, z * 1.4) - 0.5) * 0.36 +
      (noise(x * 2.7, z * 2.9) - 0.5) * 0.19;
    return 0.38 + summit + fractured * (0.65 + summit * 0.13) - cut;
  }

  const columns = 211;
  const rows = 255;
  const xStart = -47;
  const zStart = -72;
  const xStep = 94 / (columns - 1);
  const zStep = 114 / (rows - 1);
  const elevation = new Float32Array(columns * rows);
  const vertices = new Float32Array(columns * rows * 7);
  const indices = new Uint16Array((columns - 1) * (rows - 1) * 6);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      elevation[row * columns + col] = height(
        xStart + col * xStep,
        zStart + row * zStep,
      );
    }
  }

  function sampleHeight(x, z) {
    const u = Math.max(0, Math.min(columns - 1.001, (x - xStart) / xStep));
    const v = Math.max(0, Math.min(rows - 1.001, (z - zStart) / zStep));
    const col = Math.floor(u);
    const row = Math.floor(v);
    const index = row * columns + col;
    return mix(
      mix(elevation[index], elevation[index + 1], u - col),
      mix(elevation[index + columns], elevation[index + columns + 1], u - col),
      v - row,
    );
  }

  // Trace the low sun across the height field once, then reuse the resulting
  // shadow on both flights. Interpolating the horizon angle softens its edge.
  const shadowDistances = [1.4, 2.7, 4.9, 8.1, 13.4, 21, 31];
  function sunlight(x, y, z) {
    let horizon = 0;
    for (const distance of shadowDistances) {
      const rise = sampleHeight(x - 0.85 * distance, z - 0.53 * distance) - y;
      horizon = Math.max(horizon, rise / distance);
    }
    return 1 - smooth(0.31, 0.43, horizon);
  }

  let cursor = 0;
  for (let row = 0; row < rows; row++) {
    const z = zStart + row * zStep;
    for (let col = 0; col < columns; col++) {
      const x = xStart + col * xStep;
      const y = elevation[row * columns + col];
      const dx =
        (sampleHeight(x - xStep, z) - sampleHeight(x + xStep, z)) / (2 * xStep);
      const dz =
        (sampleHeight(x, z - zStep) - sampleHeight(x, z + zStep)) / (2 * zStep);
      const length = Math.hypot(dx, 1, dz);
      vertices.set(
        [x, y, z, dx / length, 1 / length, dz / length, sunlight(x, y, z)],
        cursor,
      );
      cursor += 7;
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
  const skyExposure = gl.getAttribLocation(terrain, "skyExposure");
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
    y = Math.max(y, sampleHeight(x, z) + 1.35);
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
    gl.enableVertexAttribArray(skyExposure);
    gl.vertexAttribPointer(point, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, 28, 12);
    gl.vertexAttribPointer(skyExposure, 1, gl.FLOAT, false, 28, 24);
    gl.uniform3fv(eye, position);
    gl.uniform3fv(forward, direction);
    gl.uniform1f(aspect, canvas.clientWidth / canvas.clientHeight);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(point);
    gl.disableVertexAttribArray(normal);
    gl.disableVertexAttribArray(skyExposure);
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
      smooth(0.04, 0.16, progress) * (1 - smooth(0.89, 1, progress)),
    );
    frame.style.setProperty(
      "--flight-arrival",
      String(smooth(0.55, 0.83, progress)),
    );
    frame.style.setProperty("--flight-progress", String(progress));
    frame.style.setProperty("--flight-mist", String(smooth(0.76, 1, progress)));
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

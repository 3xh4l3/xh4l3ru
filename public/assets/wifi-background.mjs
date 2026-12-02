import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, LineBasicMaterial,
  LineSegments, OrthographicCamera, Scene, WebGLRenderer,
} from './vendor/three-r187.mjs';

const tau = 2 * Math.PI;
const gold = new Color('#d2a653');
const teal = new Color('#75aa99');
const copper = new Color('#bd8771');
const sage = new Color('#a4ad8e');
const wrap = (number, period) => ((number % period) + period) % period;

const layouts = {
  wide: {
    points: [[.05, .23], [.32, .12], [.51, .38], [.95, .19], [.94, .81], [.10, .87]],
    links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
  },
  narrow: {
    points: [[.10, .20], [.89, .14], [.88, .61], [.10, .85]],
    links: [[0, 1], [1, 2], [2, 3], [3, 0]],
  },
};

const accessPointOutline = [
  [-12, -3], [-9, -6], [9, -6], [12, -3], [12, 4], [9, 7],
  [-9, 7], [-12, 4], [-12, -3],
];
const digitShapes = [
  [[-2, -2.5], [-1, -3.5], [1, -3.5], [2, -2.5], [2, 2.5], [1, 3.5], [-1, 3.5], [-2, 2.5], [-2, -2.5]],
  [[-1.6, -2], [0, -3.5], [0, 3.5], [1.6, 3.5], [-1.6, 3.5]],
];
const packetBits = ['01001', '10110', '00101', '11010', '10011', '01100'];

class Lines {
  count = 0;
  positions = new Float32Array(4096 * 6);
  colors = new Float32Array(4096 * 8);
  geometry = new BufferGeometry();

  constructor() {
    this.geometry.setAttribute('position', new BufferAttribute(this.positions, 3).setUsage(DynamicDrawUsage));
    // Three.js uses the fourth color component as per-vertex opacity.
    this.geometry.setAttribute('color', new BufferAttribute(this.colors, 4).setUsage(DynamicDrawUsage));
    this.object = new LineSegments(this.geometry, new LineBasicMaterial({
      vertexColors: true, transparent: true, depthTest: false, depthWrite: false,
    }));
    this.object.frustumCulled = false;
  }

  add(x1, y1, x2, y2, color, alpha) {
    if (alpha < .008) return;
    const position = this.count * 6;
    const rgba = this.count * 8;
    this.positions[position] = x1;
    this.positions[position + 1] = y1;
    this.positions[position + 3] = x2;
    this.positions[position + 4] = y2;
    for (let vertex = rgba; vertex < rgba + 8; vertex += 4) {
      this.colors[vertex] = color.r;
      this.colors[vertex + 1] = color.g;
      this.colors[vertex + 2] = color.b;
      this.colors[vertex + 3] = alpha;
    }
    this.count++;
  }

  path(points, x, y, color, alpha) {
    for (let index = 1; index < points.length; index++) {
      const [x1, y1] = points[index - 1];
      const [x2, y2] = points[index];
      this.add(x + x1, y + y1, x + x2, y + y2, color, alpha);
    }
  }

  upload() {
    this.geometry.setDrawRange(0, this.count * 2);
    for (const name of ['position', 'color']) {
      const attribute = this.geometry.getAttribute(name);
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * 2 * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    this.count = 0;
  }
}

function createLayout(width, height) {
  const narrow = width < 680;
  const layout = narrow ? layouts.narrow : layouts.wide;
  const colors = [gold, teal, copper, gold, teal, copper];
  const points = layout.points.map(([x, y], index) => ({
    x: x * width, y: y * height, color: colors[index], phase: (index * 0.37) % 1,
  }));
  const cables = layout.links.map(([from, to]) => {
    const start = points[from];
    const end = points[to];
    return { start, end, length: Math.hypot(end.x - start.x, end.y - start.y) };
  });
  const furthestWave = Math.min(465, Math.max(220, Math.min(width, height) * .54));
  const barrier = {
    x: points[0].x + Math.max(43, Math.min(138, width * .10)),
    y: points[0].y + Math.min(54, height * .07),
    halfHeight: narrow ? 46 : 77,
    halfGap: 10,
  };
  return { points, cables, barrier, furthestWave, narrow };
}

function drawAccessPoint(lines, { x, y, color }) {
  lines.path(accessPointOutline, x, y, color, .51);
  lines.add(x - 8, y + 2, x - 6, y + 2, color, .45);
  lines.add(x - 3, y + 2, x - 1, y + 2, color, .45);
  lines.add(x + 4, y + 2, x + 8, y + 2, color, .40);
  for (const radius of [5, 9]) {
    drawArc(lines, x, y - 10, radius, -2.4, -.74, 10, color, () => .46);
  }
}

function drawArc(lines, x, y, radius, start, end, segments, color, opacityAt) {
  const angleStep = (end - start) / segments;
  let previousX = x + radius * Math.cos(start);
  let previousY = y + radius * Math.sin(start);
  for (let index = 1; index <= segments; index++) {
    const angle = start + angleStep * index;
    const nextX = x + radius * Math.cos(angle);
    const nextY = y + radius * Math.sin(angle);
    const alpha = opacityAt((previousX + nextX) / 2, (previousY + nextY) / 2, angle - angleStep / 2);
    lines.add(previousX, previousY, nextX, nextY, color, alpha);
    previousX = nextX;
    previousY = nextY;
  }
}

function drawCable(lines, { start, end, length }, time, index) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const color = [sage, teal, copper][index % 3];
  lines.add(start.x, start.y, end.x, end.y, color, .27);

  const direction = index % 2 === 0 ? 1 : -1;
  const offsetX = Math.abs(dx) < Math.abs(dy) ? 7 : 0;
  const offsetY = offsetX ? 0 : -7;
  const packet = packetBits[index];
  const spacing = Math.max(84, length / 2);
  for (let group = 0; group < length / spacing; group++) {
    const head = wrap(time * (24 + index * 2) + index * 66 + group * spacing, length);
    for (let bit = 0; bit < packet.length; bit++) {
      const distance = head - bit * 9;
      if (distance < 10 || distance > length - 10) continue;
      const progress = direction === 1 ? distance / length : 1 - distance / length;
      const alpha = Math.min((distance - 10) / 20, (length - 10 - distance) / 20, 1);
      lines.path(digitShapes[Number(packet[bit])], start.x + dx * progress + offsetX,
        start.y + dy * progress + offsetY, color, alpha * (bit === 0 ? .50 : .35));
    }
  }
}

function hitsBarrier(barrier, sourceX, sourceY, x, y) {
  const crossingY = sourceY + (y - sourceY) * (barrier.x - sourceX) / (x - sourceX);
  const gapDistance = Math.abs(crossingY - barrier.y);
  return gapDistance < barrier.halfHeight && gapDistance > barrier.halfGap;
}

function drawWaves(lines, layout, time) {
  const { points, barrier, furthestWave, narrow } = layout;
  const rings = 4;
  const wavelength = furthestWave / rings;
  const waveNumber = tau / wavelength;
  const speed = 26;
  for (const [index, source] of points.entries()) {
    const neighbor = points[index % 2 === 0 ? index + 1 : index - 1];
    // Modulate each front with the phase difference from a second transmitter.
    for (let ring = 0; ring < rings; ring++) {
      const radius = wrap(time * speed + (ring + source.phase) * wavelength, furthestWave);
      if (radius < 14) continue;
      const envelope = Math.sin(Math.PI * radius / furthestWave) * .24;
      drawArc(lines, source.x, source.y, radius, 0, tau, narrow ? 48 : 72, source.color, (x, y) => {
        const distance = Math.hypot(x - neighbor.x, y - neighbor.y);
        const overlap = Math.max(0, 1 - distance / furthestWave);
        const phase = waveNumber * (distance - radius) + tau * (source.phase - neighbor.phase);
        let opacity = envelope * (1 - .9 * overlap * (1 - Math.cos(phase)) / 2);

        if (index === 0 && x > barrier.x && hitsBarrier(barrier, source.x, source.y, x, y)) {
          opacity *= .12;
        }
        return opacity;
      });

      // The mirrored source produces the reflected front on the incident side.
      if (index === 0 && radius > barrier.x - source.x) {
        const mirrorX = 2 * barrier.x - source.x;
        drawArc(lines, mirrorX, source.y, radius, Math.PI / 2, 1.5 * Math.PI, 40, copper, (x, y) =>
          x < barrier.x && hitsBarrier(barrier, mirrorX, source.y, x, y) ? envelope * .52 : 0);
      }
    }
  }

  // The aperture acts as a secondary source. Its fronts reach into the shadow.
  const source = points[0];
  const travel = Math.hypot(barrier.x - source.x, barrier.y - source.y);
  const reach = wavelength * 2.4;
  for (let ring = 0; ring < 3; ring++) {
    const radius = wrap(time * speed + (ring + source.phase) * wavelength - travel, wavelength * 3);
    if (radius > reach || radius < 5) continue;
    const envelope = Math.sin(Math.PI * radius / reach) * .22;
    drawArc(lines, barrier.x, barrier.y, radius, -Math.PI / 2, Math.PI / 2, 40,
      gold, (_x, _y, angle) => envelope * (.25 + .75 * Math.cos(angle)));
  }

  for (const side of [-1, 1]) {
    lines.add(barrier.x, barrier.y + side * barrier.halfGap,
      barrier.x, barrier.y + side * barrier.halfHeight, sage, .28);
    lines.add(barrier.x - 3, barrier.y + side * barrier.halfGap,
      barrier.x + 3, barrier.y + side * barrier.halfGap, gold, .32);
  }
}

function startBackground(canvas) {
  const context = canvas.getContext('webgl2', {
    alpha: true, antialias: true, depth: false, powerPreference: 'low-power',
  });
  if (!context) return;

  const renderer = new WebGLRenderer({ canvas, context });
  const camera = new OrthographicCamera(0, 1, 0, 1, .1, 10);
  camera.position.z = 2;
  const scene = new Scene();
  const lines = new Lines();
  scene.add(lines.object);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let layout;
  let elapsed = 11;
  let lastFrame;
  let contextLost = false;

  function render() {
    if (!layout || contextLost) return;
    drawWaves(lines, layout, elapsed);
    layout.cables.forEach((cable, index) => drawCable(lines, cable, elapsed, index));
    layout.points.forEach(point => drawAccessPoint(lines, point));
    lines.upload();
    renderer.render(scene, camera);
  }

  function tick(now) {
    if (lastFrame === undefined) lastFrame = now - 34;
    if (now - lastFrame < 33) return;
    elapsed += Math.min(now - lastFrame, 50) / 1000;
    lastFrame = now;
    render();
  }

  function updatePlayback() {
    lastFrame = undefined;
    const play = !document.hidden && !reducedMotion.matches && !contextLost;
    renderer.setAnimationLoop(play ? tick : null);
    if (!play) render();
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    camera.right = width;
    camera.bottom = height;
    camera.updateProjectionMatrix();
    layout = createLayout(width, height);
    render();
  }

  new ResizeObserver(resize).observe(canvas);
  reducedMotion.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
  canvas.addEventListener('webglcontextlost', () => {
    contextLost = true;
    updatePlayback();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    resize();
    updatePlayback();
  });

  resize();
  updatePlayback();
}

startBackground(document.querySelector('.wifi-background'));

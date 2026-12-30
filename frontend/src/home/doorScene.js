import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  Path,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'

// The 3D corridor on the home page: a door, a waving figure, and the orb (the interviewer) behind it.
// Only the home page loads this file, so Three.js never slows down the interview.

export const WALK_MS = 1500

const ROOM = '#0c3a3a'
const WALL_NEAR_DOOR = '#4e6e5c'
const CREAM = '#fff0d9'
const DOOR = '#e58f4f'

const DOOR_W = 1.5
const DOOR_H = 2.65
const CAMERA_Y = 1.05
const CAMERA_Z = 8.9
const DOTS = 2600

const clamp01 = (n) => Math.min(1, Math.max(0, n))
const smooth = (n) => n * n * (3 - 2 * n)
const mix = (a, b, n) => a + (b - a) * n

const flat = (color, extra) => new MeshBasicMaterial({ color, ...extra })

// A wall across the corridor with an opening in it. The opening always starts at the floor.
function wall(z, openingW, openingH, color, lineOpacity) {
  const group = new Group()
  const shape = new Shape()
  shape.moveTo(-14, -4).lineTo(14, -4).lineTo(14, 12).lineTo(-14, 12).lineTo(-14, -4)
  const w = openingW / 2
  shape.holes.push(new Path().moveTo(-w, 0).lineTo(-w, openingH).lineTo(w, openingH).lineTo(w, 0).lineTo(-w, 0))
  group.add(new Mesh(new ShapeGeometry(shape), flat(color)))

  const corners = [[-w, 0], [-w, openingH], [w, openingH], [w, 0]].map(([x, y]) => new Vector3(x, y, 0.01))
  group.add(
    new Line(
      new BufferGeometry().setFromPoints(corners),
      new LineBasicMaterial({ color: '#ffd9ad', transparent: true, opacity: lineOpacity }),
    ),
  )
  group.position.z = z
  return group
}

// Light from the doorway on the floor: strong at the door, gone near the viewer.
function floorLight() {
  const geometry = new BufferGeometry()
  const w = DOOR_W / 2
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([-w, 0.01, 0, w, 0.01, 0, -w * 1.35, 0.01, 5, w * 1.35, 0.01, 5]), 3),
  )
  const c = new Color('#ffcd96')
  geometry.setAttribute(
    'color',
    new BufferAttribute(new Float32Array([0.85, 0.85, 0, 0].flatMap((alpha) => [c.r, c.g, c.b, alpha])), 4),
  )
  geometry.setIndex([0, 2, 1, 1, 2, 3])
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }))
}

function doorFrame() {
  const group = new Group()
  const t = 0.045
  const post = new BoxGeometry(t, DOOR_H + t, 0.06)
  const material = flat(CREAM)
  for (const side of [-1, 1]) {
    const mesh = new Mesh(post, material)
    mesh.position.set((side * (DOOR_W + t)) / 2, DOOR_H / 2, 0.03)
    group.add(mesh)
  }
  const top = new Mesh(new BoxGeometry(DOOR_W + t * 2, t, 0.06), material)
  top.position.set(0, DOOR_H + t / 2, 0.03)
  group.add(top)
  return group
}

// Hinged on the right, so rotating the group swings the door.
function doorLeaf() {
  const hinge = new Group()
  const leaf = new Mesh(new BoxGeometry(DOOR_W, DOOR_H, 0.05), [
    flat('#c9773b'), flat('#c9773b'), flat('#c9773b'), flat('#c9773b'), flat(DOOR), flat(DOOR),
  ])
  leaf.position.set(DOOR_W / 2, DOOR_H / 2, 0)
  const knob = new SphereGeometry(0.045, 16, 12)
  for (const side of [-1, 1]) {
    const mesh = new Mesh(knob, flat(CREAM))
    mesh.position.set(DOOR_W * 0.88, DOOR_H * 0.45, side * 0.06)
    hinge.add(mesh)
  }
  hinge.add(leaf)
  hinge.position.set(DOOR_W / 2 + 0.02, 0, 0.07)
  return hinge
}

function limb(material, radius, from, to) {
  const a = new Vector3(...from)
  const b = new Vector3(...to)
  const mesh = new Mesh(new CapsuleGeometry(radius, a.distanceTo(b), 6, 14), material)
  mesh.position.copy(a).add(b).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize())
  return mesh
}

// About 1 unit tall. No face on purpose.
function person() {
  const group = new Group()
  const upper = new Group()
  const material = flat(CREAM)
  group.add(limb(material, 0.047, [-0.065, 0.34, 0], [-0.075, 0.05, 0]))
  group.add(limb(material, 0.047, [0.065, 0.34, 0], [0.075, 0.05, 0]))
  upper.add(limb(material, 0.135, [0, 0.44, 0], [0, 0.6, 0]))
  upper.add(limb(material, 0.037, [-0.11, 0.655, 0], [-0.215, 0.53, 0]))
  upper.add(limb(material, 0.037, [-0.215, 0.53, 0], [-0.2, 0.39, 0]))
  upper.add(limb(material, 0.037, [0.11, 0.655, 0], [0.255, 0.6, 0]))
  const head = new Mesh(new SphereGeometry(0.125, 24, 18), material)
  head.position.y = 0.89
  upper.add(head)

  const forearm = new Group()
  forearm.position.set(0.255, 0.6, 0)
  forearm.add(limb(material, 0.037, [0, 0, 0], [0, 0.235, 0]))
  const hand = new Mesh(new SphereGeometry(0.052, 16, 12), material)
  hand.position.y = 0.26
  forearm.add(hand)
  upper.add(forearm)

  group.add(upper)
  return { group, upper, forearm }
}

// The orb moves on the graphics card, so 2,600 dots cost the processor almost nothing.
function orb(pixelRatio) {
  const positions = new Float32Array(DOTS * 3)
  for (let i = 0; i < DOTS; i += 1) {
    const y = 1 - (2 * (i + 0.5)) / DOTS
    const r = Math.sqrt(1 - y * y)
    const angle = i * 2.39996
    positions.set([Math.cos(angle) * r, y, Math.sin(angle) * r], i * 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, dot: { value: 10 * pixelRatio } },
    vertexShader: `
      uniform float time;
      uniform float dot;
      varying float wave;
      varying float facing;
      void main() {
        vec3 p = position;
        wave = sin(p.y * 7.0 + time * 2.6) * sin(p.x * 5.0 - time * 1.9) * sin(time * 1.3 + p.z * 3.0);
        vec4 world = modelViewMatrix * vec4(p * (1.0 + wave * 0.26), 1.0);
        facing = normalize(normalMatrix * p).z;
        gl_Position = projectionMatrix * world;
        gl_PointSize = dot * (1.0 + max(wave, 0.0) * 1.3) * (0.75 + facing * 0.25) * 2.6 / -world.z;
      }
    `,
    fragmentShader: `
      varying float wave;
      varying float facing;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        vec3 color = wave > 0.16 ? vec3(1.0, 0.655, 0.396) : wave < -0.2 ? vec3(0.624, 0.91, 0.773) : vec3(0.96, 0.95, 0.9);
        gl_FragColor = vec4(color, (0.6 + facing * 0.4) * smoothstep(0.5, 0.36, d));
      }
    `,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  return points
}

function glow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,190,128,0.42)')
  gradient.addColorStop(1, 'rgba(255,190,128,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  const sprite = new Sprite(new SpriteMaterial({ map: new CanvasTexture(canvas), depthWrite: false }))
  sprite.scale.set(3, 3, 1)
  return sprite
}

/**
 * Draws the scene inside `container` until dispose() is called.
 * With `still`, it draws one picture and never moves (for people who ask for less motion).
 * Throws if the browser has no WebGL.
 */
export function createDoorScene(container, { still = false } = {}) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
  renderer.setPixelRatio(pixelRatio)
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
  container.appendChild(renderer.domElement)

  const scene = new Scene()
  scene.background = new Color(ROOM)
  const camera = new PerspectiveCamera(35, 1, 0.05, 60)

  const near = new Color(WALL_NEAR_DOOR)
  const far = new Color('#17403e')
  const shade = (n) => near.clone().lerp(far, n)
  scene.add(wall(0, DOOR_W, DOOR_H, shade(0), 0))
  for (let i = 1; i <= 5; i += 1) {
    scene.add(wall(0.7 + i * 0.9, 3.5 + i * 0.3, 3 + i * 0.2, shade(i / 5.4), 0.34 - i * 0.045))
  }

  const floor = new Mesh(new PlaneGeometry(28, 9), flat('#2b5550', { side: DoubleSide }))
  floor.rotation.x = -Math.PI / 2
  floor.position.z = 4.5
  scene.add(floor, floorLight(), doorFrame())

  const door = doorLeaf()
  const figure = person()
  figure.group.scale.setScalar(1.02)
  const interviewer = orb(pixelRatio)
  const halo = glow()
  scene.add(door, figure.group, halo, interviewer)

  let width = 1
  let height = 1
  let wide = true
  let pointerX = 0
  let pointerY = 0
  let lookX = 0
  let lookY = 0
  let started = 0
  let walkStarted = 0
  let frame = 0
  let visible = true

  function draw(now) {
    if (!started) started = now
    const seconds = still ? 2 : (now - started) / 1000
    const walk = walkStarted ? smooth(clamp01((now - walkStarted) / WALK_MS)) : 0
    const opened = still ? 1 : smooth(clamp01((seconds - 0.25) / 1.3))

    lookX += (pointerX - lookX) * 0.06
    lookY += (pointerY - lookY) * 0.06

    // The scene sits to the right of the text (above it on a phone) and centres itself while walking in.
    const shiftX = wide ? -0.205 * (1 - walk) : 0
    const shiftY = wide ? 0.02 : 0.15 * (1 - walk)
    camera.setViewOffset(width, height, shiftX * width, shiftY * height, width, height)
    camera.position.set(lookX * 0.3 * (1 - walk), CAMERA_Y - lookY * 0.12 * (1 - walk), mix(CAMERA_Z, -0.3, walk))

    door.rotation.y = -mix(Math.PI, 0.95 - lookX * 0.12, opened)

    figure.group.position.set(-0.36 - walk * 2.4, 0, 0.75)
    const bounce = still ? 0 : Math.abs(Math.sin(seconds * 3)) * 0.018
    figure.upper.position.y = bounce
    figure.upper.rotation.z = still ? 0 : Math.sin(seconds * 3) * 0.03
    figure.forearm.rotation.z = still ? -0.35 : -0.3 - Math.sin(seconds * 7) * 0.42

    const size = 0.56 * (0.4 + 0.6 * opened)
    interviewer.scale.setScalar(size)
    interviewer.position.set(0, mix(1.68, CAMERA_Y + 0.1, walk), mix(-1.2, -5, walk))
    interviewer.rotation.set(lookY * 0.3, seconds * 0.18 + lookX * 0.5, 0)
    interviewer.material.uniforms.time.value = seconds
    halo.position.copy(interviewer.position)
    halo.position.z -= 0.9

    renderer.render(scene, camera)
  }

  function loop(now) {
    draw(now)
    frame = visible ? requestAnimationFrame(loop) : 0
  }

  function resize() {
    width = Math.max(1, container.clientWidth)
    height = Math.max(1, container.clientHeight)
    wide = width >= 768
    camera.aspect = width / height
    camera.fov = wide ? 35 : 50
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    draw(performance.now())
  }

  function onPointer(event) {
    pointerX = (event.clientX / window.innerWidth) * 2 - 1
    pointerY = (event.clientY / window.innerHeight) * 2 - 1
  }

  const sizes = new ResizeObserver(resize)
  sizes.observe(container)
  resize()

  // Nothing is drawn while the picture is scrolled out of view.
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible && !frame && !still) frame = requestAnimationFrame(loop)
  })
  if (!still) {
    seen.observe(container)
    window.addEventListener('pointermove', onPointer, { passive: true })
    frame = requestAnimationFrame(loop)
  }

  return {
    walkIn() {
      if (!walkStarted) walkStarted = performance.now()
    },
    dispose() {
      cancelAnimationFrame(frame)
      visible = false
      sizes.disconnect()
      seen.disconnect()
      window.removeEventListener('pointermove', onPointer)
      scene.traverse((object) => {
        object.geometry?.dispose()
        for (const material of [object.material].flat()) {
          material?.map?.dispose()
          material?.dispose()
        }
      })
      renderer.dispose()
      // Frees the graphics card for the face tracker on the Session page.
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}

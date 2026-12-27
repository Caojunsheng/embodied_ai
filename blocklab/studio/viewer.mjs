import * as T from 'three'
import { OrbitControls } from '/orbit'
import { V, base, elbowPoint, dock, grip, sample } from '../assembly.mjs'
import { shapes, orientation } from './model.mjs'

export function workcell(host) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(33, 1, 0.03, 150)
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  host.append(renderer.domElement)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const orbit = new OrbitControls(camera, renderer.domElement)
  orbit.maxPolarAngle = 1.54
  orbit.maxDistance = 78
  orbit.minDistance = 1.25
  let dirty = true,
    view = 0
  const draw = () => {
    dirty = true
  }
  orbit.addEventListener('change', draw)
  const sun = new T.DirectionalLight(0xfff5df, 2.17)
  sun.position.set(-5, 14, 8)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.1, far: 44 })
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = 0.011
  sun.shadow.bias = -0.00018
  const rim = new T.DirectionalLight(0xf7fcff, 1.1)
  rim.position.set(4, 6, -10)
  scene.add(new T.HemisphereLight(0xf7ffff, 0xd4dee6, 1.86), sun, rim)

  const ink = 0x19323e,
    white = 0xf4f6f0,
    teal = 0x137f79,
    accent = 0xff7d42
  const steel = 0x819198
  const vertical = V(0, 1, 0)
  function mesh(g, c, x = 0, y = 0, z = 0, parent = scene) {
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ color: c, roughness: 0.56, metalness: c === steel ? 0.48 : 0.06 })
    )
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (w, h, d, ...args) => mesh(new T.BoxGeometry(w, h, d), ...args)
  const cyl = (r, h, ...args) => mesh(new T.CylinderGeometry(r, r, h, 32), ...args)
  // Flanged base, bolted shoulders, elbow, forearm and two independent sliding fingers.
  box(19, 0.52, 12.95, ink, 0, -0.34, 0)
  box(18.97, 0.1, 12.93, teal, 0, -0.14, 0)
  box(18.94, 0.1, 12.9, 0xf3f6f4, 0, -0.05, 0)
  box(13.28, 0.01, 9.46, 0xdde9e8, 0.82, 0, 0)
  const grid = []
  for (let x = -5.5; x <= 7.51; x += 0.5) grid.push(V(x, 0.008, -4.5), V(x, 0.008, 4.5))
  for (let z = -4.5; z <= 4.5; z += 0.5) grid.push(V(-5.5, 0.008, z), V(7.5, 0.008, z))
  scene.add(
    new T.LineSegments(
      new T.BufferGeometry().setFromPoints(grid),
      new T.LineBasicMaterial({ color: 0x9bbdbc, transparent: true, opacity: 0.63 })
    )
  )
  for (const x of [-5.55, 7.55])
    for (const z of [-4.52, 4.52]) {
      box(0.53, 0.013, 0.044, teal, x + Math.sign(0.5 - x) * 0.23, 0.009, z)
      box(0.044, 0.013, 0.52, teal, x, 0.009, z - Math.sign(z) * 0.23)
    }
  for (const x of [-8.97, 8.97]) for (const z of [-6, 6]) cyl(0.085, 0.027, steel, x, 0, z)
  box(3.64, 0.062, 3.65, ink, dock.x, 0.03, dock.z)
  box(3.44, 0.01, 3.44, 0xa5bfbe, dock.x, 0.064, dock.z)
  for (const s of [-1, 1]) {
    box(0.92, 0.014, 0.063, teal, dock.x, 0.07, dock.z + s * 1.62)
    box(0.063, 0.014, 0.92, teal, dock.x + s * 1.62, 0.07, dock.z)
  }
  const pedestal = [
    cyl(0.94, 0.22, ink, 0, 0.11, base.z),
    cyl(0.79, 0.19, steel, 0, 0.27, base.z),
    cyl(0.71, 0.54, white, 0, 0.59, base.z),
    cyl(0.73, 0.083, teal, 0, 0.74, base.z)
  ]
  const joints = [0.46, 0.42, 0.265].map((r) => {
    const group = new T.Group()
    scene.add(group)
    const hub = cyl(r, r * 1.7, ink, 0, 0, 0, group)
    hub.rotation.z = Math.PI / 2
    for (const s of [-1, 1]) {
      const ring = cyl(r * 0.78, r * 0.17, white, s * r * 0.85, 0, 0, group)
      ring.rotation.z = Math.PI / 2
      const cap = cyl(r * 0.46, r * 0.18, teal, s * r * 0.92, 0, 0, group)
      cap.rotation.z = Math.PI / 2
    }
    return group
  })
  const links = [0.287, 0.23].map((r, i) => {
    const g = new T.Group()
    scene.add(g)
    cyl(r, 1, white, 0, 0, 0, g)
    for (const s of [-1, 1]) {
      cyl(r * 1.11, 0.11, ink, 0, 0.434 * s, 0, g)
      cyl(r * 1.12, 0.018, teal, 0, 0.374 * s, 0, g)
    }
    box(r * 0.52, 0.52, r * 0.08, i ? steel : teal, 0, 0, r * 0.98, g)
    return g
  })
  const hand = new T.Group()
  scene.add(hand)
  const rail = box(1, 1, 1, ink, 0, 0, 0, hand)
  const palm = box(1, 1, 1, teal, 0, 0, 0, hand)
  const socket = cyl(0.16, 0.25, steel, 0, 0, 0, hand)
  const fingers = [-1, 1].map(() => {
    const jaw = box(1, 1, 1, steel, 0, 0, 0, hand)
    const pad = box(1, 1, 1, accent, 0, 0, 0, hand)
    return { jaw, pad }
  })

  // Keep the arm visible during every placement and in the workbench overview.
  function inspection(finished) {
    const showArm = !(finished && (model?.comparison || model?.reviewed) && (view === 1 || view === 2))
    for (const piece of [...pedestal, ...links, ...joints, hand]) piece.visible = showArm
  }
  function arm(pos, closed = 0, width = 0.78, height = 0.68, q = new T.Quaternion()) {
    const gap = 0.15 * (1 - closed)
    const thickness = Math.max(0.035, Math.min(0.105, width * 0.21))
    const len = height * 0.54 + 0.115
    const lift = height / 2 + 0.2
    hand.position.copy(pos)
    hand.quaternion.copy(q)
    rail.position.y = lift - 0.064
    rail.scale.set(0.27, 0.106, width + gap * 2 + 0.28)
    palm.position.y = lift + 0.042
    palm.scale.set(0.36, 0.13, 0.51)
    socket.position.y = lift + 0.212
    fingers.forEach(({ jaw, pad }, i) => {
      const s = i ? 1 : -1,
        z = width / 2 + gap
      const at = lift - 0.107 - len / 2
      jaw.scale.set(0.128, len, thickness)
      jaw.position.set(0, at, s * (z + 0.025 + thickness / 2))
      pad.scale.set(0.14, Math.min(len, 0.21), 0.025)
      pad.position.set(0, at - len / 2 + Math.min(0.1, len / 2), s * (z + 0.0125))
    })
    const wrist = V(0, lift + 0.395, 0)
      .applyQuaternion(q)
      .add(pos)
    const elbow = elbowPoint(wrist),
      pts = [base, elbow, wrist]
    const azimuth = Math.atan2(wrist.x - base.x, wrist.z - base.z)
    pts.forEach((v, i) => {
      joints[i].position.copy(v)
      joints[i].rotation.y = azimuth
    })
    links.forEach((g, i) => {
      const d = pts[i + 1].clone().sub(pts[i])
      g.position.copy(pts[i]).lerp(pts[i + 1], 0.5)
      g.scale.y = d.length()
      g.quaternion.setFromUnitVectors(vertical, d.normalize())
    })
    draw()
  }
  const home = V(dock.x, 2.1, dock.z)
  arm(home)
  const mat = new T.MeshStandardMaterial({ roughness: 0.68 })
  let batches = [],
    model = null,
    active = -1,
    grasp = null,
    visible = 0
  const piece = mesh(shapes.box, white)
  piece.visible = false
  function clear() {
    for (const { mesh } of batches) {
      scene.remove(mesh)
      mesh.dispose()
    }
    batches = []
    piece.visible = false
    model = null
    active = -1
    visible = 0
    inspection(false)
    arm(home)
    draw()
  }
  function mount(m) {
    clear()
    model = m
    const slots = new Map()
    const matrix = new T.Matrix4()
    m.parts.forEach((p, i) => {
      if (!slots.has(p.shape)) slots.set(p.shape, [])
      slots.get(p.shape).push(i)
    })
    for (const [shape, indices] of slots) {
      const obj = new T.InstancedMesh(shapes[shape], mat, indices.length)
      indices.forEach((i, n) => {
        const p = m.parts[i]
        matrix.compose(V(...p.pos), orientation(p), V(...p.dim))
        obj.setMatrixAt(n, matrix)
        obj.setColorAt(n, new T.Color('#' + p.color))
      })
      obj.castShadow = obj.receiveShadow = true
      obj.frustumCulled = false
      obj.count = 0
      scene.add(obj)
      batches.push({ mesh: obj, indices })
    }
    draw()
  }
  function show(n) {
    if (n === visible) return
    for (const { mesh, indices } of batches) {
      let a = 0,
        b = indices.length
      while (a < b) {
        const mid = (a + b) >> 1
        if (indices[mid] < n) a = mid + 1
        else b = mid
      }
      mesh.count = a
      mesh.boundingSphere = null
    }
    visible = n
    draw()
  }
  function animate(index, fraction = 0) {
    inspection(index === model.parts.length)
    if (index === model.parts.length) {
      show(index)
      active = -1
      piece.visible = false
      arm(home)
      return { phase: 8, placed: true }
    }
    if (active !== index) {
      const p = model.parts[index]
      piece.geometry = shapes[p.shape]
      piece.scale.set(...p.dim)
      piece.material.color.set('#' + p.color)
      grasp = grip(p)
      active = index
    }
    const state = sample(grasp, model.clearance, fraction)
    show(index + Number(state.placed))
    piece.visible = !state.placed
    if (piece.visible) {
      piece.position.copy(state.attached ? state.pos : grasp.origin)
      piece.quaternion.copy(state.attached ? state.rotation : grasp.stock)
    }
    arm(state.pos, state.closed, grasp.width, grasp.height, state.q)
    return state
  }
  function frame(v = view) {
    view = v
    inspection(active < 0)
    const a = camera.aspect
    const height = model ? model.clearance - 1.52 : 4
    const center = V(0.68, height / 2, 0)
    if (v === 0) center.set(-0.2, 2.55, 0)
    if (v === 3) center.set(dock.x, 1, dock.z)
    const dir = [V(0.34, 0.61, 1), V(0.48, 0.4, 1), V(0, 1, 0.001), V(0.4, 0.4, 1)][v]
    const distance = [
      Math.max(28.45, 39 / a),
      Math.max(13.6, Math.min(23, 12 + height * 1.68), 25 / a),
      Math.max(19, 26 / a),
      Math.max(7.6, 9 / a)
    ][v]
    if (model?.name === '上海东方明珠电视塔' && v === 1) {
      center.set(0.85, 2.12, 0.22)
      camera.position
        .copy(
          V(0.19, 0.125, 1)
            .normalize()
            .multiplyScalar(Math.max(13.9, 5 / a))
        )
        .add(center)
    } else if (model?.comparison && (v === 1 || v === 2)) {
      center.set(0.85, v === 1 ? 1.87 : 1.6, 0.22)
      const angle = v === 1 ? V(0.31, 0.32, 1) : V(0, 1, 0.0001)
      const reach = Math.max(v === 1 ? 16.55 : 21, 19 / a)
      camera.position.copy(angle.normalize().multiplyScalar(reach)).add(center)
    } else camera.position.copy(dir.normalize().multiplyScalar(distance)).add(center)
    orbit.target.copy(center)
    orbit.update()
    draw()
  }
  new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    frame()
  }).observe(host)
  function render() {
    if (dirty) {
      renderer.render(scene, camera)
      dirty = false
    }
  }
  let down
  const ray = new T.Raycaster()
  host.onpointerdown = (e) => {
    down = [e.clientX, e.clientY]
  }
  const api = {
    scene,
    renderer,
    camera,
    arm,
    home,
    mesh,
    box,
    cyl,
    clear,
    mount,
    animate,
    frame,
    draw,
    render,
    piece,
    get placed() {
      return visible
    },
    get batches() {
      return batches
    },
    hand,
    zoom(f) {
      camera.position.sub(orbit.target).multiplyScalar(f).add(orbit.target)
      orbit.update()
      draw()
    },
    onSelect: null
  }
  host.onpointerup = (e) => {
    if (!model || !down || e.button !== 0 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4)
      return
    const rect = host.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height
      ),
      camera
    )
    const hit = ray.intersectObjects(
      batches.map((b) => b.mesh),
      false
    )[0]
    api.onSelect?.(hit ? batches.find((b) => b.mesh === hit.object).indices[hit.instanceId] : null)
  }
  return api
}

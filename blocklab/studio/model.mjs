import * as T from 'three'

const roof = new T.Shape()
roof.moveTo(-0.5, -0.5)
roof.lineTo(0.5, -0.5)
roof.lineTo(0, 0.5)
roof.closePath()
const arch = new T.Shape()
arch.moveTo(-0.5, -0.5)
arch.lineTo(-0.33, -0.5)
arch.absarc(0, -0.09, 0.33, Math.PI, 0, true)
arch.lineTo(0.33, -0.5)
arch.lineTo(0.5, -0.5)
arch.lineTo(0.5, 0.5)
arch.lineTo(-0.5, 0.5)
arch.closePath()
export const shapes = {
  arch: new T.ExtrudeGeometry(arch, { depth: 1, bevelEnabled: false, curveSegments: 20 }).translate(
    0,
    0,
    -0.5
  ),
  box: new T.BoxGeometry(),
  cyl: new T.CylinderGeometry(0.5, 0.5, 1, 32),
  rod: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  ball: new T.SphereGeometry(0.5, 24, 16),
  cone: new T.ConeGeometry(0.5, 1, 32),
  roof: new T.ExtrudeGeometry(roof, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
}
const up = new T.Vector3(0, 1, 0)
export function orientation(p) {
  const q = new T.Quaternion()
  return p.direction
    ? q.setFromUnitVectors(up, new T.Vector3(...p.direction).normalize())
    : q.setFromEuler(new T.Euler(...p.rotation))
}
// Shared geometry + materials. Each part remains an editable node, even on
// readers that don't implement the EXT_mesh_gpu_instancing extension.
export function glb({ name, groups, parts }) {
  const doc = {
    asset: { version: '2.0', generator: 'Blocklab' },
    scene: 0,
    scenes: [{ name, nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    buffers: [{ byteLength: 0 }],
    bufferViews: [],
    accessors: []
  }
  const chunks = [],
    size = doc.buffers[0],
    primitives = {},
    materials = new Map(),
    meshes = new Map()
  const add = (array, bounds = {}) => {
    chunks.push(array)
    const bufferView =
      doc.bufferViews.push({
        buffer: 0,
        target: 34962,
        byteOffset: size.byteLength,
        byteLength: array.byteLength
      }) - 1
    size.byteLength += array.byteLength
    return (
      doc.accessors.push({
        bufferView,
        componentType: 5126,
        count: array.length / 3,
        type: 'VEC3',
        ...bounds
      }) - 1
    )
  }
  for (const g of groups) doc.scenes[0].nodes.push(doc.nodes.push({ name: g.name, children: [] }) - 1)
  for (const [i, p] of parts.entries()) {
    const { shape, color } = p,
      key = shape + color
    if (!primitives[shape]) {
      const src = shapes[shape],
        geom = src.index ? src.toNonIndexed() : src
      geom.computeBoundingBox()
      const { min, max } = geom.boundingBox
      primitives[shape] = {
        POSITION: add(geom.attributes.position.array, { min: min.toArray(), max: max.toArray() }),
        NORMAL: add(geom.attributes.normal.array)
      }
    }
    if (!materials.has(color))
      materials.set(
        color,
        doc.materials.push({
          name: '#' + color,
          pbrMetallicRoughness: {
            baseColorFactor: [...new T.Color('#' + color).toArray(), 1],
            metallicFactor: 0,
            roughnessFactor: 0.76
          }
        }) - 1
      )
    if (!meshes.has(key))
      meshes.set(
        key,
        doc.meshes.push({
          primitives: [{ attributes: primitives[shape], material: materials.get(color) }]
        }) - 1
      )
    const node = {
      name: shape + ' ' + (i + 1),
      mesh: meshes.get(key),
      translation: p.pos,
      rotation: orientation(p).toArray(),
      scale: p.dim
    }
    doc.nodes[p.group].children.push(doc.nodes.push(node) - 1)
  }
  const json = new TextEncoder().encode(JSON.stringify(doc)),
    j = Math.ceil(json.length / 4) * 4
  const buf = new Uint8Array(28 + j + size.byteLength),
    view = new DataView(buf.buffer)
  const header = (offset, ...vals) => vals.forEach((v, i) => view.setUint32(offset + 4 * i, v, true))
  header(0, 0x46546c67, 2, buf.length, j, 0x4e4f534a)
  buf.fill(32, 20, 20 + j)
  buf.set(json, 20)
  header(j + 20, size.byteLength, 0x004e4942)
  let off = 28 + j
  for (const a of chunks) {
    buf.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), off)
    off += a.byteLength
  }
  return buf
}

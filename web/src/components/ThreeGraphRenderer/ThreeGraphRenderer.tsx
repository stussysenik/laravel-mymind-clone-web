/**
 * Three.js 3D Graph Renderer
 *
 * Philosophy (iA Writer · Things · Notion):
 *   - OrthographicCamera: flat 2D feel when quaternion tilt is near identity
 *   - Full quaternion trackball: drag anywhere to orbit on all axes, no gimbal lock
 *   - Compass Rose: 5 named orientation presets with slerp animation
 *   - Scroll / pinch = zoom only (never orbit)
 *   - Momentum: last-frame angular velocity decays at 0.92 per frame
 *   - Z-stratification by type gives spatial meaning without clutter
 *   - Custom GLSL ShaderMaterial: circle SDF + signed-distance AA + rim glow
 *   - Raycaster-based pointer events: hover, click (tap), long-press (300 ms / 10 px)
 *
 * Simulation: d3-force-3d numDimensions(3) with weak z-force per type.
 *
 * Camera strategy (Ken Shoemake, Graphics Gems IV, 1992):
 *   A single THREE.Quaternion represents full camera orientation.
 *   Drag events compute a delta quaternion via cross-product of normalized
 *   screen vectors mapped to a virtual arcball sphere — continuous, lock-free.
 */

import { useEffect, useRef, useCallback, useState, forwardRef, useImperativeHandle } from 'react'

import type { GraphNode } from 'src/lib/graph'
import type { GraphRendererProps } from 'src/lib/graph-renderer-types'
import { haptic } from 'src/lib/haptics'

export interface ThreeGraphRendererHandle {
  frameTo(center: { x: number; y: number }, radius: number): void
}

const TYPE_Z: Record<string, number> = {
  article:  0,
  note:     20,
  image:   -20,
  book:     40,
  video:   -40,
  social:   10,
  product: -10,
  movie:   -30,
}

const TYPE_COLORS: Record<string, number> = {
  article: 0x3b82f6,
  social:  0x1da1f2,
  video:   0xef4444,
  note:    0xf59e0b,
  image:   0x8b5cf6,
  book:    0x10b981,
  movie:   0xf97316,
  product: 0x6b7280,
}

const NODE_VERT = /* glsl */`
  uniform float uSize;
  attribute float aIndex;
  varying vec3 vColor;
  uniform vec3 uColors[128];

  void main() {
    vColor = uColors[int(aIndex)];
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * (300.0 / -mvPos.z);
    gl_Position = projectionMatrix * mvPos;
  }
`

const NODE_FRAG = /* glsl */`
  varying vec3 vColor;
  uniform float uHover;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float circle = 1.0 - smoothstep(0.45, 0.5, d);
    float rim    = smoothstep(0.38, 0.42, d) * (1.0 - smoothstep(0.44, 0.5, d));
    vec3 col = mix(vColor, vec3(1.0), rim * 0.4);
    gl_FragColor = vec4(col, circle);
    if (gl_FragColor.a < 0.01) discard;
  }
`

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ThreeType = any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type D3Sim = any

const ORBIT_R = 600
const TRACKBALL_SENSITIVITY = 1.8
const MOMENTUM_DECAY = 0.92
const MOMENTUM_THRESHOLD = 0.0005
const SLERP_DURATION = 400

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]
}

function typeHex(type: string, colorHex?: string): number {
  if (colorHex && colorHex.startsWith('#') && colorHex.length === 7) {
    return parseInt(colorHex.slice(1), 16)
  }
  return TYPE_COLORS[type] ?? 0x6b7280
}

// Map a screen point to a hemisphere surface (arcball projection)
function screenToArcball(x: number, y: number, w: number, h: number): [number, number, number] {
  const vx = (2 * x - w) / Math.min(w, h)
  const vy = (h - 2 * y) / Math.min(w, h)
  const d2 = vx * vx + vy * vy
  const vz = d2 > 1 ? 0 : Math.sqrt(1 - d2)
  const len = Math.sqrt(vx * vx + vy * vy + vz * vz)
  return [vx / len, vy / len, vz / len]
}

// Named quaternion presets for the compass rose
// Each is [x, y, z, w] — THREE.Quaternion format
const COMPASS_PRESETS = {
  top:   { label: 'Top',   euler: [-Math.PI / 2, 0, 0] },
  front: { label: 'Front', euler: [0, 0, 0] },
  left:  { label: 'Left',  euler: [0, -Math.PI / 2, 0] },
  right: { label: 'Right', euler: [0, Math.PI / 2, 0] },
  iso:   { label: 'Iso',   euler: [-Math.PI / 4, Math.PI / 4, 0] },
} as const

type PresetKey = keyof typeof COMPASS_PRESETS

// Dot positions for the + cross pattern (dx, dy in px from center)
const ROSE_DOTS: { key: PresetKey; dx: number; dy: number }[] = [
  { key: 'top',   dx:  0, dy: -18 },
  { key: 'left',  dx: -18, dy:  0 },
  { key: 'front', dx:  0, dy:   0 },
  { key: 'right', dx: 18, dy:   0 },
  { key: 'iso',   dx:  0, dy:  18 },
]

export const ThreeGraphRenderer = forwardRef<ThreeGraphRendererHandle, GraphRendererProps>(
function ThreeGraphRenderer({
  nodes,
  links,
  dimensions,
  onNodeClick,
  onNodeHover,
  onEngineStop,
  darkMode,
  initialTilt = 0,
  onLongPressNode,
}, ref) {
  const canvasRef      = useRef<HTMLCanvasElement>(null)
  const rendererRef    = useRef<ThreeType>(null)
  const sceneRef       = useRef<ThreeType>(null)
  const orthoCamRef    = useRef<ThreeType>(null)
  const perspCamRef    = useRef<ThreeType>(null)
  const threeRef       = useRef<ThreeType>(null)
  const simNodesRef    = useRef<ThreeType[]>([])
  const pointCloudRef  = useRef<ThreeType>(null)
  const raycasterRef   = useRef<ThreeType>(null)
  const simRef         = useRef<D3Sim>(null)
  const rafRef         = useRef<number>(0)

  // frameTo animation state
  const frameToTargetRef = useRef<{
    fromX: number; fromY: number
    toX: number;   toY: number
    startTime: number
  } | null>(null)

  // ── Quaternion trackball state ────────────────────────────────────────────
  // quatRef holds the current full-sphere camera orientation.
  // Initialized to identity (flat top-down view).
  const quatRef        = useRef<ThreeType>(null) // THREE.Quaternion
  const targetQuatRef  = useRef<ThreeType>(null) // slerp target for compass presets
  const slerpStartRef  = useRef<ThreeType>(null) // slerp start quaternion
  const slerpStartTime = useRef<number>(0)
  const isSlerpingRef  = useRef(false)

  // Angular momentum for spin-after-release
  const momentumAxis  = useRef<[number, number, number]>([0, 0, 0])
  const momentumAngle = useRef(0)
  const isMomentumActive = useRef(false)

  // Whether in 3D orbit mode (vs flat 2D pan-only)
  const [is3D, setIs3D] = useState(initialTilt > 0)
  const is3DRef = useRef(initialTilt > 0)

  // Shared camera state — pan center + zoom span
  const cameraStateRef    = useRef({ cx: 0, cy: 0, span: 600 })
  const userInteractedRef = useRef(false)

  // Hover state for compass rose
  const [hoveredPreset, setHoveredPreset] = useState<PresetKey | null>(null)
  const [activePreset, setActivePreset]   = useState<PresetKey>('front')

  const onClickRef         = useRef(onNodeClick)
  const onHoverRef         = useRef(onNodeHover)
  const onEngineStopRef    = useRef(onEngineStop)
  const onLongPressRef     = useRef(onLongPressNode)
  onClickRef.current       = onNodeClick
  onHoverRef.current       = onNodeHover
  onEngineStopRef.current  = onEngineStop
  onLongPressRef.current   = onLongPressNode

  const init = useCallback(async () => {
    if (!canvasRef.current) return
    const { width, height } = dimensions
    const cx = width / 2
    const cy = height / 2

    const THREE: ThreeType = await import('three')
    threeRef.current = THREE

    // Initialize quaternion to identity (front view)
    if (!quatRef.current) {
      quatRef.current = new THREE.Quaternion()
    }
    targetQuatRef.current = new THREE.Quaternion()
    slerpStartRef.current = new THREE.Quaternion()

    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      alpha: true,
    })
    renderer.setSize(width, height)
    renderer.setPixelRatio(window.devicePixelRatio || 1)
    renderer.setClearColor(0x000000, 0)
    rendererRef.current = renderer

    const scene = new THREE.Scene()
    sceneRef.current = scene

    const orthoCam = new THREE.OrthographicCamera(
      -width / 2, width / 2, height / 2, -height / 2, -1000, 2000
    )
    orthoCam.position.set(cx, cy, ORBIT_R)
    orthoCam.lookAt(cx, cy, 0)
    orthoCam.updateProjectionMatrix()
    orthoCamRef.current = orthoCam

    const perspCam = new THREE.PerspectiveCamera(60, width / height, 0.1, 10000)
    perspCam.position.set(cx, cy, ORBIT_R)
    perspCam.lookAt(cx, cy, 0)
    perspCam.updateProjectionMatrix()
    perspCamRef.current = perspCam

    const raycaster = new THREE.Raycaster()
    raycaster.params.Points = { threshold: 12 }
    raycasterRef.current = raycaster

    scene.add(new THREE.AmbientLight(0xffffff, 0.8))

    const d3 = await import('d3-force-3d')

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const simNodes: any[] = nodes.map((n, i) => ({
      id: n.id,
      title: n.title,
      type: n.type,
      color: n.color,
      connections: n.connections,
      tags: n.tags ?? [],
      x: (n as unknown as { x?: number }).x ?? cx + Math.cos((i / nodes.length) * 2 * Math.PI) * (Math.min(width, height) * 0.35),
      y: (n as unknown as { y?: number }).y ?? cy + Math.sin((i / nodes.length) * 2 * Math.PI) * (Math.min(width, height) * 0.35),
      z: TYPE_Z[n.type] ?? 0,
      _idx: i,
    }))
    simNodesRef.current = simNodes

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const simLinks: any[] = links.map((l) => ({
      source: l.source,
      target: l.target,
      weight: l.weight,
    }))

    const sim: D3Sim = d3
      .forceSimulation(simNodes, 3)
      .force('charge',  d3.forceManyBody().strength(-25).distanceMax(200))
      .force('link',    d3.forceLink(simLinks).id((n: { id: string }) => n.id).distance((l: { weight: number }) => 30 + (1 / (l.weight || 1)) * 40))
      .force('cx',      d3.forceX(cx).strength(0.12))
      .force('cy',      d3.forceY(cy).strength(0.12))
      .force('zTarget', d3.forceZ((n: { type: string }) => TYPE_Z[n.type] ?? 0).strength(0.3))
      .alphaDecay(0.02)
      .on('end', () => onEngineStopRef.current())

    simRef.current = sim

    const MAX_NODES = simNodes.length
    const positions = new Float32Array(MAX_NODES * 3)
    const indices   = new Float32Array(MAX_NODES)
    const colors    = new Array(Math.min(MAX_NODES, 128)).fill(null).flatMap((_, i) => {
      const sn = simNodes[i]
      if (!sn) return [0.42, 0.42, 0.42]
      return hexToRgb(typeHex(sn.type, sn.color))
    })

    simNodes.forEach((sn, i) => {
      positions[i * 3    ] = sn.x
      positions[i * 3 + 1] = sn.y
      positions[i * 3 + 2] = sn.z
      indices[i] = i < 128 ? i : 127
    })

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aIndex',   new THREE.BufferAttribute(indices, 1))

    const uColors: ThreeType[] = []
    for (let i = 0; i < 128; i++) {
      uColors.push(new THREE.Vector3(colors[i * 3] ?? 0.42, colors[i * 3 + 1] ?? 0.42, colors[i * 3 + 2] ?? 0.42))
    }

    const nodeMat = new THREE.ShaderMaterial({
      vertexShader: NODE_VERT,
      fragmentShader: NODE_FRAG,
      uniforms: {
        uSize:   { value: 20 },
        uHover:  { value: -1 },
        uColors: { value: uColors },
      },
      transparent: true,
      depthWrite: false,
    })

    const pointCloud = new THREE.Points(geo, nodeMat)
    scene.add(pointCloud)
    pointCloudRef.current = pointCloud

    const edgeGeo  = new THREE.BufferGeometry()
    const edgePos  = new Float32Array(simLinks.length * 6)
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePos, 3))

    const edgeMat = new THREE.LineBasicMaterial({
      color: darkMode ? 0x6b7280 : 0xa09080,
      transparent: true,
      opacity: 0.55,
    })
    const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat)
    scene.add(edgeLines)

    const posAttr     = geo.getAttribute('position') as ThreeType
    const edgePosAttr = edgeGeo.getAttribute('position') as ThreeType

    userInteractedRef.current = false
    cameraStateRef.current    = { cx, cy, span: Math.min(width, height) }

    function animate() {
      rafRef.current = requestAnimationFrame(animate)

      // Update node positions from simulation
      simNodes.forEach((sn, i) => {
        posAttr.setXYZ(i, sn.x ?? 0, sn.y ?? 0, sn.z ?? 0)
      })
      posAttr.needsUpdate = true

      simLinks.forEach((link, i) => {
        const sx = link.source.x ?? 0, sy = link.source.y ?? 0, sz = link.source.z ?? 0
        const tx = link.target.x ?? 0, ty = link.target.y ?? 0, tz = link.target.z ?? 0
        edgePosAttr.setXYZ(i * 2,     sx, sy, sz)
        edgePosAttr.setXYZ(i * 2 + 1, tx, ty, tz)
      })
      edgePosAttr.needsUpdate = true

      // Auto zoom-to-fit: disabled once user interacts
      if (!userInteractedRef.current && simNodes.length > 0) {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
        for (const sn of simNodes) {
          if (sn.x < minX) minX = sn.x
          if (sn.x > maxX) maxX = sn.x
          if (sn.y < minY) minY = sn.y
          if (sn.y > maxY) maxY = sn.y
        }
        const graphCX   = (minX + maxX) / 2
        const graphCY   = (minY + maxY) / 2
        const graphSpan = Math.max(maxX - minX, maxY - minY) * 1.1
        cameraStateRef.current.cx   += (graphCX   - cameraStateRef.current.cx)   * 0.08
        cameraStateRef.current.cy   += (graphCY   - cameraStateRef.current.cy)   * 0.08
        cameraStateRef.current.span += (graphSpan - cameraStateRef.current.span) * 0.08
      }

      // Apply ortho frustum from shared camera state
      const { cx: camCX, cy: camCY, span: camSpan } = cameraStateRef.current
      const hs = camSpan / 2
      orthoCam.left   = camCX - hs
      orthoCam.right  = camCX + hs
      orthoCam.top    = camCY + hs
      orthoCam.bottom = camCY - hs
      orthoCam.position.set(camCX, camCY, ORBIT_R)
      orthoCam.lookAt(camCX, camCY, 0)
      orthoCam.updateProjectionMatrix()

      // ── Quaternion slerp for compass preset transitions ────────────────────
      if (isSlerpingRef.current && targetQuatRef.current && slerpStartRef.current) {
        const elapsed  = Date.now() - slerpStartTime.current
        const t        = Math.min(elapsed / SLERP_DURATION, 1)
        const eased    = 1 - Math.pow(1 - t, 3) // ease-out cubic
        quatRef.current.slerpQuaternions(slerpStartRef.current, targetQuatRef.current, eased)
        if (t >= 1) isSlerpingRef.current = false
      }

      // ── Momentum spin (decays after pointer release) ──────────────────────
      if (isMomentumActive.current && !isSlerpingRef.current && is3DRef.current) {
        momentumAngle.current *= MOMENTUM_DECAY
        if (Math.abs(momentumAngle.current) < MOMENTUM_THRESHOLD) {
          isMomentumActive.current = false
        } else {
          const [ax, ay, az] = momentumAxis.current
          const dq = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(ax, ay, az),
            momentumAngle.current
          )
          quatRef.current.premultiply(dq)
        }
      }

      // ── Apply quaternion camera orbit ─────────────────────────────────────
      const activeCam: ThreeType = is3DRef.current ? perspCam : orthoCam

      if (is3DRef.current && quatRef.current) {
        const orbitDist = Math.max(ORBIT_R, camSpan * 0.75)
        // Base direction is [0, 0, orbitDist] rotated by quaternion
        const dir = new THREE.Vector3(0, 0, orbitDist).applyQuaternion(quatRef.current)
        perspCam.position.set(camCX + dir.x, camCY + dir.y, dir.z)
        perspCam.lookAt(camCX, camCY, 0)
        // Apply the same quaternion rotation to the up vector so it stays meaningful
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quatRef.current)
        perspCam.up.copy(up)
        perspCam.updateProjectionMatrix()
      }

      // ── frameTo lerp (cluster restore smooth pan) ─────────────────────────
      const ft = frameToTargetRef.current
      if (ft) {
        const elapsed  = Date.now() - ft.startTime
        const progress = Math.min(elapsed / 600, 1)
        const eased    = 1 - Math.pow(1 - progress, 3)
        const camX     = ft.fromX + (ft.toX - ft.fromX) * eased
        const camY     = ft.fromY + (ft.toY - ft.fromY) * eased
        cameraStateRef.current.cx = camX
        cameraStateRef.current.cy = camY
        if (progress >= 1) frameToTargetRef.current = null
      }

      renderer.render(scene, activeCam)
    }

    animate()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimensions.width, dimensions.height, nodes, links, darkMode])

  useEffect(() => {
    init().catch(console.error)

    return () => {
      cancelAnimationFrame(rafRef.current)
      simRef.current?.stop()
      simRef.current = null
      rendererRef.current?.dispose()
      rendererRef.current = null
      pointCloudRef.current = null
      orthoCamRef.current = null
      perspCamRef.current = null
      simNodesRef.current = []
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimensions.width, dimensions.height, nodes.length, links.length])

  // ── Pointer event wiring ──────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let pressTimer: ReturnType<typeof setTimeout> | null = null
    let pressNodeId: string | null = null
    let pressStart: { x: number; y: number; time: number } | null = null
    let hoverRafId: number | null = null
    let panState: { startX: number; startY: number; startCX: number; startCY: number } | null = null

    // Trackball drag state
    let trackballActive = false
    let prevArcball: [number, number, number] | null = null
    let lastDeltaQuatAxis: [number, number, number] = [0, 0, 0]
    let lastDeltaAngle = 0

    function pickNode(clientX: number, clientY: number): string | null {
      const rc  = raycasterRef.current
      const pc  = pointCloudRef.current
      const cam = is3DRef.current ? perspCamRef.current : orthoCamRef.current
      if (!rc || !pc || !cam || !canvasRef.current) return null

      const rect = canvasRef.current.getBoundingClientRect()
      const nx = ((clientX - rect.left) / rect.width)  * 2 - 1
      const ny = -((clientY - rect.top)  / rect.height) * 2 + 1
      rc.setFromCamera({ x: nx, y: ny }, cam)
      const hits = rc.intersectObject(pc, false) as Array<{ index?: number }>
      if (hits.length === 0) return null
      const idx = hits[0].index
      if (idx == null) return null
      return simNodesRef.current[idx]?.id ?? null
    }

    function cancelPress() {
      if (pressTimer) { clearTimeout(pressTimer); pressTimer = null }
      pressNodeId = null
      pressStart  = null
    }

    // ── Wheel zoom: zoom only, never orbit ────────────────────────────────────
    function onWheel(e: WheelEvent) {
      e.preventDefault()
      userInteractedRef.current = true
      isMomentumActive.current  = false
      const factor = e.deltaY > 0 ? 1.12 : 0.9
      const rect   = canvas.getBoundingClientRect()
      const mx     = (e.clientX - rect.left) / rect.width
      const my     = (e.clientY - rect.top)  / rect.height
      const { cx: camCX, cy: camCY, span } = cameraStateRef.current
      const newSpan = Math.max(60, Math.min(6000, span * factor))
      const dSpan   = newSpan - span
      cameraStateRef.current.span = newSpan
      cameraStateRef.current.cx   = camCX - (mx - 0.5) * dSpan
      cameraStateRef.current.cy   = camCY + (my - 0.5) * dSpan
    }

    function onPointerMove(e: PointerEvent) {
      // ── 3D trackball orbit ────────────────────────────────────────────────
      if (trackballActive && is3DRef.current && quatRef.current && prevArcball) {
        const rect = canvas.getBoundingClientRect()
        const curr = screenToArcball(
          e.clientX - rect.left,
          e.clientY - rect.top,
          rect.width,
          rect.height
        )
        const [px, py, pz] = prevArcball
        const [cx2, cy2, cz2] = curr

        // Cross product → rotation axis
        const ax = py * cz2 - pz * cy2
        const ay = pz * cx2 - px * cz2
        const az = px * cy2 - py * cx2
        const axLen = Math.sqrt(ax * ax + ay * ay + az * az)

        if (axLen > 0.0001) {
          // Dot product → angle
          const dot   = Math.min(1, px * cx2 + py * cy2 + pz * cz2)
          const angle = Math.acos(dot) * TRACKBALL_SENSITIVITY

          lastDeltaQuatAxis = [ax / axLen, ay / axLen, az / axLen]
          lastDeltaAngle    = angle

          const THREE = threeRef.current
          if (THREE) {
            const dq = new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(lastDeltaQuatAxis[0], lastDeltaQuatAxis[1], lastDeltaQuatAxis[2]),
              angle
            )
            quatRef.current.premultiply(dq)
          }
        }
        prevArcball = curr
        userInteractedRef.current = true
        return
      }

      // ── 2D pan ────────────────────────────────────────────────────────────
      if (panState) {
        userInteractedRef.current = true
        const dx = e.clientX - panState.startX
        const dy = e.clientY - panState.startY
        const rect = canvas.getBoundingClientRect()
        const pxPerWorld = rect.width / cameraStateRef.current.span
        cameraStateRef.current.cx = panState.startCX - dx / pxPerWorld
        cameraStateRef.current.cy = panState.startCY + dy / pxPerWorld
        return
      }

      // Hover
      if (hoverRafId !== null) return
      const evX = e.clientX, evY = e.clientY
      hoverRafId = requestAnimationFrame(() => {
        hoverRafId = null
        const id = pickNode(evX, evY)
        const simNode = id ? simNodesRef.current.find(n => n.id === id) ?? null : null
        onHoverRef.current(simNode as GraphNode | null)

        if (pressStart) {
          const dx = evX - pressStart.x
          const dy = evY - pressStart.y
          if (Math.sqrt(dx * dx + dy * dy) > 10) cancelPress()
        }
      })
    }

    function onPointerDown(e: PointerEvent) {
      // Stop any active momentum on new touch
      isMomentumActive.current = false
      isSlerpingRef.current    = false
      lastDeltaAngle           = 0

      const id = pickNode(e.clientX, e.clientY)

      if (is3DRef.current && !id) {
        // Start trackball orbit in 3D mode
        trackballActive = true
        const rect = canvas.getBoundingClientRect()
        prevArcball = screenToArcball(
          e.clientX - rect.left,
          e.clientY - rect.top,
          rect.width,
          rect.height
        )
        canvas.setPointerCapture(e.pointerId)
        return
      }

      if (id) {
        pressNodeId = id
        pressStart  = { x: e.clientX, y: e.clientY, time: Date.now() }
        pressTimer  = setTimeout(() => {
          pressTimer  = null
          const nodeId = pressNodeId
          pressNodeId  = null
          pressStart   = null
          if (nodeId && onLongPressRef.current) {
            haptic('medium')
            onLongPressRef.current(nodeId)
          }
        }, 300)
      } else {
        panState = {
          startX: e.clientX,
          startY: e.clientY,
          startCX: cameraStateRef.current.cx,
          startCY: cameraStateRef.current.cy,
        }
        canvas.setPointerCapture(e.pointerId)
      }
    }

    function onPointerUp(e: PointerEvent) {
      if (trackballActive) {
        trackballActive = false
        prevArcball     = null
        // Hand off last frame's delta to momentum
        if (Math.abs(lastDeltaAngle) > MOMENTUM_THRESHOLD) {
          momentumAxis.current  = lastDeltaQuatAxis
          momentumAngle.current = lastDeltaAngle * 0.5
          isMomentumActive.current = true
        }
        return
      }

      if (panState) {
        panState = null
        return
      }

      if (!pressTimer || !pressNodeId || !pressStart) {
        cancelPress()
        return
      }

      const dx      = e.clientX - pressStart.x
      const dy      = e.clientY - pressStart.y
      const elapsed = Date.now() - pressStart.time

      cancelPress()

      if (Math.sqrt(dx * dx + dy * dy) < 8 && elapsed < 250) {
        const id = pickNode(e.clientX, e.clientY)
        if (id) onClickRef.current(id)
      }
    }

    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('wheel',       onWheel, { passive: false })
    window.addEventListener('pointerup',   onPointerUp)

    return () => {
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('wheel',       onWheel)
      window.removeEventListener('pointerup',   onPointerUp)
      if (pressTimer)   clearTimeout(pressTimer)
      if (hoverRafId !== null) cancelAnimationFrame(hoverRafId)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimensions.width, dimensions.height, nodes.length, links.length])

  // ── Expose frameTo via forwardRef handle ───────────────────────────────────
  useImperativeHandle(ref, () => ({
    frameTo(center: { x: number; y: number }, _radius: number) {
      const cam = is3DRef.current ? perspCamRef.current : orthoCamRef.current
      if (!cam) return
      frameToTargetRef.current = {
        fromX: cameraStateRef.current.cx,
        fromY: cameraStateRef.current.cy,
        toX: center.x,
        toY: center.y,
        startTime: Date.now(),
      }
    },
  }), [])

  // ── Toggle 2D ↔ 3D ────────────────────────────────────────────────────────
  function toggle3D() {
    const next = !is3DRef.current
    is3DRef.current = next
    setIs3D(next)
    isMomentumActive.current = false
    if (!next && quatRef.current && threeRef.current) {
      // Slerp back to identity (front view) when returning to 2D
      slerpStartRef.current.copy(quatRef.current)
      targetQuatRef.current.identity()
      slerpStartTime.current = Date.now()
      isSlerpingRef.current  = true
      setActivePreset('front')
    }
  }

  // ── Compass rose preset snap ───────────────────────────────────────────────
  function snapToPreset(key: PresetKey) {
    const THREE = threeRef.current
    if (!THREE || !quatRef.current) return

    const { euler } = COMPASS_PRESETS[key]
    const target = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(euler[0], euler[1], euler[2], 'XYZ')
    )

    slerpStartRef.current.copy(quatRef.current)
    targetQuatRef.current.copy(target)
    slerpStartTime.current   = Date.now()
    isSlerpingRef.current    = true
    isMomentumActive.current = false
    setActivePreset(key)

    if (!is3DRef.current) {
      is3DRef.current = true
      setIs3D(true)
    }
  }

  return (
    <div style={{ position: 'relative', width: dimensions.width, height: dimensions.height }}>
      <canvas
        ref={canvasRef}
        style={{ display: 'block', width: dimensions.width, height: dimensions.height, touchAction: 'none' }}
      />

      {/* ── Compass Rose — bottom-right, 5 orientation presets ──────────────── */}
      {/* ThreeGraphRenderer is only ever mounted when localDimension === '3d',
          so the compass is always relevant here. Raised to bottom 88px to clear
          the global FAB (bottom-6 ~24px + ~44px button = ~68px) and the
          Clusters button. Touch targets expanded via the outer group padding. */}
      <div
          role="group"
          aria-label="Camera orientation presets"
          style={{
            position: 'absolute',
            right: 16,
            bottom: 88,
            width: 52,
            height: 52,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {ROSE_DOTS.map(({ key, dx, dy }) => {
            const isActive  = activePreset === key
            const isHovered = hoveredPreset === key
            return (
              <button
                key={key}
                aria-label={`${COMPASS_PRESETS[key].label} view`}
                onClick={() => snapToPreset(key)}
                onMouseEnter={() => setHoveredPreset(key)}
                onMouseLeave={() => setHoveredPreset(null)}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`,
                  width: 14,
                  height: 14,
                  minWidth: 0,
                  padding: 0,
                  border: 'none',
                  borderRadius: '50%',
                  backgroundColor: isActive
                    ? 'var(--accent-primary, #ff6347)'
                    : 'var(--foreground-muted)',
                  opacity: isActive ? 1 : isHovered ? 0.8 : 0.3,
                  cursor: 'pointer',
                  transition: 'opacity 150ms ease, background-color 150ms ease, transform 150ms ease',
                  boxShadow: isActive ? '0 0 0 2px var(--accent-primary, #ff6347)33' : 'none',
                }}
              />
            )
          })}

          {/* Hover label (desktop only) */}
          {hoveredPreset && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                right: 58,
                bottom: 0,
                fontFamily: 'ui-monospace, Menlo, monospace',
                fontSize: 10,
                color: 'var(--foreground-muted)',
                whiteSpace: 'nowrap',
                pointerEvents: 'none',
                opacity: 0.7,
              }}
            >
              {COMPASS_PRESETS[hoveredPreset].label}
            </span>
          )}
        </div>
    </div>
  )
})

ThreeGraphRenderer.displayName = 'ThreeGraphRenderer'

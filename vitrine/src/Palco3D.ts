import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/** renderer, cena com reflexo de estúdio, luzes violeta e ouro, e o laço de quadros; devolve como desmontar */
export function palco(host: HTMLElement, fov = 32) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.95
  host.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.22
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100)
  const violeta = new THREE.PointLight('#8b6cff', 14, 30); violeta.position.set(-4, 3, 3)
  const ouro = new THREE.PointLight('#f0c674', 10, 30); ouro.position.set(4, -1, 4)
  const chave = new THREE.DirectionalLight('#fff4e0', 0.9); chave.position.set(1, 2, 5)
  scene.add(violeta, ouro, chave, new THREE.AmbientLight('#2a2140', 0.6))

  const tamanho = () => {
    const w = host.clientWidth, h = host.clientHeight
    renderer.setSize(w, h, false); camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix()
    renderer.render(scene, camera) // setSize limpa o canvas: redesenha já, sem esperar o próximo quadro
  }
  const ro = new ResizeObserver(tamanho); ro.observe(host); tamanho()

  let raf = 0, visivel = true
  const quadros: ((t: number, dt: number) => void)[] = []
  let ultimo = performance.now()
  const loop = (agora: number) => {
    raf = requestAnimationFrame(loop)
    if (!visivel) return
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora
    for (const q of quadros) q(agora / 1000, dt)
    renderer.render(scene, camera)
  }
  const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting })
  io.observe(host)
  raf = requestAnimationFrame(loop)

  return {
    renderer, scene, camera,
    quadro: (f: (t: number, dt: number) => void) => quadros.push(f),
    desmontar() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        for (const mat of ([] as THREE.Material[]).concat(m.material ?? [])) {
          ;(mat as THREE.MeshStandardMaterial).map?.dispose(); mat.dispose()
        }
      })
      pmrem.dispose(); renderer.dispose(); renderer.domElement.remove()
    },
  }
}

export const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches

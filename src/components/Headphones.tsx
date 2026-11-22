import { useEffect, useMemo } from 'react'
import {
  CanvasTexture, CatmullRomCurve3, DataTexture, ExtrudeGeometry, LatheGeometry,
  MeshPhysicalMaterial, RepeatWrapping, Shape, SRGBColorSpace, Vector2, Vector3,
} from 'three'
import { finishes } from '../experience'

type Profile = [radius: number, height: number][]

function profile(points: Profile, reverse = false) {
  return new LatheGeometry((reverse ? points.reverse() : points).map(([radius, height]) => new Vector2(radius, height)), 72)
}

function archPoint(angle: number, offset: number) {
  return new Vector2((1.16 + offset) * Math.cos(angle), 0.29 + (1.61 + offset) * Math.sin(angle))
}

function bandGeometry(start: number, end: number, outside: number, inside: number, width: number, bevel: number) {
  const shape = new Shape()
  shape.moveTo(...archPoint(start, outside).toArray())
  for (let i = 1; i <= 72; i++) shape.lineTo(...archPoint(start + (end - start) * i / 72, outside).toArray())
  for (let i = 72; i >= 0; i--) shape.lineTo(...archPoint(start + (end - start) * i / 72, inside).toArray())
  shape.closePath()
  return new ExtrudeGeometry(shape, {
    depth: width, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, steps: 1,
  }).translate(0, 0, -width / 2)
}

function leatherTexture() {
  const size = 128
  const pixels = new Uint8Array(size * size * 4)
  let seed = 84923
  for (let index = 0; index < pixels.length; index += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const shade = 105 + (seed >>> 25)
    pixels.set([shade, shade, shade, 255], index)
  }
  const texture = new DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(6, 2)
  texture.needsUpdate = true
  return texture
}

function engravingTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 192
  const context = canvas.getContext('2d')!
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#eee7fb'
  context.font = '600 64px sans-serif'
  context.fillText('A U R A', 192, 76)
  context.fillStyle = '#b9a4d8'
  context.font = '500 29px sans-serif'
  context.fillText('X 1', 192, 128)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function useFinishes() {
  const materials = useMemo(() => {
    const initial = finishes[0]
    return {
      shell: new MeshPhysicalMaterial({
        color: initial.color, metalness: 0.75, roughness: initial.roughness, clearcoat: 0.33, clearcoatRoughness: 0.3,
      }),
      alloy: new MeshPhysicalMaterial({ color: initial.metal, metalness: 0.84, roughness: 0.29 }),
      trim: new MeshPhysicalMaterial({
        color: initial.accent, metalness: 0.68, roughness: 0.28, emissive: initial.accent, emissiveIntensity: 0.09,
      }),
    }
  }, [])

  useEffect(() => () => Object.values(materials).forEach((material) => material.dispose()), [materials])
  return materials
}

type HeadphonesProps = { materials: ReturnType<typeof useFinishes> }

function Yoke({ side, materials }: HeadphonesProps & { side: number }) {
  const curve = useMemo(() => new CatmullRomCurve3([
    new Vector3(side * 1.23, -0.50, -0.49),
    new Vector3(side * 1.21, -0.24, -0.38),
    new Vector3(side * 1.16, -0.075, 0),
    new Vector3(side * 1.21, -0.24, 0.38),
    new Vector3(side * 1.23, -0.50, 0.49),
  ]), [side])

  return (
    <>
      <mesh material={materials.alloy}>
        <tubeGeometry args={[curve, 36, 0.044, 10, false]} />
      </mesh>
      <mesh position={[side * 1.155, 0.035, 0]} material={materials.alloy}>
        <boxGeometry args={[0.106, 0.275, 0.21]} />
      </mesh>
      {[-1, 1].map((end) => (
        <group key={end} position={[side * 1.23, -0.505, end * 0.49]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={materials.alloy}>
            <cylinderGeometry args={[0.093, 0.09, 0.045, 26]} />
          </mesh>
          <mesh position={[0, end * 0.025, 0]} material={materials.shell}>
            <cylinderGeometry args={[0.055, 0.055, 0.008, 22]} />
          </mesh>
        </group>
      ))}
    </>
  )
}

export default function Headphones({ materials }: HeadphonesProps) {
  const geometry = useMemo(() => ({
    band: bandGeometry(-0.10, Math.PI + 0.10, 0.031, -0.024, 0.245, 0.028),
    inlay: bandGeometry(0.115, Math.PI - 0.115, 0.060, 0.046, 0.177, 0.008),
    liner: bandGeometry(0.28, Math.PI - 0.28, -0.026, -0.102, 0.278, 0.042),
    shell: profile([[0, -0.026], [0.466, -0.026], [0.52, -0.015], [0.548, 0.015], [0.554, 0.079], [0.548, 0.143], [0.526, 0.211], [0.486, 0.26], [0.44, 0.288], [0, 0.288]]),
    plate: profile([[0, 0.283], [0.437, 0.283], [0.458, 0.295], [0.453, 0.309], [0.417, 0.332], [0.34, 0.35], [0.21, 0.365], [0.01, 0.372], [0, 0.372]]),
    seam: profile([[0.544, 0.117], [0.55, 0.119], [0.555, 0.126], [0.55, 0.133], [0.542, 0.134]]),
    bezel: profile([[0.441, 0.283], [0.464, 0.285], [0.47, 0.292], [0.464, 0.299], [0.45, 0.302]]),
    pad: profile([[0.489, 0], [0.533, -0.008], [0.552, -0.04], [0.558, -0.093], [0.555, -0.152], [0.54, -0.212], [0.513, -0.261], [0.468, -0.291], [0.41, -0.301], [0.36, -0.284], [0.335, -0.251], [0.329, -0.206], [0.335, -0.16], [0.358, -0.089], [0.39, -0.041], [0.489, 0]], true),
    padSeam: profile([[0.551, -0.156], [0.556, -0.161], [0.553, -0.17], [0.547, -0.176]], true),
  }), [])
  const texture = useMemo(() => ({ leather: leatherTexture(), engraving: engravingTexture() }), [])

  useEffect(() => () => {
    Object.values(geometry).forEach((item) => item.dispose())
    Object.values(texture).forEach((item) => item.dispose())
  }, [geometry, texture])

  return (
    <>
      <mesh geometry={geometry.band} material={materials.alloy} />
      <mesh geometry={geometry.inlay} material={materials.shell} />
      <mesh geometry={geometry.liner}>
        <meshStandardMaterial color="#242029" roughness={0.83} bumpMap={texture.leather} bumpScale={0.018} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Yoke side={side} materials={materials} />
          <group position={[side * 1.08, -0.73, 0]} rotation={[0, 0, -side * Math.PI / 2]} scale={[1.14, 1, 0.91]}>
            <mesh geometry={geometry.pad}>
              <meshStandardMaterial color="#211b28" roughness={0.73} bumpMap={texture.leather} bumpScale={0.024} />
            </mesh>
            <mesh geometry={geometry.padSeam}>
              <meshStandardMaterial color="#100d14" roughness={0.82} />
            </mesh>
            <mesh position={[0, -0.018, 0]}>
              <cylinderGeometry args={[0.422, 0.422, 0.015, 52]} />
              <meshStandardMaterial color="#17141b" roughness={0.94} bumpMap={texture.leather} bumpScale={0.034} />
            </mesh>
            <mesh geometry={geometry.shell} material={materials.shell} />
            <mesh geometry={geometry.plate} material={materials.shell} />
            <mesh geometry={geometry.seam} material={materials.trim} />
            <mesh geometry={geometry.bezel} material={materials.alloy} />
            <group position={[0, 0.379, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <mesh rotation={[0, 0, side * Math.PI / 2]}>
                <planeGeometry args={[0.44, 0.22]} />
                <meshBasicMaterial map={texture.engraving} transparent opacity={0.69} depthWrite={false} />
              </mesh>
            </group>
            {side === 1 && (
              <group position={[0.515, 0.075, 0.15]} rotation={[0, -0.3, 0]}>
                <mesh>
                  <boxGeometry args={[0.028, 0.044, 0.096]} />
                  <meshStandardMaterial color="#17121d" roughness={0.53} />
                </mesh>
                <mesh position={[0.013, 0, 0.08]} material={materials.trim}>
                  <sphereGeometry args={[0.011, 12, 10]} />
                </mesh>
              </group>
            )}
          </group>
        </group>
      ))}
    </>
  )
}

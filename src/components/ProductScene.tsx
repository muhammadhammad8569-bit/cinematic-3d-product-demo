import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment } from '@react-three/drei/core/Environment.js'
import { Lightformer } from '@react-three/drei/core/Lightformer.js'
import { OrbitControls } from '@react-three/drei/core/OrbitControls.js'
import { useLayoutEffect, useMemo, useRef } from 'react'
import type { ComponentRef, RefObject } from 'react'
import { Color, MathUtils, Vector3 } from 'three'
import type { Group, PerspectiveCamera } from 'three'
import { finishes } from '../experience'
import type { FinishIndex, Playback, ViewCommand } from '../experience'
import Headphones, { useFinishes } from './Headphones'

type Triple = [number, number, number]
type Shot = { time: number; eye: Triple; target: Triple; rotation: Triple; finish: FinishIndex }

const heroEye: Triple = [0, 0.36, 6.65]
const heroTarget: Triple = [0, 0.29, 0]
const heroRotation: Triple = [0.055, -0.68, -0.14]
const shots: Shot[] = [
  { time: 0, eye: [0.7, 0.72, 5.9], target: [0, 0.6, 0], rotation: [0.04, -0.79, -0.22], finish: 0 },
  { time: 3.5, eye: [0.26, 0.57, 5.32], target: [0.16, 0.88, 0], rotation: [0.16, -0.93, -0.11], finish: 0 },
  { time: 7, eye: [-0.48, 0.36, 6.82], target: heroTarget, rotation: [0.04, -0.43, 0.05], finish: 0 },
  { time: 11, eye: [0.4, 0.58, 6.92], target: heroTarget, rotation: [-0.08, 1.07, 0.09], finish: 0 },
  { time: 14, eye: [-0.52, 0.06, 5.7], target: [-0.13, 0.03, 0], rotation: [0.1, 2.17, 0.13], finish: 0 },
  { time: 17.5, eye: [-0.34, -0.19, 5.13], target: [-0.21, -0.13, 0], rotation: [0.03, 2.67, 0.06], finish: 1 },
  { time: 21, eye: [0.29, 0.53, 6.1], target: [0.02, 0.27, 0], rotation: [0.16, 3.82, -0.14], finish: 2 },
  { time: 24, eye: [0.56, 0.75, 6.43], target: heroTarget, rotation: [0.12, 4.56, -0.18], finish: 2 },
  { time: 27.5, eye: [0.18, 0.28, 6.93], target: heroTarget, rotation: [0.03, 5.28, -0.09], finish: 0 },
  { time: 30, eye: heroEye, target: heroTarget, rotation: [heroRotation[0], heroRotation[1] + Math.PI * 2, heroRotation[2]], finish: 0 },
]

const palette = finishes.map((finish) => ({
  shell: new Color(finish.color),
  alloy: new Color(finish.metal),
  trim: new Color(finish.accent),
}))

type SceneProps = {
  playback: Playback
  elapsed: RefObject<number>
  finish: FinishIndex
  command: ViewCommand
  reducedMotion: boolean
}

function Studio({ playback, elapsed, finish, command, reducedMotion }: SceneProps) {
  const product = useRef<Group>(null)
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const size = useThree((state) => state.size)
  const materials = useFinishes()
  const vectors = useMemo(() => ({
    eye: new Vector3(), target: new Vector3(), interpolated: new Vector3(), direction: new Vector3(),
    shell: new Color(), alloy: new Color(), trim: new Color(),
  }), [])
  const isExploring = playback === 'explore'
  const aspect = size.width / Math.max(1, size.height)
  const framing = aspect < 0.9 ? 1 + (0.9 - aspect) * 0.43 : 1
  const lastCommand = useRef(0)

  useLayoutEffect(() => {
    if (!isExploring || !controls.current) return
    camera.position.fromArray(heroEye)
    camera.position.z *= framing
    controls.current.target.fromArray(heroTarget)
    controls.current.update()
  }, [camera, framing, isExploring])

  useLayoutEffect(() => {
    const orbit = controls.current
    if (!isExploring || !orbit || command.count === lastCommand.current) return
    lastCommand.current = command.count

    if (command.kind === 'reset') {
      camera.position.fromArray(heroEye)
      camera.position.z *= framing
      orbit.target.fromArray(heroTarget)
      if (product.current) product.current.rotation.set(...heroRotation)
    } else {
      const direction = vectors.direction.copy(camera.position).sub(orbit.target)
      if (command.kind === 'left' || command.kind === 'right') {
        direction.applyAxisAngle(vectors.interpolated.set(0, 1, 0), command.kind === 'left' ? -0.24 : 0.24)
      } else {
        const factor = command.kind === 'in' ? 0.86 : 1 / 0.86
        direction.setLength(MathUtils.clamp(direction.length() * factor, orbit.minDistance, orbit.maxDistance))
      }
      camera.position.copy(orbit.target).add(direction)
    }
    orbit.update()
  }, [camera, command, framing, isExploring, vectors])

  useFrame((_, delta) => {
    if (!product.current) return

    let from = finish
    let to = finish
    let blend = 0

    if (!isExploring) {
      const time = elapsed.current
      const nextIndex = shots.findIndex((shot) => shot.time > time)
      const end = nextIndex < 0 ? shots.at(-1)! : shots[nextIndex]
      const start = nextIndex < 0 ? end : shots[Math.max(0, nextIndex - 1)]
      const progress = MathUtils.smoothstep(time, start.time, end.time === start.time ? start.time + 1 : end.time)
      const cut = reducedMotion ? 0 : progress

      vectors.eye.fromArray(start.eye).lerp(vectors.interpolated.fromArray(end.eye), cut)
      vectors.target.fromArray(start.target).lerp(vectors.interpolated.fromArray(end.target), cut)
      vectors.eye.z *= framing
      camera.position.copy(vectors.eye)
      camera.lookAt(vectors.target)
      product.current.rotation.set(
        MathUtils.lerp(start.rotation[0], end.rotation[0], cut),
        MathUtils.lerp(start.rotation[1], end.rotation[1], cut),
        MathUtils.lerp(start.rotation[2], end.rotation[2], cut),
      )

      from = start.finish
      to = end.finish
      blend = cut
    } else {
      product.current.rotation.set(...heroRotation)
    }

    const damping = reducedMotion || !isExploring ? 1 : 1 - Math.exp(-7 * delta)
    const first = palette[from]
    const last = palette[to]
    materials.shell.color.lerp(vectors.shell.copy(first.shell).lerp(last.shell, blend), damping)
    materials.alloy.color.lerp(vectors.alloy.copy(first.alloy).lerp(last.alloy, blend), damping)
    materials.trim.color.lerp(vectors.trim.copy(first.trim).lerp(last.trim, blend), damping)
    materials.trim.emissive.copy(materials.trim.color)
    materials.shell.roughness = MathUtils.lerp(
      materials.shell.roughness, MathUtils.lerp(finishes[from].roughness, finishes[to].roughness, blend), damping,
    )
  })

  return (
    <>
      <ambientLight intensity={0.85} color="#d0baff" />
      <directionalLight position={[3, 5, 4]} intensity={2.2} color="#f2e4ff" />
      <directionalLight position={[-4, 0.5, 3]} intensity={1.05} color="#a6aaff" />
      <directionalLight position={[1.5, 1.2, -4]} intensity={3.2} color="#ad80ff" />
      <Environment resolution={128} frames={1} environmentIntensity={0.85}>
        <Lightformer form="rect" intensity={3.2} color="#f7edff" scale={[4, 8, 1]} position={[3, 4, 3]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.8} color="#b78bff" scale={[1.3, 6, 1]} position={[-4, 1, -2]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2} color="#aeb2ff" scale={[1.25, 5, 1]} position={[-4, 2, 3]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={1.5} color="#e2cbff" scale={4} position={[1, 5, 0]} target={[0, 0, 0]} />
      </Environment>
      <group ref={product} rotation={heroRotation}>
        <Headphones materials={materials} />
      </group>
      <OrbitControls
        ref={controls}
        enabled={isExploring}
        enablePan={false}
        enableDamping={!reducedMotion}
        dampingFactor={0.095}
        minDistance={4.1}
        maxDistance={9.15}
        minPolarAngle={0.45}
        maxPolarAngle={2.45}
        rotateSpeed={0.65}
        zoomSpeed={0.7}
      />
    </>
  )
}

export default function ProductScene(props: SceneProps) {
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, 1.65]}
      camera={{ position: heroEye, fov: 35, near: 0.1, far: 40 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
    >
      <Studio {...props} />
    </Canvas>
  )
}

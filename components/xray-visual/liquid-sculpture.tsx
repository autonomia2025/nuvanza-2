"use client"

import { useEffect, useRef } from "react"
import type { Scene } from "../../lib/xray/presentation"
import { fragmentShader, vertexShader } from "./liquid-shader"
import styles from "./liquid-sculpture.module.css"

// Spread, drop count, surface connection, angular velocity, scan light.
const shapes: Record<Scene, readonly number[]> = {
  1: [1.12, 6.7, 0.062, 0.23, 1],
  2: [1.0, 7.8, 0.098, 0.19, 0],
  3: [0.99, 5.9, 0.12, 0.16, 0],
  4: [1.47, 8, 0.019, 0.13, 0],
  5: [1.26, 7.4, 0.071, 0.24, 0],
  6: [0.72, 7.8, 0.14, 0.09, 0],
  7: [1.08, 8, 0.108, 0.22, 0],
  8: [0.66, 7, 0.29, 0.065, 0],
}

function compile(gl: WebGLRenderingContext, kind: number, source: string) {
  const shader = gl.createShader(kind)
  if (shader) {
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
  }
  return shader
}

export function LiquidSculpture({ scene, className = "", still = false }: { scene: Scene; className?: string; still?: boolean }) {
  const figure = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const target = useRef(shapes[scene])

  useEffect(() => { target.current = shapes[scene] }, [scene])

  useEffect(() => {
    const frame = figure.current
    const element = canvas.current
    if (still || !frame || !element) return
    if (typeof IntersectionObserver === "undefined" || typeof ResizeObserver === "undefined") return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let visible = false
    let raf = 0
    let cssWidth = 0
    let cssHeight = 0
    let dispose: (() => void) | undefined

    function sync() {
      const play = visible && !document.hidden && !motion.matches
      if (!play) {
        cancelAnimationFrame(raf)
        raf = 0
        if (motion.matches) frame!.removeAttribute("data-rendered")
      } else if (!raf) {
        raf = requestAnimationFrame(dispose ? render : setup)
      }
    }

    let render: FrameRequestCallback = () => {}
    function setup() {
      raf = 0
      if (document.hidden || !visible || motion.matches) return
      let gl: WebGLRenderingContext | null
      try {
        gl = element!.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" })
      } catch { return }
      if (!gl) return
      const gpu = gl
      const program = gpu.createProgram()
      const vertex = compile(gpu, gpu.VERTEX_SHADER, vertexShader)
      const fragment = compile(gpu, gpu.FRAGMENT_SHADER, fragmentShader)
      const buffer = gpu.createBuffer()
      const parallel = gpu.getExtension("KHR_parallel_shader_compile")
      dispose = () => {
        gpu.deleteProgram(program)
        gpu.deleteShader(vertex)
        gpu.deleteShader(fragment)
        gpu.deleteBuffer(buffer)
      }
      if (!program || !vertex || !fragment || !buffer) return
      gpu.attachShader(program, vertex)
      gpu.attachShader(program, fragment)
      gpu.linkProgram(program)

      const shape = [...target.current]
      let linked = false
      let last = 0
      let time = 0
      let angle = 0
      let width = 0
      let height = 0
      let uniforms: (WebGLUniformLocation | null)[] = []
      render = (now) => {
        raf = 0
        if (gpu.isContextLost() || document.hidden || !visible || motion.matches) return
        if (!linked) {
          if (parallel && !gpu.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
            raf = requestAnimationFrame(render)
            return
          }
          if (!gpu.getProgramParameter(program, gpu.LINK_STATUS)) return
          gpu.useProgram(program)
          gpu.bindBuffer(gpu.ARRAY_BUFFER, buffer)
          gpu.bufferData(gpu.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gpu.STATIC_DRAW)
          const location = gpu.getAttribLocation(program, "aPosition")
          gpu.enableVertexAttribArray(location)
          gpu.vertexAttribPointer(location, 2, gpu.FLOAT, false, 0, 0)
          uniforms = ["uSize", "uTime", "uShape", "uScan", "uAngle"].map((name) => gpu.getUniformLocation(program, name))
          linked = true
        }

        const dt = Math.min(0.05, last ? (now - last) / 1000 : 0)
        last = now
        time += dt
        angle = (angle + dt * shape[3]) % (Math.PI * 2)
        const amount = 1 - Math.exp(-dt * 3.6)
        target.current.forEach((value, index) => { shape[index] += (value - shape[index]) * amount })

        if (width !== cssWidth || height !== cssHeight) {
          width = cssWidth
          height = cssHeight
          const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(400_000 / Math.max(1, width * height)))
          element!.width = Math.max(1, Math.round(width * dpr))
          element!.height = Math.max(1, Math.round(height * dpr))
          gpu.viewport(0, 0, element!.width, element!.height)
          gpu.uniform2f(uniforms[0], element!.width, element!.height)
        }
        gpu.uniform1f(uniforms[1], time)
        gpu.uniform4f(uniforms[2], shape[0], shape[1], shape[2], shape[3])
        gpu.uniform1f(uniforms[3], shape[4])
        gpu.uniform1f(uniforms[4], angle)
        gpu.drawArrays(gpu.TRIANGLES, 0, 3)
        if (!frame!.hasAttribute("data-rendered")) frame!.setAttribute("data-rendered", "")
        raf = requestAnimationFrame(render)
      }
      raf = requestAnimationFrame(render)
    }

    function lost(event: Event) {
      event.preventDefault()
      cancelAnimationFrame(raf)
      raf = 0
      frame!.removeAttribute("data-rendered")
    }

    function restored() {
      dispose?.()
      dispose = undefined
      sync()
    }

    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(frame)
    cssWidth = element.clientWidth
    cssHeight = element.clientHeight
    const resize = new ResizeObserver(([entry]) => {
      cssWidth = entry.contentRect.width
      cssHeight = entry.contentRect.height
    })
    resize.observe(element)
    document.addEventListener("visibilitychange", sync)
    motion.addEventListener("change", sync)
    element.addEventListener("webglcontextlost", lost)
    element.addEventListener("webglcontextrestored", restored)
    return () => {
      observer.disconnect()
      resize.disconnect()
      document.removeEventListener("visibilitychange", sync)
      motion.removeEventListener("change", sync)
      element.removeEventListener("webglcontextlost", lost)
      element.removeEventListener("webglcontextrestored", restored)
      cancelAnimationFrame(raf)
      dispose?.()
      frame.removeAttribute("data-rendered")
    }
  }, [still])

  return <div ref={figure} className={`${styles.sculpture} ${className}`} aria-hidden="true">
    <picture>
      <source media="(max-width: 520px)" srcSet="/assets/img/hero-mobile.webp" />
      <img src="/assets/img/pieza-inteligencia.webp" alt="" />
    </picture>
    {!still && <canvas ref={canvas} />}
  </div>
}

import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { generate, reachable } from './provider.mjs'
const root = fileURLToPath(new URL('.', import.meta.url))
process.chdir(root)
if (existsSync('.env')) process.loadEnvFile()
const lab = fileURLToPath(new URL('../embodied/', import.meta.url))
const files = {
  '/': 'index.html',
  '/app.mjs': 'app.mjs',
  '/plan.mjs': 'plan.mjs',
  '/planner.mjs': 'planner.mjs',
  '/three': 'node_modules/three/build/three.module.js',
  '/orbit': 'node_modules/three/examples/jsm/controls/OrbitControls.js',
  '/physics': 'node_modules/cannon-es/dist/cannon-es.js',
  '/lab': '../embodied/index.html',
  '/lab/': '../embodied/index.html'
}
for (const f of ['viewer.mjs', 'panda.bin', 'panda.json', 'results.json', 'sample.mp4'])
  files['/lab/' + f] = '../embodied/' + f
for (const f of ['assembly.mjs', 'samples.mjs', 'bus.json', 'windmill.json']) files['/' + f] = f
for (const f of ['design.mjs', 'kits.mjs', 'model.mjs', 'viewer.mjs'])
  files['/studio/' + f] = 'studio/' + f
files['/temple/hall.mjs'] = 'temple/hall.mjs'
files['/temple/deepseek.json'] = 'temple/deepseek.json'
files['/refine/examples.json'] = 'refine/examples.json'
const compressed = new Map()
let live = 0,
  aiBusy = false
function rollout(body) {
  if (live >= 2) throw Error('仿真正在运行，请稍后再试')
  live++
  return new Promise((resolve, reject) => {
    const child = spawn(lab + '.venv/bin/python', ['run.py'], {
      cwd: lab,
      env: {
        PATH: process.env.PATH,
        OPENBLAS_NUM_THREADS: '1',
        OPENCV_IO_MAX_IMAGE_PIXELS: '518400',
        PYTHONUTF8: '1'
      },
      timeout: 30000
    })
    const chunks = []
    child.stdout.on('data', (x) => chunks.push(x))
    child.stderr.on('data', (x) => console.error('MuJoCo:', x.toString().slice(0, 300)))
    child.stdin.on('error', () => {})
    child.on('error', () => reject(Error('仿真环境未就绪')))
    child.on('close', (code) => {
      live--
      if (code) return reject(Error('物理仿真失败或超时'))
      try {
        let result = JSON.parse(Buffer.concat(chunks))
        if (result.invalid) return reject(Error(result.invalid))
        resolve(result)
      } catch {
        reject(Error('仿真结果无效'))
      }
    })
    child.stdin.end(JSON.stringify(body))
  })
}
http
  .createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || '')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
    )
    function json(data) {
      const buf = Buffer.from(JSON.stringify(data))
      res.setHeader('Content-Type', 'application/json')
      if (zip && buf.length > 4000) {
        res.setHeader('Content-Encoding', 'gzip')
        res.end(gzipSync(buf, { level: 2 }))
      } else res.end(buf)
    }
    try {
      if (['/studio', '/studio/'].includes(path)) {
        res.writeHead(302, { Location: '/' })
        return res.end()
      }
      if (req.method === 'GET' && Object.hasOwn(files, path)) {
        const f = files[path]
        const type =
          {
            html: 'text/html; charset=utf-8',
            bin: 'application/octet-stream',
            json: 'application/json',
            mp4: 'video/mp4'
          }[f.split('.').at(-1)] || 'text/javascript'
        res.setHeader('Content-Type', type)
        if (zip && !f.endsWith('.mp4')) {
          res.setHeader('Content-Encoding', 'gzip')
          if (f.endsWith('.bin') || f.includes('node_modules/')) {
            if (!compressed.has(f)) compressed.set(f, gzipSync(await readFile(f), { level: 3 }))
            return res.end(compressed.get(f))
          }
          return res.end(gzipSync(await readFile(f)))
        }
        return res.end(await readFile(f))
      }
      if (path === '/status')
        return json({ openai: !!process.env.OPENAI_API_KEY, deepseek: !!process.env.DEEPSEEK_API_KEY })
      if (path === '/deepseek-health' && req.method === 'GET') return json({ online: await reachable() })
      if (
        !['/plan', '/lab/run'].includes(path) ||
        req.method !== 'POST' ||
        req.headers['content-type'] !== 'application/json' ||
        req.headers['sec-fetch-site'] === 'cross-site'
      ) {
        res.writeHead(404)
        return res.end()
      }
      let size = 0,
        buf = []
      for await (const chunk of req) {
        size += chunk.length
        if (size > (path === '/plan' ? 8192 : 1500000)) throw Error('请求过大')
        buf.push(chunk)
      }
      const data = JSON.parse(Buffer.concat(buf))
      if (!data || typeof data !== 'object') throw Error('参数错误')
      if (path === '/lab/run') return json(await rollout(data))
      if (aiBusy) throw Error('已有规划任务正在运行')
      aiBusy = true
      try {
        if (data.review === true && req.headers.accept === 'application/x-ndjson') {
          res.writeHead(200, {
            'Content-Type': 'application/x-ndjson; charset=utf-8',
            'X-Accel-Buffering': 'no'
          })
          const send = (event) => {
            if (!res.destroyed) res.write(JSON.stringify(event) + '\n')
          }
          const controller = new AbortController()
          res.on('close', () => controller.abort())
          const heartbeat = setInterval(() => send({ waiting: true }), 12000)
          try {
            const result = await generate(data, fetch, send, controller.signal)
            send({ result })
          } catch (e) {
            send({ error: e.message.slice(0, 160) })
          } finally {
            clearInterval(heartbeat)
            res.end()
          }
          return
        }
        return json(await generate(data))
      } finally {
        aiBusy = false
      }
    } catch (e) {
      res.removeHeader('Content-Encoding')
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(
        e instanceof SyntaxError ? '请求格式无效' : e.code ? '服务资源不可用' : e.message.slice(0, 140)
      )
    }
  })
  .listen(Number(process.env.PORT || 3000), '0.0.0.0')

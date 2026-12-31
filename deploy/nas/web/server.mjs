import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { randomUUID, timingSafeEqual, createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { createInterface } from 'node:readline'
import { readFileSync, writeFileSync, existsSync, renameSync, copyFileSync } from 'node:fs'
import { parse, stringify } from 'yaml'

process.umask(0o077)
const dir = '/data/',
  file = dir + 'runtime.yaml',
  db = dir + 'party.json'
const base = parse(readFileSync(dir + 'config.yaml', 'utf8'))
if (!base.secret || base.secret === 'WEB_SECRET') throw Error('Run setup.sh first')
const auth = 'Bearer ' + base.secret
const header = { Authorization: auth, 'Content-Type': 'application/json' }
for (const name of ['geoip.dat', 'geoip.metadb', 'geosite.dat']) {
  if (!existsSync(dir + name) && existsSync('/geo/' + name))
    copyFileSync('/geo/' + name, dir + name)
}
let state = existsSync(db)
  ? JSON.parse(readFileSync(db, 'utf8'))
  : { profiles: [], active: '', overrides: '', options: {} }
const logs = []
function log(type, payload) {
  logs.push({
    time: Date.now(),
    type,
    payload: payload.replace(/https?:\/\/\S+/g, '[URL]').slice(0, 1500)
  })
  if (logs.length > 400) logs.shift()
}
function check(value, message = '参数无效') {
  if (!value) throw new InputError(message)
}
class InputError extends Error {}
async function read(stream) {
  let n = 0
  const chunks = []
  for await (const chunk of stream) {
    n += chunk.length
    check(n <= 4194304, '配置不能超过 4 MB')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString()
}
function yaml(text) {
  try {
    return parse(text, { maxAliasCount: 30 })
  } catch {
    throw new InputError('YAML 格式错误，请检查缩进和重复字段')
  }
}
async function download(profile) {
  let response
  try {
    response = await fetch(profile.url, {
      signal: AbortSignal.timeout(18000),
      headers: { 'User-Agent': 'clash.meta' }
    })
  } catch {
    throw new InputError('下载失败，请检查订阅地址与网络')
  }
  check(response.ok, '订阅请求失败 HTTP ' + response.status)
  profile.content = await read(response.body)
  profile.usage = response.headers.get('subscription-userinfo') || ''
  profile.updated = Date.now()
}
function imported(text) {
  const src = yaml(text)
  const providers = Object.keys(src?.['proxy-providers'] || {})
  check(
    (Array.isArray(src?.proxies) && src.proxies.length) || providers.length,
    '需要包含 proxies 节点列表的 Clash YAML，不支持纯链接或 Base64'
  )
  const names = (src.proxies || []).map((p) => p?.name)
  check(
    names.every((n) => typeof n === 'string' && n.length),
    '节点缺少名称'
  )
  const groups = src['proxy-groups']
  const fallback = '节点选择'
  const hasGroups = Array.isArray(groups) && groups.length > 0
  const rules = src.rules
  const result = {
    proxies: src.proxies || [],
    'proxy-groups': hasGroups
      ? groups
      : [
          {
            name: fallback,
            type: 'select',
            use: providers,
            proxies: [...names, 'DIRECT', 'REJECT']
          }
        ],
    rules:
      Array.isArray(rules) && rules.length
        ? rules
        : ['MATCH,' + (hasGroups ? groups[0].name : fallback)]
  }
  for (const key of ['proxy-providers', 'rule-providers']) {
    if (!src[key]) continue
    result[key] = Object.fromEntries(
      Object.entries(src[key]).map(([name, p], i) => {
        check(p.type === 'http' && /^https?:\/\//.test(p.url), '只支持 HTTP(S) 远程资源')
        return [
          name,
          {
            type: 'http',
            url: p.url,
            behavior: p.behavior,
            format: p.format,
            interval: Math.max(600, Number(p.interval) || 21600),
            path:
              './managed/' +
              key +
              i +
              createHash('sha256').update(p.url).digest('hex').slice(0, 20) +
              '.yaml'
          }
        ]
      })
    )
  }
  return result
}
function render(s) {
  const c = { ...base }
  const active = s.profiles.find((p) => p.id === s.active)
  if (active) {
    delete c['proxy-providers']
    delete c['rule-providers']
    Object.assign(c, imported(active.content))
  }
  if (s.overrides.trim()) {
    const rules = yaml(s.overrides)
    check(
      Array.isArray(rules) && rules.every((r) => typeof r === 'string'),
      '覆写须为 YAML 规则列表'
    )
    c.rules = [...rules, ...(c.rules || [])]
  }
  const o = s.options
  if (o.mode) c.mode = o.mode
  if (o.level) c['log-level'] = o.level
  if (o.dns !== undefined) c.dns = { ...c.dns, enable: o.dns, nameserver: o.servers }
  if (o.sniff !== undefined)
    c.sniffer = {
      ...c.sniffer,
      enable: o.sniff,
      sniff: {
        TLS: { ports: [443, 8443] },
        HTTP: { ports: [80, '8080-8880'] },
        QUIC: { ports: [443] }
      }
    }
  c['external-controller'] = '127.0.0.1:9091'
  return stringify(c)
}
async function core(path, method = 'GET', body) {
  const r = await fetch('http://127.0.0.1:9091/' + path, {
    headers: header,
    method,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000)
  })
  check(r.ok, path.includes('delay') ? '测速超时或节点不可用' : '内核拒绝请求 (' + r.status + ')')
  if (method !== 'GET') {
    await r.body?.cancel()
    return {}
  }
  return r.json()
}
writeFileSync(file, render(state))
const child = spawn('/mihomo', ['-d', dir, '-f', file], { stdio: ['ignore', 'pipe', 'pipe'] })
for (const stream of [child.stdout, child.stderr]) {
  createInterface({ input: stream }).on('line', (line) =>
    log(
      line.match(/level=(\w+)/)?.[1] || 'info',
      line.split('msg=')[1]?.replace(/^"|"$/g, '') || line
    )
  )
}
child.on('exit', (code) => {
  if (code) console.error(logs.at(-1)?.payload)
  process.exit(code || 0)
})
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig))
let busy = false
async function commit(action) {
  check(!busy, '正在应用其他更改，请稍后重试')
  busy = true
  try {
    const next = structuredClone(state)
    await action(next)
    const content = render(next)
    writeFileSync(file + '.tmp', content)
    writeFileSync(db + '.tmp', JSON.stringify(next))
    try {
      await promisify(execFile)('/mihomo', ['-d', dir, '-t', '-f', file + '.tmp'], {
        timeout: 20000
      })
    } catch {
      throw new InputError('内核校验失败，请检查节点、代理组和规则引用。已保留原配置')
    }
    try {
      await core('configs?force=true', 'PUT', { payload: content })
      renameSync(file + '.tmp', file)
      renameSync(db + '.tmp', db)
      state = next
    } catch {
      const old = render(state)
      writeFileSync(file, old)
      await core('configs?force=true', 'PUT', { payload: old })
      throw new InputError('应用失败，已恢复上一份配置')
    }
  } finally {
    busy = false
  }
}
async function modify(s, b) {
  const p = s.profiles.find((item) => item.id === b.id)
  switch (b.action) {
    case 'add': {
      const item = {
        id: randomUUID(),
        name: b.name?.trim(),
        url: b.url?.trim() || '',
        content: b.content,
        updated: Date.now()
      }
      check(item.name && item.name.length <= 80, '请输入配置名称')
      if (item.url) {
        check(/^https?:\/\//i.test(item.url), '订阅需要 HTTP(S) 地址')
        await download(item)
      }
      check(item.content, '请输入订阅地址或 YAML')
      imported(item.content)
      s.profiles.push(item)
      s.active = item.id
      break
    }
    case 'use':
      check(p || b.id === '')
      s.active = b.id
      break
    case 'remove':
      check(p)
      s.profiles = s.profiles.filter((i) => i !== p)
      if (s.active === p.id) s.active = ''
      break
    case 'update':
      check(p?.url)
      await download(p)
      imported(p.content)
      break
    case 'override':
      check(typeof b.value === 'string')
      s.overrides = b.value
      break
    case 'options':
      check(['silent', 'error', 'warning', 'info', 'debug'].includes(b.level))
      check(
        typeof b.sniff === 'boolean' &&
          typeof b.dns === 'boolean' &&
          Array.isArray(b.servers) &&
          b.servers.every((x) => typeof x === 'string')
      )
      check(!b.dns || b.servers.length, '请填写 DNS 服务器')
      Object.assign(s.options, { level: b.level, sniff: b.sniff, dns: b.dns, servers: b.servers })
      break
    case 'mode':
      check(['rule', 'direct', 'global'].includes(b.mode))
      s.options.mode = b.mode
      break
    default:
      throw new InputError('未知操作')
  }
}
setInterval(async () => {
  for (const p of state.profiles) {
    if (p.url && Date.now() - p.updated >= 21600000 && !busy) {
      try {
        await commit((s) => modify(s, { action: 'update', id: p.id }))
      } catch {
        log('warning', '订阅更新失败 · ' + p.name)
      }
    }
  }
}, 900000)
const files = {
  '/ui/': 'text/html',
  '/ui/icon.png': 'image/png',
  '/ui/main.css': 'text/css',
  '/ui/main.js': 'text/javascript',
  '/ui/OFL.txt': 'text/plain'
}
async function route(url, method, req) {
  const path = url.pathname.slice(1)
  if (method === 'GET') {
    if (path === 'party')
      return {
        active: state.active,
        overrides: state.overrides,
        options: {
          level: base['log-level'] || 'info',
          sniff: !!base.sniffer?.enable,
          dns: !!base.dns?.enable,
          servers: base.dns?.nameserver || ['1.1.1.1', '8.8.8.8'],
          ...state.options
        },
        profiles: state.profiles.map((p) => ({
          id: p.id,
          name: p.name,
          remote: !!p.url,
          updated: p.updated,
          usage: p.usage
        }))
      }
    if (path === 'logs') return logs
    if (path === 'connections') {
      const stats = await core(path)
      if (!stats.memory) {
        const rss = readFileSync('/proc/' + child.pid + '/status', 'utf8').match(/VmRSS:\s+(\d+)/)
        if (rss) stats.memory = Number(rss[1]) * 1024
      }
      return stats
    }
    if (['version', 'proxies', 'rules', 'providers/proxies', 'providers/rules'].includes(path))
      return core(path)
    if (path === 'configs') {
      const c = await core(path)
      return { mode: c.mode, port: c['mixed-port'] }
    }
    if (/^proxies\/[^/]+\/delay$/.test(path))
      return core(path + '?timeout=5000&url=https%3A%2F%2Fwww.gstatic.com%2Fgenerate_204')
    if (path === 'dns/query')
      return core(path + '?name=' + encodeURIComponent(url.searchParams.get('name')) + '&type=A')
  }
  if (method === 'DELETE' && /^connections(\/[\w-]+)?$/.test(path)) return core(path, method)
  if (method === 'PUT' && /^providers\/(rules|proxies)\/[^/]+$/.test(path))
    return core(path, method)
  if (method === 'PUT' && /^proxies\/[^/]+$/.test(path))
    return core(path, method, { name: JSON.parse(await read(req)).name })
  if (method === 'POST' && path === 'party') {
    const b = JSON.parse(await read(req))
    await commit((s) => modify(s, b))
    return {}
  }
  throw new InputError('不支持的操作')
}
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"
  )
  try {
    const url = new URL(req.url, 'http://localhost')
    const name = url.pathname
    if (name === '/' || name === '/ui') {
      res.writeHead(302, { Location: '/ui/' })
      return res.end()
    }
    if (Object.hasOwn(files, name)) {
      res.setHeader('Content-Type', files[name])
      return res.end(readFileSync(name === '/ui/' ? '/ui/index.html' : name))
    }
    const a = Buffer.from(req.headers.authorization || ''),
      b = Buffer.from(auth)
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      res.writeHead(401)
      return res.end('{}')
    }
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(await route(url, req.method, req)))
  } catch (e) {
    res.statusCode = e instanceof InputError ? 400 : 503
    res.end(
      JSON.stringify({
        error: e instanceof InputError ? e.message : '服务暂时不可用，请检查配置和内核状态'
      })
    )
  }
}).listen(9090, '0.0.0.0')

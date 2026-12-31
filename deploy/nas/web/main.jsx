/* eslint-disable @typescript-eslint/explicit-function-return-type -- JSX does not support TypeScript annotations. */
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDown,
  ArrowUp,
  Network,
  Radio,
  Layers,
  LogOut,
  RefreshCw,
  Check,
  Activity,
  Server,
  Search
} from 'lucide-react'
import './main.css'

const modes = { rule: '规则', global: '全局', direct: '直连' }
const tabs = { 代理组: Radio, 连接: Network, 订阅: Layers }
const path = encodeURIComponent
function size(n) {
  const i = Math.min(4, Math.floor(Math.log(Math.max(n, 1)) / Math.log(1024)))
  return (n / 1024 ** i).toFixed(i ? 1 : 0) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][i]
}
async function api(token, url, method = 'GET', body) {
  const r = await fetch('/' + url, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
    cache: 'no-store'
  })
  if (!r.ok)
    throw Error(r.status === 401 ? '管理密钥无效，请重新输入' : '请求失败 (' + r.status + ')')
  if (method === 'GET') return r.json()
}
function Waves() {
  return (
    <svg aria-hidden="true" className="waves" viewBox="0 0 480 128" preserveAspectRatio="none">
      {Array.from({ length: 28 }, (_, i) => (
        <path
          key={i}
          style={{ animationDelay: -i * 0.13 + 's' }}
          d={`M -10 ${44 + i * 2} C 98 ${170 - i * 3}, 140 ${-70 + i * 6}, 238 ${62 + i} S 355 ${110 - i * 6}, 490 ${16 + 3 * i}`}
        />
      ))}
    </svg>
  )
}
function App() {
  const [token, login] = useState('')
  const [error, fail] = useState('')
  const [tab, open] = useState('代理组')
  const [query, search] = useState('')
  const [data, set] = useState(null)
  const [stats, update] = useState(null)
  const [busy, wait] = useState(false)
  async function refresh(key) {
    const [config, version, nodes, sources] = await Promise.all(
      ['configs', 'version', 'proxies', 'providers/proxies'].map((url) => api(key, url))
    )
    set({
      mode: config.mode.toLowerCase(),
      version: version.version,
      nodes: nodes.proxies,
      sources: Object.values(sources.providers).filter((p) => p.vehicleType === 'HTTP')
    })
  }
  async function run(action) {
    wait(true)
    fail('')
    try {
      await action()
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (!token) return
    let stopped = false,
      timer,
      previous
    async function tick() {
      try {
        const result = await api(token, 'connections')
        if (!stopped) {
          const now = performance.now()
          const speed = (key) =>
            previous && result[key] >= previous[key]
              ? size(((result[key] - previous[key]) * 1000) / (now - previous.time)) + '/s'
              : '—'
          update({ ...result, down: speed('downloadTotal'), up: speed('uploadTotal') })
          previous = {
            time: now,
            downloadTotal: result.downloadTotal,
            uploadTotal: result.uploadTotal
          }
        }
      } catch {
        previous = null
        if (!stopped) update(null)
      }
      if (!stopped) timer = setTimeout(tick, 2500)
    }
    tick()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [token])
  const brand = (
    <header>
      <img src="./icon.png" alt="" />
      Clash Party <small>NAS</small>
    </header>
  )
  if (!token)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const key = e.currentTarget.keyInput.value.trim()
          if (key)
            run(async () => {
              await refresh(key)
              login(key)
            })
        }}
      >
        {brand}
        <Waves />
        <h1>连接到内核</h1>
        <p>
          <Server size={16} />
          {location.host}
        </p>
        <label>
          管理密钥
          <input
            type="password"
            name="keyInput"
            required
            autoComplete="current-password"
            placeholder="输入 config.yaml 中的 secret"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{busy ? '连接中…' : '连接'}</button>
      </form>
    )
  const change = (url, method, body) =>
    run(async () => {
      await api(token, url, method, body)
      await refresh(token)
    })
  const groups = Object.values(data.nodes).filter(
    (n) => n.all && !n.hidden && (n.name !== 'GLOBAL' || data.mode === 'global')
  )
  const links = stats?.connections || []
  const match = (s) => s.toLowerCase().includes(query.toLowerCase())
  return (
    <main>
      <aside>
        {brand}
        <div className="mode" style={{ '--index': Object.keys(modes).indexOf(data.mode) }}>
          {Object.entries(modes).map(([k, v]) => (
            <button
              key={k}
              aria-pressed={data.mode === k}
              className={data.mode === k ? 'active' : ''}
              disabled={busy}
              onClick={() => change('configs', 'PATCH', { mode: k })}
            >
              {v}
            </button>
          ))}
        </div>
        <nav>
          {Object.entries(tabs).map(([name, Icon]) => (
            <button
              aria-pressed={tab === name}
              className={tab === name ? 'active' : ''}
              key={name}
              onClick={() => {
                open(name)
                search('')
              }}
            >
              <Icon />
              {name}
            </button>
          ))}
        </nav>
        <footer>
          <p>
            <Activity />
            {stats ? '运行中' : '连接中断或等待响应'}
          </p>
          Mihomo {data.version}
          <button
            onClick={() => {
              open('代理组')
              login('')
              set(null)
              update(null)
              fail('')
              search('')
            }}
          >
            <LogOut />
            退出
          </button>
        </footer>
      </aside>
      <section key={tab} aria-busy={busy}>
        <div className="row">
          <h1>{tab}</h1>
          <button disabled={busy} aria-label="刷新" onClick={() => run(() => refresh(token))}>
            <RefreshCw className={busy ? 'spinning' : ''} />
          </button>
        </div>
        <div className="stats">
          {[
            [ArrowDown, '下载速率', stats?.down, stats && size(stats.downloadTotal)],
            [ArrowUp, '上传速率', stats?.up, stats && size(stats.uploadTotal)],
            [Network, '活动连接', stats && links.length]
          ].map(([Icon, name, value, total]) => (
            <article key={name}>
              <p>
                <Icon />
                {name}
              </p>
              <strong>{value ?? '—'}</strong>
              {total && <small>累计 {total}</small>}
            </article>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        {tab !== '订阅' && (
          <label className="search">
            <Search />
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder={tab === '连接' ? '搜索目标地址' : '搜索代理组或节点'}
            />
          </label>
        )}
        {tab === '代理组' && (
          <>
            {data.mode === 'direct' && <p>当前为直连模式，节点选择将在切换模式后生效。</p>}
            {groups.map((g) => {
              const items = g.all.filter((n) => match(g.name) || match(n))
              if (!items.length) return null
              return (
                <article key={g.name}>
                  <div className="row">
                    <h2>{g.name}</h2>
                    <small>
                      {g.type} · {items.length}
                    </small>
                  </div>
                  <div className="nodes">
                    {items.map((n) => (
                      <button
                        disabled={busy || g.type !== 'Selector'}
                        key={n}
                        aria-pressed={g.now === n}
                        className={g.now === n ? 'selected' : ''}
                        onClick={() => change('proxies/' + path(g.name), 'PUT', { name: n })}
                      >
                        <span>
                          {n}
                          <small>{data.nodes[n]?.type}</small>
                        </span>
                        {g.now === n && <Check />}
                      </button>
                    ))}
                  </div>
                </article>
              )
            })}
            {!groups.some((g) => match(g.name) || g.all.some(match)) && <p>没有匹配的节点</p>}
          </>
        )}
        {tab === '连接' && (
          <article>
            {links
              .filter((c) => match(c.metadata.host || c.metadata.destinationIP || ''))
              .map((c) => (
                <div className="row line" key={c.id}>
                  <div>
                    {c.metadata.host || c.metadata.destinationIP}:{c.metadata.destinationPort}
                    <p>{c.chains.join(' → ')}</p>
                  </div>
                  <span>
                    ↓ {size(c.download)} ↑ {size(c.upload)}
                  </span>
                </div>
              ))}
            {!links.some((c) => match(c.metadata.host || c.metadata.destinationIP || '')) && (
              <p>{query ? '没有匹配的连接' : '暂无活动连接'}</p>
            )}
          </article>
        )}
        {tab === '订阅' && (
          <article>
            {data.sources.map((s) => (
              <div className="row line" key={s.name}>
                <div>
                  {s.name}
                  <p>{s.proxies?.length || 0} 个节点</p>
                </div>
                <button
                  disabled={busy}
                  onClick={() => change('providers/proxies/' + path(s.name), 'PUT')}
                >
                  更新订阅
                </button>
              </div>
            ))}
            {!data.sources.length && (
              <p>还没有订阅。请在 config.yaml 中启用 proxy-providers 并重建容器。</p>
            )}
          </article>
        )}
      </section>
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)

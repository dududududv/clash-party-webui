/* eslint-disable @typescript-eslint/explicit-function-return-type, react/prop-types -- Private React 19 components share the same application state */
import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Network,
  Layers,
  BookOpen,
  Activity,
  ScrollText,
  Boxes,
  Settings2,
  ShieldCheck,
  Power,
  ArrowUp,
  ArrowDown,
  Plus,
  RefreshCw,
  Search,
  ChevronDown,
  Check,
  Globe2,
  Route,
  Server,
  Trash2,
  X,
  Sun,
  Moon,
  ArrowUpDown,
  FileSliders,
  Gauge,
  PanelLeft,
  CloudDownload,
  Radio,
  LockKeyhole,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  Cloud,
  Wifi,
  Pause,
  Play
} from 'lucide-react'
import './main.css'

const nav = {
  代理组: Network,
  规则: BookOpen,
  连接: Activity,
  日志: ScrollText,
  资源: Boxes,
  覆写: FileSliders,
  DNS: Globe2,
  内核: Settings2
}
const modes = { rule: '规则', global: '全局', direct: '直连' }
const enc = encodeURIComponent
function size(n = 0) {
  const i = Math.min(4, Math.floor(Math.log(Math.max(n, 1)) / Math.log(1024)))
  return (n / 1024 ** i).toFixed(i ? 1 : 0) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][i]
}
const time = (t) => new Date(t).toLocaleString('zh-CN', { hour12: false })
const match = (n, q) => String(n).toLowerCase().includes(q.trim().toLowerCase())
async function api(key, url, method = 'GET', body) {
  const r = await fetch('/' + url, {
    method,
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(55000)
  })
  const result = await r.json()
  if (!r.ok) throw Error(r.status === 401 ? '管理密钥不正确' : result.error || '内核请求失败')
  return result
}
function Orbit() {
  return (
    <svg className="orbit" viewBox="0 0 360 200" aria-hidden="true">
      <defs>
        <radialGradient id="ball" cx=".3" cy=".25" r=".78">
          <stop stopColor="#fff" />
          <stop offset=".42" stopColor="#cdc6ff" />
          <stop offset=".85" stopColor="#8471eb" />
          <stop offset="1" stopColor="#6551cd" />
        </radialGradient>
      </defs>
      <g transform="rotate(-23 180 100)" stroke="#a49af5" fill="none">
        {[140, 163].map((r) => (
          <ellipse
            key={r}
            cx="180"
            cy="100"
            rx={r}
            ry={r / 3}
            strokeDasharray={r === 163 ? '3 6' : ''}
          />
        ))}
        <circle cx="180" cy="100" r="72" fill="url(#ball)" stroke="none" />
        <g stroke="white" opacity=".55">
          {[19, 42, 61, 71].map((r) => (
            <ellipse key={r} cx="180" cy="100" rx={r} ry="72" />
          ))}
          {[-48, -25, 0, 25, 48].map((y) => (
            <ellipse key={y} cx="180" cy={100 + y} rx={Math.sqrt(5184 - y * y)} ry="13" />
          ))}
        </g>
        <path d="M40 100a140 47 0 0 0 280 0" stroke="#fff" strokeWidth="2" />
        <circle cx="60" cy="76" r="9" fill="url(#ball)" />
        <circle cx="282" cy="132" r="12" fill="url(#ball)" />
      </g>
    </svg>
  )
}
function Icon({ title, icon: Glyph, ...props }) {
  return (
    <button type="button" className="icon" title={title} aria-label={title} {...props}>
      <Glyph />
    </button>
  )
}
function Traffic({ stats }) {
  const points = stats?.history || [],
    max = Math.max(1, ...points.flat())
  return (
    <div className="traffic">
      <div>
        <span>
          <ArrowDown /> {size(points.at(-1)?.[0])}/s
        </span>
        <span>
          <ArrowUp /> {size(points.at(-1)?.[1])}/s
        </span>
      </div>
      <svg viewBox="0 0 240 44" preserveAspectRatio="none" aria-label="最近一分钟流量">
        <defs>
          <linearGradient id="area" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".45" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1].map((i) => {
          const line = points
            .map((p, j) => 240 - (points.length - 1 - j) * 8 + ',' + (42 - (39 * p[i]) / max))
            .join(' ')
          return (
            <g key={i} color={i ? '#ee9671' : '#8874f4'}>
              <polygon points={'0,44 0,42 ' + line + ' 240,44'} fill="url(#area)" />
              <polyline
                points={'0,42 ' + line}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </g>
          )
        })}
      </svg>
      <div>
        <small>↓ {size(stats?.downloadTotal)}</small>
        <small>↑ {size(stats?.uploadTotal)}</small>
      </div>
    </div>
  )
}
function Nodes({ nodes, mode, q, request, run, change, busy }) {
  const [fold, setFold] = useState(() => JSON.parse(localStorage.getItem('fold') || '{}'))
  const [sort, order] = useState(false)
  const [delays, record] = useState({})
  const [testing, test] = useState(false)
  const groups = Object.values(nodes).filter(
    (n) => n.all && !n.hidden && (mode === 'global' ? n.name === 'GLOBAL' : n.name !== 'GLOBAL')
  )
  const sequence = new Map(nodes.GLOBAL?.all?.map((n, i) => [n, i]))
  groups.sort((a, b) => (sequence.get(a.name) ?? Infinity) - (sequence.get(b.name) ?? Infinity))
  async function probe(names) {
    test(true)
    const queue = [...new Set(names)]
    const worker = async () => {
      while (queue.length) {
        const n = queue.shift()
        record((old) => ({ ...old, [n]: -1 }))
        let d = 0
        try {
          d = (await request('proxies/' + enc(n) + '/delay')).delay || 0
        } catch {
          d = 0
        }
        record((old) => ({ ...old, [n]: d }))
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker))
    test(false)
  }
  const delay = (n) => delays[n] ?? nodes[n]?.history?.at(-1)?.delay
  function collapse(next) {
    setFold(next)
    localStorage.setItem('fold', JSON.stringify(next))
  }
  const all = groups.every((g) => fold[g.name])
  const shown = groups.filter((g) => match(g.name, q) || g.all.some((n) => match(n, q)))
  return (
    <>
      <div className="tools">
        <span>{groups.length} 个代理组</span>
        <button aria-pressed={sort} onClick={() => order(!sort)}>
          <ArrowUpDown />
          {sort ? '恢复顺序' : '延迟排序'}
        </button>
        <button onClick={() => collapse(Object.fromEntries(groups.map((g) => [g.name, !all])))}>
          {all ? <ZoomIn /> : <ZoomOut />}
          {all ? '全部展开' : '全部收起'}
        </button>
      </div>
      {mode === 'direct' && <p>直连模式下，代理组选择暂不生效。</p>}
      {!shown.length && <p>没有匹配的代理组</p>}
      {shown.map((g) => {
        const members = g.all.filter((n) => match(g.name, q) || match(n, q))
        if (sort) members.sort((a, b) => (delay(a) || Infinity) - (delay(b) || Infinity))
        const closed = !q && fold[g.name]
        const Symbol = g.type === 'URLTest' ? Gauge : g.type === 'Fallback' ? ShieldCheck : Route
        return (
          <article className="group" key={g.name}>
            <div className="row grouphead">
              <button
                className="title"
                aria-expanded={!closed}
                onClick={() => collapse({ ...fold, [g.name]: !closed })}
              >
                <b className="symbol">
                  <Symbol />
                </b>
                <span>
                  {g.name}
                  <small>
                    {g.type} · {members.length}
                  </small>
                </span>
              </button>
              <span className="now">{g.now}</span>
              <Icon
                icon={Gauge}
                title={'整组测速 · ' + g.name}
                disabled={testing}
                onClick={() => probe(members)}
              />
              <Icon
                icon={ChevronDown}
                title={closed ? '展开' : '折叠'}
                aria-expanded={!closed}
                onClick={() => collapse({ ...fold, [g.name]: !closed })}
              />
            </div>
            {!closed && (
              <div className="nodes">
                {members.map((n) => {
                  const ms = delay(n)
                  return (
                    <div className={'node ' + (g.now === n ? 'selected' : '')} key={n}>
                      <button
                        className="choose"
                        aria-pressed={g.now === n}
                        disabled={busy || !['Selector', 'URLTest', 'Fallback'].includes(g.type)}
                        onClick={() =>
                          run(
                            () => change('proxies/' + enc(g.name), 'PUT', { name: n }),
                            '已切换至 ' + n
                          )
                        }
                      >
                        <span>{n}</span>
                        <small>
                          {g.now === n && <Check />}
                          {nodes[n]?.type || 'Proxy'}
                          {nodes[n]?.udp ? ' · UDP' : ''}
                        </small>
                      </button>
                      <button
                        className={'delay ' + (ms === 0 ? 'bad' : ms > 0 ? 'good' : '')}
                        disabled={testing}
                        onClick={() => probe([n])}
                      >
                        {ms === -1 ? '…' : ms === 0 ? '超时' : ms ? ms + ' ms' : '测速'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </article>
        )
      })}
    </>
  )
}
function Profiles({ party, save, busy, run, launch }) {
  const [kind, select] = useState('url')
  const [name, rename] = useState('')
  const [url, link] = useState('')
  const [content, edit] = useState('')
  return (
    <>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault()
          run(async () => {
            await save({ action: 'add', name, ...(kind === 'url' ? { url } : { content }) })
            launch('代理组')
          }, '配置已启用')
        }}
      >
        <div className="row">
          <h2>导入配置</h2>
          <div className="seg">
            {['url', 'yaml'].map((k, i) => (
              <button type="button" key={k} aria-pressed={kind === k} onClick={() => select(k)}>
                {i ? '本地 YAML' : '订阅链接'}
              </button>
            ))}
          </div>
        </div>
        <label>
          配置名称
          <input
            value={name}
            required
            maxLength={80}
            placeholder="例如 家庭网络"
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        {kind === 'url' ? (
          <label>
            订阅链接
            <input
              type="url"
              required
              placeholder="https://"
              value={url}
              onChange={(e) => link(e.target.value)}
            />
          </label>
        ) : (
          <>
            <label>
              选择 YAML 文件
              <input
                type="file"
                accept=".yaml,.yml,.txt"
                onChange={async (e) => {
                  const f = e.target.files[0]
                  if (f) {
                    edit(await f.text())
                    if (!name) rename(f.name)
                  }
                }}
              />
            </label>
            <textarea
              aria-label="YAML"
              value={content}
              required
              onChange={(e) => edit(e.target.value)}
              placeholder="粘贴包含 proxies 或 proxy-providers 的 Clash YAML"
            />
          </>
        )}
        <div className="row">
          <small>仅导入可信的 Clash YAML。远程订阅每 6 小时更新。</small>
          <button disabled={busy} className="primary">
            <CloudDownload />
            导入并启用
          </button>
        </div>
      </form>
      <h2>配置列表</h2>
      {[{ id: '', name: '默认配置' }, ...party.profiles].map((p) => (
        <article key={p.id} className="row card">
          <Cloud />
          <span className="grow">
            {p.name}
            <small>
              {p.updated
                ? (p.remote ? '远程订阅' : '本地配置') + ' · ' + time(p.updated)
                : 'config.yaml'}
            </small>
            {p.usage && <small>{p.usage}</small>}
          </span>
          {p.id === party.active ? (
            <strong>使用中</strong>
          ) : (
            <button
              disabled={busy}
              onClick={() => run(() => save({ action: 'use', id: p.id }), '已启用')}
            >
              启用
            </button>
          )}
          {p.remote && (
            <Icon
              disabled={busy}
              title="更新订阅"
              icon={RefreshCw}
              onClick={() => run(() => save({ action: 'update', id: p.id }), '订阅已更新')}
            />
          )}
          {p.id && (
            <Icon
              disabled={busy}
              title="删除配置"
              icon={Trash2}
              onClick={() =>
                confirm('删除 ' + p.name + '？正在使用的配置将退回默认配置。') &&
                run(() => save({ action: 'remove', id: p.id }), '已删除')
              }
            />
          )}
        </article>
      ))}
    </>
  )
}
function Settings({ party, tab, run, request, save, busy, data }) {
  const [rules, edit] = useState(party.overrides)
  const [options, set] = useState({ ...party.options, servers: party.options.servers.join('\n') })
  const [host, domain] = useState('')
  const [answer, show] = useState('')
  const dns = tab === 'DNS'
  if (tab === '覆写')
    return (
      <article className="card">
        <h2>前置规则</h2>
        <p>按顺序优先匹配，再执行当前配置的规则。清空并保存可移除覆写。</p>
        <textarea
          aria-label="前置规则"
          value={rules}
          onChange={(e) => edit(e.target.value)}
          placeholder="- DOMAIN-SUFFIX,example.org,DIRECT"
        />
        <button
          className="primary"
          disabled={busy}
          onClick={() => run(() => save({ action: 'override', value: rules }), '规则已应用')}
        >
          保存并应用
        </button>
      </article>
    )
  return (
    <>
      <article className="card">
        <h2>{dns ? 'DNS 解析' : 'Mihomo ' + data.version}</h2>
        {!dns && (
          <>
            <p>混合代理端口 {data.port} · HTTP / SOCKS5</p>
            <label>
              日志级别
              <select
                value={options.level}
                onChange={(e) => set({ ...options, level: e.target.value })}
              >
                {['debug', 'info', 'warning', 'error', 'silent'].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <label className="row">
          {dns ? '启用内置 DNS' : '启用域名嗅探'}
          <input
            type="checkbox"
            checked={dns ? options.dns : options.sniff}
            onChange={(e) => set({ ...options, [dns ? 'dns' : 'sniff']: e.target.checked })}
          />
        </label>
        {dns && (
          <label>
            上游服务器，每行一个
            <textarea
              value={options.servers}
              onChange={(e) => set({ ...options, servers: e.target.value })}
            />
          </label>
        )}
        <button
          disabled={busy}
          className="primary"
          onClick={() =>
            run(
              () =>
                save({
                  ...options,
                  action: 'options',
                  servers: options.servers
                    .split('\n')
                    .map((x) => x.trim())
                    .filter(Boolean)
                }),
              '内核设置已应用'
            )
          }
        >
          保存并应用
        </button>
      </article>
      {dns && (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault()
            show('')
            run(async () => {
              const a = await request('dns/query?name=' + enc(host))
              show(a.Answer?.map((r) => r.data).join(' · ') || '无解析结果')
            })
          }}
        >
          <h2>DNS 查询</h2>
          <label>
            域名
            <input
              required
              placeholder="example.org"
              value={host}
              onChange={(e) => domain(e.target.value)}
            />
          </label>
          <button className="primary" disabled={busy}>
            查询 A 记录
          </button>
          <p>{answer}</p>
        </form>
      )}
    </>
  )
}
function Records({ tab, data, request, run, stats, q, busy, change }) {
  const [logs, update] = useState([])
  const [paused, pause] = useState(false)
  const [level, filter] = useState('')
  const [limit, more] = useState(100)
  useEffect(() => {
    if (tab !== '日志' || paused) return
    let active = true
    const load = () =>
      request('logs')
        .then((r) => {
          if (active) update(r.reverse())
        })
        .catch(() => {})
    load()
    const t = setInterval(load, 2000)
    return () => {
      active = false
      clearInterval(t)
    }
  }, [tab, paused, request])
  let rows = [],
    actions
  if (tab === '规则')
    rows = data.rules.map((r, i) => [i + 1, r.type, r.payload || '所有请求', r.proxy])
  if (tab === '连接') {
    actions = (
      <button
        disabled={busy || !stats?.connections?.length}
        onClick={() =>
          confirm('断开全部活动连接？') && run(() => request('connections', 'DELETE'), '已断开')
        }
      >
        断开全部
      </button>
    )
    rows = (stats?.connections || []).map((c) => [
      c.metadata.host || c.metadata.destinationIP,
      c.chains.join(' → '),
      c.rule,
      '↓ ' + size(c.download) + ' ↑ ' + size(c.upload),
      <Icon
        key={c.id}
        title="断开连接"
        icon={X}
        onClick={() => run(() => request('connections/' + enc(c.id), 'DELETE'), '连接已断开')}
      />
    ])
  }
  if (tab === '日志') {
    actions = (
      <>
        <select aria-label="日志级别" value={level} onChange={(e) => filter(e.target.value)}>
          <option value="">全部级别</option>
          {['info', 'warning', 'error', 'debug'].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <Icon
          icon={paused ? Play : Pause}
          title={paused ? '继续' : '暂停'}
          onClick={() => pause(!paused)}
        />
      </>
    )
    rows = logs
      .filter((l) => !level || l.type === level)
      .map((l) => [time(l.time).split(' ').at(-1), l.type, l.payload])
  }
  if (tab === '资源')
    rows = data.providers.map((p) => [
      p.name,
      p.type,
      p.vehicleType,
      p.updatedAt ? time(p.updatedAt) : '',
      p.vehicleType === 'HTTP' && (
        <Icon
          key={p.name}
          title="更新资源"
          icon={RefreshCw}
          disabled={busy}
          onClick={() =>
            run(() => change('providers/' + p.kind + '/' + enc(p.name), 'PUT'), '已更新')
          }
        />
      )
    ])
  const items = rows.filter((row) => row.some((n) => match(n, q)))
  return (
    <article className="card">
      <div className="tools">
        <span>
          {items.length} 条{q ? '匹配结果' : '记录'}
        </span>
        {actions}
      </div>
      {!items.length && <p>{q ? '无匹配结果' : '暂无' + tab}</p>}
      {items.slice(0, limit).map((row, i) => (
        <div className={'record r' + tab} key={i}>
          {row.map((v, j) => (
            <span key={j}>{v}</span>
          ))}
        </div>
      ))}
      {limit < items.length && <button onClick={() => more(limit + 100)}>显示更多</button>}
    </article>
  )
}
function App() {
  const [data, set] = useState(null)
  const [tab, open] = useState('代理组')
  const [q, search] = useState('')
  const [stats, update] = useState(null)
  const [busy, wait] = useState(false)
  const [notice, tell] = useState(null)
  const [theme, toggle] = useState(
    localStorage.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  )
  const [drawer, menu] = useState(false)
  useEffect(() => {
    function close(e) {
      if (e.key === 'Escape') menu(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])
  const timer = useRef()
  const key = useRef('')
  const request = useRef((...args) => api(key.current, ...args)).current
  async function refresh() {
    const [party, config, version, nodes, rules, proxies, resources] = await Promise.all(
      [
        'party',
        'configs',
        'version',
        'proxies',
        'rules',
        'providers/proxies',
        'providers/rules'
      ].map((u) => request(u))
    )
    set({
      party,
      ...config,
      version: version.version,
      nodes: nodes.proxies,
      rules: rules.rules || [],
      providers: [
        ...Object.values(proxies.providers)
          .filter((p) => p.vehicleType !== 'Compatible')
          .map((p) => ({ ...p, kind: 'proxies' })),
        ...Object.values(resources.providers).map((p) => ({ ...p, kind: 'rules' }))
      ]
    })
  }
  async function run(fn, message) {
    clearTimeout(timer.current)
    tell(null)
    wait(true)
    try {
      await fn()
      if (message) {
        tell({ message })
        timer.current = setTimeout(() => tell(null), 2700)
      }
    } catch (e) {
      tell({ message: e.message, error: true })
    } finally {
      wait(false)
    }
  }
  const active = !!data
  useEffect(() => {
    if (!active) return
    let stopped = false,
      t,
      prev
    async function tick() {
      try {
        const s = await request('connections')
        if (stopped) return
        const now = performance.now()
        const speeds = ['downloadTotal', 'uploadTotal'].map((k) =>
          prev ? Math.max(0, ((s[k] - prev[k]) * 1000) / (now - prev.time)) : 0
        )
        prev = { ...s, time: now }
        update((old) => ({ ...s, history: [...(old?.history || []).slice(-30), speeds] }))
      } catch {
        if (!stopped) update(null)
      }
      if (!stopped) t = setTimeout(tick, 2000)
    }
    tick()
    return () => {
      stopped = true
      clearTimeout(t)
    }
  }, [active, request])
  function launch(name) {
    open(name)
    search('')
    menu(false)
    tell(null)
    window.scrollTo(0, 0)
  }
  function switchTheme() {
    const dark =
      theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches)
    localStorage.theme = dark ? 'light' : 'dark'
    toggle(localStorage.theme)
  }
  const brand = (
    <div className="brand">
      <img src="./icon.png" alt="" />
      Clash Party <small>NAS</small>
    </div>
  )
  const alert = notice && (
    <div
      role="alert"
      className={'notice ' + (notice.error ? 'bad' : '')}
      onClick={() => tell(null)}
    >
      {notice.message}
      <X />
    </div>
  )
  if (!data)
    return (
      <main className="login" data-theme={theme}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            key.current = e.target.elements.secret.value.trim()
            run(refresh)
          }}
        >
          {brand}
          <Orbit />
          <h1>连接到 Clash Party</h1>
          <p>
            <Server />
            {location.host}
          </p>
          <label>
            <LockKeyhole />
            管理密钥
            <input
              name="secret"
              type="password"
              required
              autoComplete="current-password"
              placeholder="输入 config.yaml 中的 secret"
            />
          </label>
          {alert}
          <button className="primary" disabled={busy}>
            {busy ? '连接中…' : '连接'}
            <ArrowRight />
          </button>
        </form>
      </main>
    )
  async function change(...args) {
    await request(...args)
    await refresh()
  }
  const save = (b) => change('party', 'POST', b)
  const { party, mode, nodes } = data
  const profile = party.profiles.find((p) => p.id === party.active)
  const props = {
    party,
    run,
    request,
    change,
    save,
    busy,
    data,
    stats,
    mode,
    nodes,
    q,
    launch,
    tab
  }
  const searchable = ['代理组', '日志', '规则', '连接', '资源'].includes(tab)
  const empty =
    !profile &&
    !data.providers.length &&
    Object.values(nodes).every(
      (n) => !n.all || n.name === 'GLOBAL' || n.all.every((m) => ['DIRECT', 'REJECT'].includes(m))
    )
  return (
    <main data-theme={theme} className={'app ' + (drawer ? 'drawer' : '')}>
      {drawer && <button className="scrim" aria-label="关闭菜单" onClick={() => menu(false)} />}
      <aside>
        {brand}
        <div className="seg mode" style={{ '--index': Object.keys(modes).indexOf(mode) }}>
          {Object.entries(modes).map(([k, v]) => (
            <button
              aria-pressed={k === mode}
              key={k}
              disabled={busy}
              onClick={() => run(() => save({ action: 'mode', mode: k }), v + '模式已启用')}
            >
              {v}
            </button>
          ))}
        </div>
        <button
          className="profile"
          aria-pressed={tab === '订阅管理'}
          onClick={() => launch('订阅管理')}
        >
          <Layers />
          <span>
            {profile?.name || '默认配置'}
            <small>订阅管理 · {party.profiles.length}</small>
          </span>
          <ChevronDown />
        </button>
        <nav>
          {Object.entries(nav).map(([name, Glyph]) => (
            <button aria-pressed={tab === name} key={name} onClick={() => launch(name)}>
              <Glyph />
              <span>{name}</span>
              <small>
                {
                  {
                    连接: stats?.connections?.length || 0,
                    规则: data.rules.length,
                    代理组: Object.values(nodes).filter(
                      (g) => g.all && !g.hidden && g.name !== 'GLOBAL'
                    ).length
                  }[name]
                }
              </small>
            </button>
          ))}
        </nav>
        <Traffic stats={stats} />
        <footer>
          <div className="row">
            <span>
              <i className={stats ? 'online' : ''} />
              Mihomo {data.version}
            </span>
            <small>{stats?.memory ? size(stats.memory) : '—'}</small>
          </div>
          <div className="row">
            <span>
              <Radio />
              混合端口 {data.port}
            </span>
            <Icon
              title="退出"
              icon={Power}
              disabled={busy}
              onClick={() => {
                key.current = ''
                set(null)
                update(null)
                launch('代理组')
              }}
            />
          </div>
        </footer>
      </aside>
      <section>
        <header>
          <Icon title="菜单" icon={PanelLeft} onClick={() => menu(true)} />
          <h1>{tab}</h1>
          <div className="grow" />
          {searchable && (
            <div className="search">
              <Search />
              <input
                type="search"
                aria-label="搜索"
                placeholder={tab === '代理组' ? '搜索代理组或节点' : '搜索' + tab}
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </div>
          )}
          <Icon
            icon={RefreshCw}
            title="刷新"
            disabled={busy}
            onClick={() => run(refresh, '已刷新')}
          />
          <Icon icon={theme === 'dark' ? Sun : Moon} title="切换主题" onClick={switchTheme} />
        </header>
        <div className="content" key={tab}>
          {alert}
          {tab === '代理组' && (
            <>
              {empty ? (
                <div className="welcome">
                  <div>
                    <h2>添加你的第一份订阅</h2>
                    <p>当前仅有直连和拒绝策略。导入订阅或本地配置后即可选择节点。</p>
                    <button className="primary" onClick={() => launch('订阅管理')}>
                      <Plus />
                      导入配置
                    </button>
                  </div>
                  <Orbit />
                </div>
              ) : (
                <div className="summary">
                  <Wifi />
                  <span>{profile?.name || '默认配置'}</span>
                  <small>{profile ? time(profile.updated) : 'config.yaml'}</small>
                  <div className="grow" />
                  <button onClick={() => launch('订阅管理')}>
                    <Layers />
                    管理订阅
                  </button>
                </div>
              )}
              <Nodes key={party.active} {...props} />
            </>
          )}
          {tab === '订阅管理' && <Profiles {...props} />}
          {['规则', '资源', '连接', '日志'].includes(tab) && <Records {...props} />}
          {['覆写', 'DNS', '内核'].includes(tab) && <Settings {...props} />}
        </div>
      </section>
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)

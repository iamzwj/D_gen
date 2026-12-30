import { useEffect, useState } from 'react'
import GlobalBackground from '../GlobalBackground.jsx'
import './autoDeployDeck.css'

function Arrow({ top, sub, reverse = false }) {
  return (
    <div className={`dg-conn ${top || sub ? 'is-labeled' : ''}`} aria-hidden="true">
      {top && <span className="dg-conn-top">{top}</span>}
      <span className={`dg-arrow-line ${reverse ? 'is-reverse' : ''}`} />
      {sub && <span className="dg-conn-sub">{sub}</span>}
    </div>
  )
}

function HeroLoopVisual() {
  const [active, setActive] = useState(0)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (mq?.matches) return undefined
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % 3)
    }, 2400)
    return () => window.clearInterval(timer)
  }, [])

  const items = [
    {
      id: 'coding',
      label: '本地 Coding',
      sub: '本地编写',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M8 20h8M12 16v4" />
          <path d="m10 8.5-2 1.8 2 1.8M14 8.5l2 1.8-2 1.8" />
        </svg>
      ),
    },
    {
      id: 'github',
      label: 'GitHub',
      sub: '代码仓库',
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
        </svg>
      ),
    },
    {
      id: 'server',
      label: '服务器',
      sub: '自动上线',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="6" rx="1.5" />
          <rect x="3" y="14" width="18" height="6" rx="1.5" />
          <path d="M7 7h.01M7 17h.01M11 7h6M11 17h6" />
        </svg>
      ),
    },
  ]

  function slotFor(index) {
    const offset = (index - active + 3) % 3
    if (offset === 0) return 'is-center'
    if (offset === 1) return 'is-right'
    return 'is-left'
  }

  return (
    <div className="mag-carousel" aria-label="本地 Coding、GitHub、服务器 轮替闭环">
      <div className="mag-carousel-glow" aria-hidden="true" />
      <svg className="mag-carousel-track" viewBox="0 0 260 150" aria-hidden="true">
        <ellipse cx="130" cy="78" rx="108" ry="30" />
      </svg>
      <div className="mag-carousel-stage">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={`mag-carousel-card ${slotFor(index)}`}
            onClick={() => setActive(index)}
            aria-label={item.label}
          >
            <span className="mag-carousel-icon">{item.icon}</span>
            <span className="mag-carousel-label">{item.label}</span>
            <span className="mag-carousel-sub">{item.sub}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function FigFourParts() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 01 — 本地单机文件 vs 完整可访问网站的四块拼图</figcaption>
      <div className="dg-row">
        <div className="dg-node is-dashed is-compact">
          <span className="dg-kicker">仅在本地</span>
          <strong className="dg-title">单机 HTML 文件</strong>
          <span className="dg-desc">外部无法链接访问</span>
        </div>

        <div className="dg-divider-gap" aria-hidden="true" />

        <div className="dg-node is-compact">
          <span className="dg-kicker">01 写代码</span>
          <strong className="dg-title">Vibe Coding</strong>
          <span className="dg-desc">AI 生成，最简单</span>
        </div>

        <Arrow />

        <div className="dg-node is-primary is-compact">
          <span className="dg-kicker">02 存源文件</span>
          <strong className="dg-title">GitHub 代码库</strong>
          <span className="dg-desc">免费 · 跨设备编辑</span>
        </div>

        <Arrow />

        <div className="dg-node is-primary is-compact">
          <span className="dg-kicker">03 24h 在线主机</span>
          <strong className="dg-title">云服务器</strong>
          <span className="dg-highlight-note">约 99 元/年</span>
        </div>

        <Arrow reverse />

        <div className="dg-node is-compact">
          <span className="dg-kicker">04 访问入口</span>
          <strong className="dg-title">域名</strong>
          <span className="dg-desc">下期展开</span>
        </div>
      </div>
    </figure>
  )
}

function FigThreePartLinkage() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 02 — 多 AI 工具共用本地目录，并通过两段自动联动直达云服务器</figcaption>
      <div className="dg-row align-center">
        <div className="dg-tool-stack">
          <div className="dg-tool-chip">之前多用：Codex</div>
          <div className="dg-tool-chip is-active">现在多用：Antigravity</div>
          <div className="dg-tool-chip is-dashed">未来新 AI 工具…</div>
        </div>

        <Arrow />

        <div className="dg-node">
          <span className="dg-kicker">本地电脑</span>
          <strong className="dg-title">同一项目目录</strong>
          <span className="dg-desc">含仓库规则说明</span>
        </div>

        <Arrow top="联动 ① 自动推送" sub="pull / push" />

        <div className="dg-node is-primary">
          <span className="dg-kicker">唯一源文件</span>
          <strong className="dg-title">GitHub 代码库</strong>
          <span className="dg-desc">跨工具版本对齐</span>
        </div>

        <Arrow top="联动 ② 自动部署" sub="Actions + SSH" />

        <div className="dg-node is-primary">
          <span className="dg-kicker">线上运行环境</span>
          <strong className="dg-title">云服务器</strong>
          <span className="dg-desc">网页自动更新</span>
        </div>
      </div>
    </figure>
  )
}

function FigLocalToGithub() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 03 — 第一段联动原理：本机一次授权通行证 + main 正式版发令枪</figcaption>
      <div className="dg-row">
        <div className="dg-node">
          <span className="dg-kicker">本地电脑 · 已办好一次登录授权</span>
          <strong className="dg-title">本机免密通行证（Token）</strong>
          <span className="dg-desc">AI 替你敲 commit 与 push，免每次输密码</span>
        </div>

        <Arrow top="git push" sub="携带本地凭证" />

        <div className="dg-branches">
          <div className="dg-branch-row">
            <div className="dg-branch-track is-draft" aria-hidden="true">
              <span className="dg-dot is-muted" />
              <span className="dg-dot is-muted" />
            </div>
            <div className="dg-branch-copy">其他分支：草稿实验，不触发上线</div>
          </div>

          <div className="dg-branch-row">
            <div className="dg-branch-track" aria-hidden="true">
              <span className="dg-dot" />
              <span className="dg-dot" />
              <span className="dg-dot is-head" />
            </div>
            <div className="dg-branch-copy is-main">
              <strong>main 主分支：正式上线版</strong>
              <span>推进 main = 拍板定稿，立即触发部署</span>
            </div>
          </div>
        </div>
      </div>
    </figure>
  )
}

function FigGithubToServer() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 04 — 第二段联动原理：Actions 云端打包 → Secrets 取私钥 → SSH 连上云服务器</figcaption>
      <div className="dg-row">
        <div className="dg-node is-primary">
          <span className="dg-kicker">01 GITHUB ACTIONS</span>
          <strong className="dg-title">免费云端临时电脑打包</strong>
          <span className="dg-desc">盯住 main 更新，自动编译网页</span>
          <span className="dg-highlight-note">不消耗 99 元小服务器内存</span>
        </div>

        <Arrow />

        <div className="dg-node">
          <span className="dg-kicker">02 SECRETS 密码保险箱</span>
          <strong className="dg-title">取出 SSH 私钥（钥匙）</strong>
          <span className="dg-desc">私钥与 API 密码全部锁在后台</span>
          <span className="dg-highlight-note">代码零密码，公开分享也安全</span>
        </div>

        <Arrow top="SSH 通道" sub="加密传输" />

        <div className="dg-node is-primary">
          <span className="dg-kicker">03 腾讯云服务器</span>
          <strong className="dg-title">核对 SSH 公钥（门锁）</strong>
          <span className="dg-desc">门锁对上钥匙，自动放行新文件</span>
          <span className="dg-highlight-note">→ 刷新服务，网页立即生效</span>
        </div>
      </div>
    </figure>
  )
}

function FigFiveStepTimeline() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 05 — 日常改一句话需求的 5 步全自动闭环（全程约 1–2 分钟）</figcaption>
      <div className="dg-row">
        <div className="dg-node is-compact">
          <span className="dg-kicker">STEP 1 · 人指挥</span>
          <strong className="dg-title">本地 Vibe Coding</strong>
        </div>
        <Arrow />
        <div className="dg-node is-primary is-compact">
          <span className="dg-kicker">STEP 2 · 自动</span>
          <strong className="dg-title">push 到 main</strong>
        </div>
        <Arrow />
        <div className="dg-node is-primary is-compact">
          <span className="dg-kicker">STEP 3 · 自动</span>
          <strong className="dg-title">Actions 云端打包</strong>
        </div>
        <Arrow />
        <div className="dg-node is-primary is-compact">
          <span className="dg-kicker">STEP 4 · 自动</span>
          <strong className="dg-title">SSH 增量同步</strong>
        </div>
        <Arrow />
        <div className="dg-node is-strong is-compact">
          <span className="dg-kicker">STEP 5 · 自动</span>
          <strong className="dg-title">刷新上线生效</strong>
        </div>
      </div>
    </figure>
  )
}

const SECTIONS = [
  { id: 'cover', num: '', label: '封面' },
  { id: 'sec-01', num: '01', label: '四个必备部分' },
  { id: 'sec-02', num: '02', label: '三端联动与跨工具' },
  { id: 'sec-03', num: '03', label: '自动推送与 main' },
  { id: 'sec-04', num: '04', label: 'Actions 与 SSH' },
  { id: 'sec-05', num: '05', label: '五步完整闭环' },
  { id: 'sec-06', num: '06', label: '总结与预告' },
]

export default function AutoDeployDeck() {
  const [activeId, setActiveId] = useState('cover')
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement
      const max = doc.scrollHeight - doc.clientHeight
      setProgress(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const nodes = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean)
    if (!nodes.length) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (hit?.target?.id) setActiveId(hit.target.id)
      },
      { rootMargin: '-15% 0px -60% 0px', threshold: [0.1, 0.4] },
    )
    nodes.forEach((n) => observer.observe(n))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="mag-page">
      <GlobalBackground />

      <header className="mag-topbar">
        <div className="mag-topbar-inner">
          <span className="mag-brand-tag">VIBE CODING NOTES</span>
          <nav className="mag-nav" aria-label="章节目录">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={activeId === s.id ? 'is-active' : ''}
              >
                {s.num && <span>{s.num}</span>}
                {s.label}
              </a>
            ))}
          </nav>
        </div>
        <div className="mag-progress" style={{ width: `${progress}%` }} aria-hidden="true" />
      </header>

      <main className="mag-main">
        {/* ==================== 封面 ==================== */}
        <header className="mag-cover" id="cover">
          <div className="mag-cover-rail">
            <span className="mag-cover-badge">月会分享</span>
            <p>
              结合近期开发经验
              <br />
              分享自动部署 TIPS
            </p>
          </div>

          <div className="mag-body">
            <div className="mag-cover-head">
              <h1 className="mag-h1">
                <span className="mag-h1-main">AI 时代的独立开发闭环</span>
                <span className="mag-h1-sub">
                  <span className="mag-nowrap">从本地 Vibe Coding</span>{' '}
                  <span className="mag-nowrap">到自动部署上线</span>
                </span>
              </h1>
              <HeroLoopVisual />
            </div>
            <p className="mag-cover-lead">
              大家现在都在用 AI 工具写代码，随着 AI 越发成熟，写代码本身会越来越容易。但{' '}
              <strong>AI 再好用也只是工具，真正把产品跑通依然离不开人的指挥</strong>——你可以不懂怎么手敲代码，但一定要懂「本地写代码 → 代码库 → 云服务器」是如何自动联动运转的。
            </p>

            <div className="mag-cover-toc">
              <div>
                <small>01 — 02 · 全局认知</small>
                <p>跑通网页的四个必备部分，以及为什么要用自己的代码库与服务器</p>
              </div>
              <div>
                <small>03 — 04 · 核心专业知识</small>
                <p>本机免密自动推送、main 主分支、Actions 云端打包与 SSH 密钥安全</p>
              </div>
              <div>
                <small>05 — 06 · 闭环串讲</small>
                <p>本地改一句话后台两分钟的完整接力，以及跨 AI 工具即拿即用总结</p>
              </div>
            </div>
          </div>
        </header>

        {/* ==================== 01 四个必备部分 ==================== */}
        <section className="mag-chapter" id="sec-01">
          <aside className="mag-rail">
            <div className="mag-rail-inner">
              <span className="mag-num">01</span>
              <span className="mag-topic">网站四个必备部分</span>
              <span className="mag-subtopic">从本地单机文件到公开网站</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">
              <span className="mag-nowrap">跑通一个公开可用的网页，</span>
              <span className="mag-nowrap">需要哪四块拼图？</span>
            </h2>
            <p className="mag-intro">
              在电脑本地做出的一个 HTML 只是单机文件，自己能用浏览器打开，但别人访问不了。想让它变成随时随地谁都能打开的线上应用，需要以下四个部分配合：
            </p>

            <FigFourParts />

            <div className="mag-list">
              <div className="mag-item">
                <div className="mag-item-term">
                  1. 写代码
                  <small>Vibe Coding</small>
                </div>
                <p className="mag-item-desc">
                  <strong>目前最简单的一步。</strong>AI 已经能把代码写得非常好，几乎你把需求跟它说清楚都能实现。大家平时用 WorkBuddy 做 HTML 或小工具，核心就是这一步。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">
                  2. 代码库
                  <small>GitHub 云端源文件</small>
                </div>
                <p className="mag-item-desc">
                  用 WorkBuddy 时源文件放在平台自己的云上；如果将来要自己做项目，一定要用 <span className="mag-hl">GitHub</span>：第一不占本地电脑空间，第二免费云存储，第三 <span className="mag-hl">跨设备、跨 AI 工具编辑非常方便</span>。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">
                  3. 云服务器
                  <small>24 小时在线电脑</small>
                </div>
                <p className="mag-item-desc">
                  把网页放到云服务器上，才能 24 小时在线让别人随时访问。<span className="mag-hl">腾讯云服务器一年也就 99 块钱</span>，AI 时代备一台真的一劳永逸。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">
                  4. 域名
                  <small>访问入口 · 下期展开</small>
                </div>
                <p className="mag-item-desc">
                  拥有一个主域名，其实就可以拆出很多个<strong>可独立使用的子域名</strong>给不同项目用。域名解析与子域名配置比较细，留到下次专门展开分享。
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 02 三端自动联动与跨工具红利 ==================== */}
        <section className="mag-chapter" id="sec-02">
          <aside className="mag-rail">
            <div className="mag-rail-inner">
              <span className="mag-num">02</span>
              <span className="mag-topic">三端联动与跨工具</span>
              <span className="mag-subtopic">脱离平台云，AI 工具随时换</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">
              <span className="mag-nowrap">脱离平台云：三端自动联动，</span>
              <span className="mag-nowrap">AI 工具即拿即用</span>
            </h2>
            <p className="mag-intro">
              从 WorkBuddy 这种平台托管走向自己的独立项目，总不能每次在本地改个小功能都手动打包、手动传服务器。我们要解决的就是<strong>「本地 Vibe Coding → GitHub 代码库 → 云服务器」</strong>的自动联动——而一旦源文件放在 GitHub，还会顺带解锁一个巨大红利：<strong>AI 工具可以随时换着用</strong>。
            </p>

            <FigThreePartLinkage />

            <div className="mag-list">
              <div className="mag-item">
                <div className="mag-item-term">
                  跨工具即拿即用
                  <small>Codex → Antigravity</small>
                </div>
                <p className="mag-item-desc">
                  我之前用 <strong>Codex</strong> 多，现在用 <strong>Antigravity</strong> 多。因为不同 AI 打开的都是电脑里<span className="mag-hl">同一个本地项目目录</span>，且仓库里放了一份项目规则文件（写清规范和“改完自动上线”），任何新工具一接手就能直接干活。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">
                  多端同步修改
                  <small>pull &amp; push 对齐</small>
                </div>
                <p className="mag-item-desc">
                  源文件统一以 GitHub 为准。A 工具改完推（<code>push</code>）上去，换 B 工具或换台电脑拉取（<code>pull</code>）最新代码接着改，版本永远对齐，绝不被单一平台绑死。
                </p>
              </div>
            </div>

            <div className="mag-note">
              <strong>接下来拆解核心技术原理</strong>
              <p>要让整条链路全自动跑起来，只需要搞懂两段接力：第一段「本地怎么自动推上 GitHub」，第二段「GitHub 怎么自动部署到云服务器」。</p>
            </div>
          </div>
        </section>

        {/* ==================== 03 第一段联动：本地到 GitHub ==================== */}
        <section className="mag-chapter" id="sec-03">
          <aside className="mag-rail">
            <div className="mag-rail-inner">
              <span className="mag-num">03</span>
              <span className="mag-topic">第一段自动联动</span>
              <span className="mag-subtopic">本地电脑 → GitHub 代码库</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">
              <span className="mag-nowrap">本地怎么免密“自动推送”？</span>
              <span className="mag-nowrap">main 又是什么？</span>
            </h2>
            <p className="mag-intro">
              平时登录网站都要输密码，为什么我在本地跟 AI 说完修改需求，代码自己就传进我的 GitHub 并触发上线了？核心就靠下面两个机制：
            </p>

            <FigLocalToGithub />

            <div className="mag-list">
              <div className="mag-item">
                <div className="mag-item-term">
                  本机免密通行证
                  <small>本地授权凭证 Token</small>
                </div>
                <p className="mag-item-desc">
                  电脑提前做过一次 GitHub 登录授权，在本地存好了<span className="mag-hl">访问凭证（通行证）</span>。AI 并没有绕过权限，它只是替你在电脑后台敲了保存（<code>git commit</code>）和推送（<code>git push</code>）命令，电脑自动带上通行证完成上传。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">
                  main 主分支
                  <small>正式上线的发令枪</small>
                </div>
                <p className="mag-item-desc">
                  GitHub 代码库里可以开草稿分支做测试，不影响线上；而 <span className="mag-hl">main 就是最核心的“正式版主线”</span>。我们定好规则：<strong>只要有新代码被推进 <code>main</code>，就代表确认定稿，立刻打响下一棒自动部署的发令枪。</strong>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 04 第二段联动：GitHub 到云服务器 ==================== */}
        <section className="mag-chapter" id="sec-04">
          <aside className="mag-rail">
            <div className="mag-rail-inner">
              <span className="mag-num">04</span>
              <span className="mag-topic">第二段自动联动</span>
              <span className="mag-subtopic">GitHub → 腾讯云服务器</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">
              <span className="mag-nowrap">进了 GitHub 后，</span>
              <span className="mag-nowrap">怎么自动打包并安全发到服务器？</span>
            </h2>
            <p className="mag-intro">
              代码推进 <code>main</code> 还只是存好了源文件。要让它自动变成云服务器上的最新网页，由 <strong>GitHub Actions</strong> 负责打包干活，由 <strong>SSH + Secrets</strong> 负责跨机器安全投递：
            </p>

            <FigGithubToServer />

            <div className="mag-list">
              <div className="mag-item">
                <div className="mag-item-term">
                  GitHub Actions
                  <small>24h 自动打包流水线</small>
                </div>
                <p className="mag-item-desc">
                  在仓库里放好一份部署脚本（<code>workflow.yml</code>），Actions 会全天候盯着 <code>main</code>。一旦发现新代码，立刻<span className="mag-hl">免费拉起一台云端临时电脑把网页编译打包好</span>——编译最吃内存，放在 GitHub 云端做完，<strong>完全不消耗你那台 99 元小服务器的性能</strong>。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">
                  SSH 加密通道
                  <small>公钥门锁 + 私钥钥匙</small>
                </div>
                <p className="mag-item-desc">
                  GitHub 要远程登录你的腾讯云传文件、刷新服务，走的就是 <span className="mag-hl">SSH 加密遥控通道</span>。它采用配对的「锁和钥匙」：<strong>公钥（门锁）</strong>装在腾讯云服务器上，<strong>私钥（钥匙）</strong>由 GitHub 拿着去开门。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">
                  GitHub Secrets
                  <small>密码保险箱 · 安全红线</small>
                </div>
                <p className="mag-item-desc">
                  SSH 私钥和项目用到的各类 API 密钥，全部锁在 GitHub 仓库后台的 <span className="mag-hl">Secrets 密码保险箱</span> 里，<strong>绝不写进代码文件</strong>。哪怕把代码库公开分享给别人学习，别人也拿不到钥匙、进不了你的服务器。
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 05 五步完整闭环 ==================== */}
        <section className="mag-chapter" id="sec-05">
          <aside className="mag-rail">
            <div className="mag-rail-inner">
              <span className="mag-num">05</span>
              <span className="mag-topic">五步完整闭环</span>
              <span className="mag-subtopic">日常改功能的后台全过程</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">
              <span className="mag-nowrap">串成一条线：本地改一句话，</span>
              <span className="mag-nowrap">后台发生了什么？</span>
            </h2>
            <p className="mag-intro">
              当上面这套配置搭通一次之后，平时每一次修改功能，都会按下面这 5 步在两分钟内自动跑完：
            </p>

            <FigFiveStepTimeline />

            <div className="mag-list">
              <div className="mag-item">
                <div className="mag-item-term">第 1 步 · 本地改码</div>
                <p className="mag-item-desc">在 Antigravity（或 Codex）里用自然语言提修改需求，AI 修改本地源文件并完成自检。</p>
              </div>
              <div className="mag-item">
                <div className="mag-item-term">第 2 步 · 自动推送</div>
                <p className="mag-item-desc">AI 调用电脑本机授权好的通行证，自动执行 <code>git push</code> 把改动推入 GitHub 的 <code>main</code> 主分支。</p>
              </div>
              <div className="mag-item">
                <div className="mag-item-term">第 3 步 · 云端打包</div>
                <p className="mag-item-desc">GitHub 监测到 <code>main</code> 更新，自动触发 <code>GitHub Actions</code> 在云端把前端网页打包好。</p>
              </div>
              <div className="mag-item">
                <div className="mag-item-term">第 4 步 · 加密传输</div>
                <p className="mag-item-desc">Actions 从 <code>Secrets</code> 保险箱取出 <code>SSH</code> 私钥连上腾讯云，只把改动过的文件增量同步过去。</p>
              </div>
              <div className="mag-item">
                <div className="mag-item-term">第 5 步 · 生效验收</div>
                <p className="mag-item-desc">云服务器按需刷新服务并自动完成健康检查，外部打开网址看到的就是最新效果。</p>
              </div>
            </div>

            <div className="mag-note">
              <strong>体验上的质变</strong>
              <p>全程只有第 1 步需要你开口指挥，第 2–5 步零手动传文件、零登录服务器敲命令。</p>
            </div>
          </div>
        </section>

        {/* ==================== 06 总结与预告 ==================== */}
        <section className="mag-chapter" id="sec-06">
          <aside className="mag-rail">
            <div className="mag-rail-inner">
              <span className="mag-num">06</span>
              <span className="mag-topic">总结与下期预告</span>
              <span className="mag-subtopic">工具常换，底层逻辑长留</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">
              <span className="mag-nowrap">AI 负责写好代码，</span>
              <span className="mag-nowrap">人负责搭好运转逻辑</span>
            </h2>

            <div className="mag-list">
              <div className="mag-item">
                <div className="mag-item-term">独立阵地成本极低</div>
                <p className="mag-item-desc">
                  本地 AI 工具 + 免费的 <span className="mag-hl">GitHub 代码库</span> + <span className="mag-hl">99 元/年云服务器</span> + 主域名，就能脱离平台云限制，跑起完全属于自己的 24 小时在线项目。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">工具可换资产永留</div>
                <p className="mag-item-desc">
                  从 WorkBuddy、Codex 到 Antigravity，AI 工具每个月都在进化；只要源文件在 GitHub、规则写在仓库里，任何新工具拿来都能即拿即用。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">下次分享预告</div>
                <p className="mag-item-desc">
                  <strong>域名解析与子域名实战</strong>：怎么把买来的域名指向这台云服务器？以及怎么用一个主域名拆出多个独立使用的子域名？
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

import { useEffect, useState } from 'react'
import GlobalBackground from '../GlobalBackground.jsx'
import './autoDeployDeck.css'

function FigFourParts() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 01 — 本地单机文件 vs 完整可访问网站的四块拼图</figcaption>
      <svg className="mag-svg" viewBox="0 0 780 112" role="img" aria-label="网页运行四个必备部分流向图">
        <defs>
          <marker id="m-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <rect x="1" y="8" width="158" height="96" fill="rgba(15,17,23,0.5)" stroke="rgba(255,255,255,0.22)" strokeDasharray="4 4" />
        <text x="16" y="34" fill="#7e8796" fontSize="11" fontFamily="monospace">仅在本地</text>
        <text x="16" y="60" fill="#bcc4d0" fontSize="14" fontWeight="600">单机 HTML 文件</text>
        <text x="16" y="84" fill="#7e8796" fontSize="12">别人无法通过链接访问</text>

        <rect x="189" y="8" width="130" height="96" fill="rgba(69,137,255,0.08)" stroke="rgba(142,192,255,0.42)" />
        <text x="204" y="34" fill="#8ec0ff" fontSize="11" fontFamily="monospace">01 写代码</text>
        <text x="204" y="60" fill="#ffffff" fontSize="14.5" fontWeight="700">Vibe Coding</text>
        <text x="204" y="84" fill="#bcc4d0" fontSize="12">AI 生成，最简单</text>

        <line x1="319" y1="56" x2="345" y2="56" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#m-arr)" />

        <rect x="349" y="8" width="134" height="96" fill="rgba(69,137,255,0.14)" stroke="#4589ff" />
        <text x="364" y="34" fill="#8ec0ff" fontSize="11" fontFamily="monospace">02 存源文件</text>
        <text x="364" y="60" fill="#ffffff" fontSize="14.5" fontWeight="700">GitHub 代码库</text>
        <text x="364" y="84" fill="#bcc4d0" fontSize="12">免费 · 跨设备编辑</text>

        <line x1="483" y1="56" x2="509" y2="56" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#m-arr)" />

        <rect x="513" y="8" width="134" height="96" fill="rgba(69,137,255,0.14)" stroke="#4589ff" />
        <text x="528" y="34" fill="#8ec0ff" fontSize="11" fontFamily="monospace">03 24h 在线主机</text>
        <text x="528" y="60" fill="#ffffff" fontSize="14.5" fontWeight="700">云服务器</text>
        <text x="528" y="84" fill="#8ec0ff" fontSize="12">约 99 元/年</text>

        <line x1="675" y1="56" x2="651" y2="56" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#m-arr)" />

        <rect x="679" y="8" width="100" height="96" fill="rgba(15,17,23,0.5)" stroke="rgba(255,255,255,0.28)" />
        <text x="694" y="34" fill="#8ec0ff" fontSize="11" fontFamily="monospace">04 入口</text>
        <text x="694" y="60" fill="#ffffff" fontSize="14.5" fontWeight="700">域名</text>
        <text x="694" y="84" fill="#7e8796" fontSize="12">下期展开</text>
      </svg>
    </figure>
  )
}

function FigThreePartLinkage() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 02 — 多 AI 工具共用本地目录，并通过两段自动联动直达云服务器</figcaption>
      <svg className="mag-svg" viewBox="0 0 780 156" role="img" aria-label="多 AI 工具读写本地目录并自动联动 GitHub 与云服务器">
        <defs>
          <marker id="m-arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <rect x="1" y="10" width="146" height="40" fill="rgba(15,17,23,0.5)" stroke="rgba(255,255,255,0.24)" />
        <text x="16" y="35" fill="#bcc4d0" fontSize="13.5">之前多用：Codex</text>

        <rect x="1" y="58" width="146" height="40" fill="rgba(69,137,255,0.18)" stroke="#4589ff" />
        <text x="16" y="83" fill="#ffffff" fontSize="13.5" fontWeight="700">现在多用：Antigravity</text>

        <rect x="1" y="106" width="146" height="40" fill="rgba(15,17,23,0.5)" stroke="rgba(255,255,255,0.18)" strokeDasharray="4 3" />
        <text x="16" y="131" fill="#7e8796" fontSize="13">未来新 AI 工具…</text>

        <line x1="147" y1="30" x2="188" y2="66" stroke="#4589ff" strokeWidth="1.3" markerEnd="url(#m-arr2)" />
        <line x1="147" y1="78" x2="188" y2="78" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#m-arr2)" />
        <line x1="147" y1="126" x2="188" y2="90" stroke="#4589ff" strokeWidth="1.3" markerEnd="url(#m-arr2)" />

        <rect x="192" y="28" width="150" height="100" fill="rgba(15,17,23,0.55)" stroke="rgba(255,255,255,0.34)" />
        <text x="206" y="55" fill="#8ec0ff" fontSize="11" fontFamily="monospace">本地电脑</text>
        <text x="206" y="81" fill="#ffffff" fontSize="15" fontWeight="700">同一项目文件夹</text>
        <text x="206" y="106" fill="#bcc4d0" fontSize="12">+ 仓库内规则说明文件</text>

        <line x1="342" y1="78" x2="432" y2="78" stroke="#4589ff" strokeWidth="2" markerEnd="url(#m-arr2)" />
        <text x="387" y="66" textAnchor="middle" fill="#8ec0ff" fontSize="11.5" fontWeight="600">联动 ① 自动推送</text>
        <text x="387" y="97" textAnchor="middle" fill="#7e8796" fontSize="11">pull / push 同步</text>

        <rect x="436" y="28" width="134" height="100" fill="rgba(69,137,255,0.14)" stroke="#4589ff" />
        <text x="450" y="55" fill="#8ec0ff" fontSize="11" fontFamily="monospace">唯一源文件资产</text>
        <text x="450" y="81" fill="#ffffff" fontSize="15" fontWeight="700">GitHub 代码库</text>
        <text x="450" y="106" fill="#bcc4d0" fontSize="12">跨工具版本永远对齐</text>

        <line x1="570" y1="78" x2="649" y2="78" stroke="#4589ff" strokeWidth="2" markerEnd="url(#m-arr2)" />
        <text x="609" y="66" textAnchor="middle" fill="#8ec0ff" fontSize="11.5" fontWeight="600">联动 ② 自动部署</text>

        <rect x="653" y="28" width="126" height="100" fill="rgba(69,137,255,0.14)" stroke="#4589ff" />
        <text x="667" y="55" fill="#8ec0ff" fontSize="11" fontFamily="monospace">线上运行环境</text>
        <text x="667" y="81" fill="#ffffff" fontSize="15" fontWeight="700">云服务器</text>
        <text x="667" y="106" fill="#bcc4d0" fontSize="12">正式网页自动更新</text>
      </svg>
    </figure>
  )
}

function FigLocalToGithub() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 03 — 第一段联动原理：本机一次授权通行证 + main 正式版发令枪</figcaption>
      <svg className="mag-svg" viewBox="0 0 780 128" role="img" aria-label="本地免密凭证推送到 GitHub main 分支流向图">
        <defs>
          <marker id="m-arr3" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <rect x="1" y="8" width="250" height="112" fill="rgba(15,17,23,0.55)" stroke="rgba(255,255,255,0.3)" />
        <text x="18" y="36" fill="#8ec0ff" fontSize="11" fontFamily="monospace">本地电脑（已办好一次登录授权）</text>
        <text x="18" y="64" fill="#ffffff" fontSize="15" fontWeight="700">本机免密通行证（Token）</text>
        <text x="18" y="92" fill="#bcc4d0" fontSize="12.5">AI 替你敲 commit 与 push，免每次输密码</text>

        <line x1="251" y1="64" x2="335" y2="64" stroke="#4589ff" strokeWidth="2" markerEnd="url(#m-arr3)" />
        <text x="293" y="53" textAnchor="middle" fill="#8ec0ff" fontSize="11.5" fontFamily="monospace">git push</text>

        <rect x="339" y="8" width="440" height="112" fill="rgba(69,137,255,0.08)" stroke="#4589ff" />
        <line x1="362" y1="42" x2="570" y2="42" stroke="rgba(255,255,255,0.24)" strokeWidth="2" strokeDasharray="4 4" />
        <circle cx="400" cy="42" r="4" fill="#7e8796" />
        <circle cx="480" cy="42" r="4" fill="#7e8796" />
        <text x="584" y="46" fill="#7e8796" fontSize="12">其他分支：草稿实验，不触发上线</text>

        <line x1="362" y1="86" x2="570" y2="86" stroke="#4589ff" strokeWidth="3" />
        <circle cx="400" cy="86" r="5" fill="#4589ff" />
        <circle cx="480" cy="86" r="5" fill="#4589ff" />
        <circle cx="556" cy="86" r="6" fill="#ffffff" stroke="#4589ff" strokeWidth="2.5" />
        <text x="584" y="82" fill="#ffffff" fontSize="13.5" fontWeight="700">main 主分支：正式上线版</text>
        <text x="584" y="102" fill="#8ec0ff" fontSize="12">推进 main = 拍板定稿，触发部署</text>
      </svg>
    </figure>
  )
}

function FigGithubToServer() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 04 — 第二段联动原理：Actions 云端打包 → Secrets 取私钥 → SSH 连上云服务器</figcaption>
      <svg className="mag-svg" viewBox="0 0 780 136" role="img" aria-label="GitHub Actions 云端打包并通过 SSH 私钥同步到云服务器">
        <defs>
          <marker id="m-arr4" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <rect x="1" y="8" width="214" height="120" fill="rgba(69,137,255,0.10)" stroke="#4589ff" />
        <text x="16" y="35" fill="#8ec0ff" fontSize="11" fontFamily="monospace">01 GITHUB ACTIONS</text>
        <text x="16" y="63" fill="#ffffff" fontSize="15" fontWeight="700">免费云端临时电脑打包</text>
        <text x="16" y="89" fill="#bcc4d0" fontSize="12">盯住 main 更新，自动编译网页</text>
        <text x="16" y="110" fill="#8ec0ff" fontSize="12">不消耗 99 元小服务器内存</text>

        <line x1="215" y1="68" x2="261" y2="68" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#m-arr4)" />

        <rect x="265" y="8" width="216" height="120" fill="rgba(15,17,23,0.55)" stroke="rgba(255,255,255,0.34)" />
        <text x="280" y="35" fill="#8ec0ff" fontSize="11" fontFamily="monospace">02 GITHUB SECRETS 保险箱</text>
        <text x="280" y="63" fill="#ffffff" fontSize="15" fontWeight="700">取出 SSH 私钥（钥匙）</text>
        <text x="280" y="89" fill="#bcc4d0" fontSize="12">所有私钥与 API 密码锁在后台</text>
        <text x="280" y="110" fill="#8ec0ff" fontSize="12">代码文件里零密码，公开也安全</text>

        <line x1="481" y1="68" x2="561" y2="68" stroke="#4589ff" strokeWidth="2" markerEnd="url(#m-arr4)" />
        <text x="521" y="56" textAnchor="middle" fill="#8ec0ff" fontSize="11.5" fontWeight="600">SSH 通道</text>
        <text x="521" y="87" textAnchor="middle" fill="#7e8796" fontSize="11">加密传输</text>

        <rect x="565" y="8" width="214" height="120" fill="rgba(69,137,255,0.16)" stroke="#4589ff" />
        <text x="580" y="35" fill="#8ec0ff" fontSize="11" fontFamily="monospace">03 腾讯云服务器</text>
        <text x="580" y="63" fill="#ffffff" fontSize="15" fontWeight="700">核对 SSH 公钥（门锁）</text>
        <text x="580" y="89" fill="#bcc4d0" fontSize="12">门锁对上钥匙，自动放行新文件</text>
        <text x="580" y="110" fill="#ffffff" fontSize="12" fontWeight="600">→ 刷新服务，网页立即更新</text>
      </svg>
    </figure>
  )
}

function FigFiveStepTimeline() {
  return (
    <figure className="mag-figure">
      <figcaption className="mag-figcaption">FIG. 05 — 日常改一句话需求的 5 步全自动闭环（全程约 1–2 分钟）</figcaption>
      <svg className="mag-svg" viewBox="0 0 780 84" role="img" aria-label="从本地提需求到线上生效五步时间轴">
        <defs>
          <marker id="m-arr5" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <rect x="1" y="8" width="138" height="68" fill="rgba(255,255,255,0.06)" stroke="#ffffff" strokeWidth="1.2" />
        <text x="14" y="32" fill="#8ec0ff" fontSize="10.5" fontFamily="monospace">STEP 1 · 人指挥</text>
        <text x="14" y="57" fill="#ffffff" fontSize="13.5" fontWeight="700">本地 Vibe Coding</text>

        <line x1="139" y1="42" x2="158" y2="42" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#m-arr5)" />

        <rect x="162" y="8" width="138" height="68" fill="rgba(69,137,255,0.12)" stroke="#4589ff" />
        <text x="175" y="32" fill="#8ec0ff" fontSize="10.5" fontFamily="monospace">STEP 2 · 自动</text>
        <text x="175" y="57" fill="#ffffff" fontSize="13.5" fontWeight="700">push 到 main</text>

        <line x1="300" y1="42" x2="319" y2="42" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#m-arr5)" />

        <rect x="323" y="8" width="138" height="68" fill="rgba(69,137,255,0.12)" stroke="#4589ff" />
        <text x="336" y="32" fill="#8ec0ff" fontSize="10.5" fontFamily="monospace">STEP 3 · 自动</text>
        <text x="336" y="57" fill="#ffffff" fontSize="13.5" fontWeight="700">Actions 云端打包</text>

        <line x1="461" y1="42" x2="480" y2="42" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#m-arr5)" />

        <rect x="484" y="8" width="138" height="68" fill="rgba(69,137,255,0.12)" stroke="#4589ff" />
        <text x="497" y="32" fill="#8ec0ff" fontSize="10.5" fontFamily="monospace">STEP 4 · 自动</text>
        <text x="497" y="57" fill="#ffffff" fontSize="13.5" fontWeight="700">SSH 增量传服务器</text>

        <line x1="622" y1="42" x2="641" y2="42" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#m-arr5)" />

        <rect x="645" y="8" width="134" height="68" fill="rgba(69,137,255,0.22)" stroke="#8ec0ff" />
        <text x="658" y="32" fill="#8ec0ff" fontSize="10.5" fontFamily="monospace">STEP 5 · 自动</text>
        <text x="658" y="57" fill="#ffffff" fontSize="13.5" fontWeight="700">刷新上线生效</text>
      </svg>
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
        {/* ==================== 封面（共享同一左右网格线，顶部粗蓝线 + 底部双线与正文明确区分） ==================== */}
        <header className="mag-cover" id="cover">
          <div className="mag-cover-rail">
            <span className="mag-cover-badge">COVER · 封面</span>
            <p>
              近期开发实战经验分享
              <br />
              共 6 章 · 纵向长卷
            </p>
          </div>

          <div className="mag-body">
            <h1 className="mag-h1">
              AI 时代的独立开发闭环
              <span>
                从本地 Vibe Coding 到<em className="mag-nowrap" style={{ fontStyle: 'normal' }}>自动部署上线</em>
              </span>
            </h1>
            <p className="mag-cover-lead">
              大家现在都在用 AI 工具写代码，随着 AI 发展越来越快，写代码本身只会越来越容易。但{' '}
              <strong>AI 再好用也只是工具，真正把东西跑通依然离不开人的指挥</strong>——你可以不懂怎么手敲代码，但一定要懂「本地写代码 → 代码库 → 云服务器」是怎么自动联动运转的。
            </p>

            <div className="mag-cover-toc">
              <div>
                <small>01 — 02 · 全局认知</small>
                <p>跑通一个网站的四个必备部分，以及为什么要用自己的 GitHub 与云服务器</p>
              </div>
              <div>
                <small>03 — 04 · 核心专业知识</small>
                <p>本机免密自动推送、main 主分支、GitHub Actions 云端打包与 SSH 密钥安全</p>
              </div>
              <div>
                <small>05 — 06 · 闭环串讲</small>
                <p>本地改完一句话后台 2 分钟的完整接力过程，以及跨 AI 工具即拿即用总结</p>
              </div>
            </div>
          </div>
        </header>

        {/* ==================== 01 四个必备部分 ==================== */}
        <section className="mag-chapter" id="sec-01">
          <aside className="mag-rail">
            <div className="mag-rail-inner">
              <span className="mag-num">01</span>
              <span className="mag-topic">四个必备部分</span>
              <span className="mag-subtopic">从本地单机 HTML 走向随时可访问的网站</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">跑通一个真正能给别人用的网页，需要哪四块拼图？</h2>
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
                  <small>GitHub · 云端源文件</small>
                </div>
                <p className="mag-item-desc">
                  用 WorkBuddy 时源文件放在平台自己的云上；如果将来要自己做项目，一定要用 <span className="mag-hl">GitHub</span>：第一不占本地电脑空间，第二免费云存储，第三 <span className="mag-hl">跨设备、跨 AI 工具编辑非常方便</span>。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">
                  3. 云服务器
                  <small>24 小时开机的电脑</small>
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
              <span className="mag-subtopic">脱离平台云限制，AI 工具随时切换</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">自己有代码库和服务器后：怎么自动联动？为什么 AI 工具能随便换？</h2>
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
                  <small>pull &amp; push</small>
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
              <span className="mag-topic">第一段联动</span>
              <span className="mag-subtopic">本地电脑 → GitHub 代码库</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">本地改完的代码，怎么能“自动推送”？main 又是什么？</h2>
            <p className="mag-intro">
              平时登录网站都要输密码，为什么我在本地跟 AI 说完修改需求，代码自己就传进我的 GitHub 并触发上线了？核心就靠下面两个机制：
            </p>

            <FigLocalToGithub />

            <div className="mag-list">
              <div className="mag-item">
                <div className="mag-item-term">
                  本机免密通行证
                  <small>本地授权凭证 / Token</small>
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
              <span className="mag-topic">第二段联动</span>
              <span className="mag-subtopic">GitHub 代码库 → 云服务器</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">代码进了 GitHub 之后，怎么自动打包并安全发到腾讯云？</h2>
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
              <span className="mag-subtopic">日常改一个功能的后台全过程</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">把前面所有概念串成一条线：本地改一句话，后台发生了什么？</h2>
            <p className="mag-intro">
              当上面这套配置搭通一次之后，平时每一次修改功能，都会按下面这 5 步自动跑完：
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
              <span className="mag-subtopic">工具一直变，底层逻辑一劳永逸</span>
            </div>
          </aside>

          <div className="mag-body">
            <h2 className="mag-h2">AI 负责把代码写好，你负责把这套运转逻辑搭好</h2>

            <div className="mag-list">
              <div className="mag-item">
                <div className="mag-item-term">自己的独立阵地很轻</div>
                <p className="mag-item-desc">
                  本地 AI 工具 + 免费的 <span className="mag-hl">GitHub 代码库</span> + <span className="mag-hl">99 元/年云服务器</span> + 主域名，就能脱离平台云限制，跑起完全属于自己的 24 小时在线项目。
                </p>
              </div>

              <div className="mag-item">
                <div className="mag-item-term">工具可换，资产永留</div>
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

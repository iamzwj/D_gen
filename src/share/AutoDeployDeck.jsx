import { useCallback, useEffect, useState } from 'react'
import GlobalBackground from '../GlobalBackground.jsx'
import './autoDeployDeck.css'

function CoverDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 01 · SYSTEM TOPOLOGY</span>
        <span>人定逻辑 · AI 跑闭环</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 460 350" role="img" aria-label="本地 Vibe Coding 到 GitHub 再到云服务器的三段自动闭环">
        <defs>
          <marker id="arr-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
          <marker id="arr-gold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#f5b963" />
          </marker>
        </defs>

        {/* Top Human Commander Bar */}
        <rect x="24" y="18" width="412" height="52" fill="rgba(245,185,99,0.10)" stroke="#f5b963" strokeWidth="1.2" />
        <text x="42" y="40" fill="#ffd99e" fontSize="11" fontFamily="monospace" letterSpacing="1.5">HUMAN COMMANDER · 人的指挥层</text>
        <text x="42" y="58" fill="#f5f6f8" fontSize="13.5" fontWeight="600">提业务需求  ·  搭联动架构  ·  验收线上结果</text>

        <line x1="230" y1="70" x2="230" y2="104" stroke="#f5b963" strokeWidth="1.3" strokeDasharray="3 3" markerEnd="url(#arr-gold)" />

        {/* Node 1: Local Vibe Coding */}
        <rect x="24" y="110" width="412" height="58" fill="rgba(0,127,255,0.10)" stroke="rgba(140,192,255,0.45)" />
        <text x="42" y="133" fill="#8cc0ff" fontSize="11" fontFamily="monospace">01 / LOCAL VIBE CODING</text>
        <text x="42" y="154" fill="#f5f6f8" fontSize="14.5" fontWeight="600">本地 AI 写代码（Codex / Antigravity 随时切换）</text>

        {/* Relay 1 */}
        <line x1="230" y1="168" x2="230" y2="202" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#arr-blue)" />
        <rect x="138" y="175" width="184" height="20" fill="#0d1320" stroke="rgba(69,137,255,0.5)" />
        <text x="230" y="189" textAnchor="middle" fill="#b7d8ff" fontSize="11" fontWeight="600">第一段联动：自动推送 (git push)</text>

        {/* Node 2: GitHub Repo */}
        <rect x="24" y="206" width="412" height="58" fill="rgba(0,127,255,0.15)" stroke="#4589ff" strokeWidth="1.4" />
        <text x="42" y="229" fill="#8cc0ff" fontSize="11" fontFamily="monospace">02 / GITHUB REPOSITORY (main)</text>
        <text x="42" y="250" fill="#f5f6f8" fontSize="14.5" fontWeight="600">云端源文件库  ·  main 主分支定稿即触发流水线</text>

        {/* Relay 2 */}
        <line x1="230" y1="264" x2="230" y2="298" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#arr-blue)" />
        <rect x="126" y="271" width="208" height="20" fill="#0d1320" stroke="rgba(69,137,255,0.5)" />
        <text x="230" y="285" textAnchor="middle" fill="#b7d8ff" fontSize="11" fontWeight="600">第二段联动：Actions + SSH 自动部署</text>

        {/* Node 3: Cloud Server */}
        <rect x="24" y="302" width="412" height="36" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.28)" />
        <text x="42" y="325" fill="#f5f6f8" fontSize="13.5" fontWeight="600">03 / 云服务器（24 小时在线 · 域名随时公开访问）</text>
      </svg>
    </div>
  )
}

function FourPiecesDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 02 · WEB PRODUCT ANATOMY</span>
        <span>从本地单机文件 → 24 小时公开可访问网站</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 880 185" role="img" aria-label="跑通一个网页的四个必备部分关系图">
        <defs>
          <marker id="arr-p2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
          <marker id="arr-p2-gold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#f5b963" />
          </marker>
        </defs>

        {/* Left contrast: isolated local HTML */}
        <rect x="16" y="22" width="176" height="140" fill="rgba(255,255,255,0.025)" stroke="rgba(255,255,255,0.16)" strokeDasharray="4 4" />
        <text x="30" y="46" fill="#8f95a3" fontSize="10.5" fontFamily="monospace">LOCAL FILE ONLY</text>
        <text x="30" y="70" fill="#cfd3dc" fontSize="14" fontWeight="600">只做第 1 步（本地 HTML）</text>
        <text x="30" y="96" fill="#8f95a3" fontSize="12">· 存在自己电脑硬盘里</text>
        <text x="30" y="116" fill="#8f95a3" fontSize="12">· 只能自己用浏览器打开</text>
        <text x="30" y="138" fill="#ffd99e" fontSize="12" fontWeight="600">× 别人无法通过链接访问</text>

        {/* Piece 1 */}
        <rect x="222" y="34" width="142" height="116" fill="rgba(0,127,255,0.09)" stroke="rgba(140,192,255,0.42)" />
        <text x="236" y="57" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">PART 01</text>
        <text x="236" y="80" fill="#f5f6f8" fontSize="14.5" fontWeight="600">Vibe Coding</text>
        <text x="236" y="103" fill="#cfd3dc" fontSize="12">AI 写代码</text>
        <text x="236" y="123" fill="#8f95a3" fontSize="11.5">最简单的一步</text>

        <line x1="364" y1="92" x2="394" y2="92" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#arr-p2)" />

        {/* Piece 2 */}
        <rect x="398" y="34" width="148" height="116" fill="rgba(0,127,255,0.16)" stroke="#4589ff" strokeWidth="1.4" />
        <text x="412" y="57" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">PART 02</text>
        <text x="412" y="80" fill="#f5f6f8" fontSize="14.5" fontWeight="600">GitHub 代码库</text>
        <text x="412" y="103" fill="#b7d8ff" fontSize="12">云端存“源文件”</text>
        <text x="412" y="123" fill="#8f95a3" fontSize="11.5">免费 · 跨设备跨工具</text>

        <line x1="546" y1="92" x2="576" y2="92" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#arr-p2)" />

        {/* Piece 3 */}
        <rect x="580" y="34" width="146" height="116" fill="rgba(0,127,255,0.16)" stroke="#4589ff" strokeWidth="1.4" />
        <text x="594" y="57" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">PART 03</text>
        <text x="594" y="80" fill="#f5f6f8" fontSize="14.5" fontWeight="600">云服务器</text>
        <text x="594" y="103" fill="#b7d8ff" fontSize="12">24h 开机的电脑</text>
        <text x="594" y="123" fill="#ffd99e" fontSize="11.5">约 99 元/年 一劳永逸</text>

        <line x1="756" y1="92" x2="728" y2="92" stroke="#f5b963" strokeWidth="1.5" markerEnd="url(#arr-p2-gold)" />

        {/* Piece 4 */}
        <rect x="758" y="34" width="106" height="116" fill="rgba(245,185,99,0.09)" stroke="rgba(245,185,99,0.5)" />
        <text x="770" y="57" fill="#ffd99e" fontSize="10.5" fontFamily="monospace">PART 04</text>
        <text x="770" y="80" fill="#f5f6f8" fontSize="14.5" fontWeight="600">域名入口</text>
        <text x="770" y="103" fill="#cfd3dc" fontSize="11.5">主域名可拆</text>
        <text x="770" y="123" fill="#8f95a3" fontSize="11.5">多个子域名</text>
      </svg>
    </div>
  )
}

function RelayComparisonDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 03 · PLATFORM HOSTED VS. INDEPENDENT AUTO-LINK</span>
        <span>今天重点拆解下方的“两段自动联动”</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 640 280" role="img" aria-label="平台云托管与独立三端自动联动对比图">
        <defs>
          <marker id="arr-p3" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        {/* Track A: WorkBuddy platform cloud */}
        <text x="20" y="28" fill="#8f95a3" fontSize="11" fontFamily="monospace">MODE A · 集成平台托管（如平时常用的 WorkBuddy）</text>
        <rect x="20" y="40" width="600" height="64" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.16)" />
        <text x="38" y="67" fill="#cfd3dc" fontSize="14" fontWeight="600">写代码 + 源文件 + 运行环境 全部绑在对应平台的云上</text>
        <text x="38" y="89" fill="#8f95a3" fontSize="12.5">优点：上手省心，适合试手做小工具  ｜  局限：资产不独立，将来做自己的正式项目受平台限制</text>

        {/* Track B: Independent 3-part linkage */}
        <text x="20" y="142" fill="#ffd99e" fontSize="11" fontFamily="monospace">MODE B · 自己的独立项目闭环（三者自动联动）</text>

        <rect x="20" y="158" width="152" height="96" fill="rgba(0,127,255,0.10)" stroke="rgba(140,192,255,0.45)" />
        <text x="34" y="182" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">LOCAL</text>
        <text x="34" y="205" fill="#f5f6f8" fontSize="14.5" fontWeight="600">本地 Vibe Coding</text>
        <text x="34" y="229" fill="#cfd3dc" fontSize="12">在电脑上用 AI 改功能</text>

        {/* Link 1 */}
        <line x1="172" y1="206" x2="242" y2="206" stroke="#4589ff" strokeWidth="2" markerEnd="url(#arr-p3)" />
        <rect x="177" y="172" width="62" height="24" fill="rgba(245,185,99,0.18)" stroke="#f5b963" />
        <text x="208" y="188" textAnchor="middle" fill="#ffd99e" fontSize="11" fontWeight="700">联动 ①</text>
        <text x="208" y="226" textAnchor="middle" fill="#b7d8ff" fontSize="11">自动推送</text>

        <rect x="246" y="158" width="152" height="96" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="260" y="182" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">REPOSITORY</text>
        <text x="260" y="205" fill="#f5f6f8" fontSize="14.5" fontWeight="600">自己的 GitHub 库</text>
        <text x="260" y="229" fill="#cfd3dc" fontSize="12">存源文件 · 触发流水线</text>

        {/* Link 2 */}
        <line x1="398" y1="206" x2="468" y2="206" stroke="#4589ff" strokeWidth="2" markerEnd="url(#arr-p3)" />
        <rect x="403" y="172" width="62" height="24" fill="rgba(245,185,99,0.18)" stroke="#f5b963" />
        <text x="434" y="188" textAnchor="middle" fill="#ffd99e" fontSize="11" fontWeight="700">联动 ②</text>
        <text x="434" y="226" textAnchor="middle" fill="#b7d8ff" fontSize="11">自动部署</text>

        <rect x="472" y="158" width="148" height="96" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="486" y="182" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">CLOUD VM</text>
        <text x="486" y="205" fill="#f5f6f8" fontSize="14.5" fontWeight="600">自己的云服务器</text>
        <text x="486" y="229" fill="#cfd3dc" fontSize="12">自动发布 · 随时可访问</text>
      </svg>
    </div>
  )
}

function MultiToolSyncDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 04 · MULTI-AGENT PLUG &amp; PLAY</span>
        <span>工具随时换 · 源文件与规则始终唯一</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 600 285" role="img" aria-label="Codex 与 Antigravity 共享同一本地目录与 GitHub 代码库逻辑图">
        <defs>
          <marker id="arr-p4" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        {/* Left column: swappable AI tools */}
        <rect x="20" y="24" width="168" height="62" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" />
        <text x="34" y="47" fill="#8f95a3" fontSize="10.5" fontFamily="monospace">EARLIER MAIN TOOL</text>
        <text x="34" y="69" fill="#cfd3dc" fontSize="15" fontWeight="600">之前多用：Codex</text>

        <rect x="20" y="108" width="168" height="66" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="34" y="131" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">CURRENT MAIN TOOL</text>
        <text x="34" y="155" fill="#f5f6f8" fontSize="15" fontWeight="700">现在多用：Antigravity</text>

        <rect x="20" y="196" width="168" height="62" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.18)" strokeDasharray="4 3" />
        <text x="34" y="219" fill="#8f95a3" fontSize="10.5" fontFamily="monospace">FUTURE AI TOOLS</text>
        <text x="34" y="241" fill="#cfd3dc" fontSize="14.5" fontWeight="600">未来更强的新工具…</text>

        {/* Arrows into shared workspace */}
        <line x1="188" y1="55" x2="236" y2="115" stroke="#4589ff" strokeWidth="1.4" markerEnd="url(#arr-p4)" />
        <line x1="188" y1="141" x2="236" y2="141" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#arr-p4)" />
        <line x1="188" y1="227" x2="236" y2="167" stroke="#4589ff" strokeWidth="1.4" markerEnd="url(#arr-p4)" />

        {/* Center shared workspace */}
        <rect x="240" y="68" width="164" height="146" fill="rgba(245,185,99,0.09)" stroke="#f5b963" strokeWidth="1.3" />
        <text x="254" y="93" fill="#ffd99e" fontSize="10.5" fontFamily="monospace">SHARED WORKSPACE</text>
        <text x="254" y="118" fill="#f5f6f8" fontSize="14.5" fontWeight="600">同一个本地项目目录</text>
        <line x1="254" y1="132" x2="390" y2="132" stroke="rgba(255,255,255,0.14)" />
        <text x="254" y="154" fill="#ffd99e" fontSize="12.5" fontWeight="600">+ 仓库内项目规则文件</text>
        <text x="254" y="175" fill="#cfd3dc" fontSize="11.5">写明规范与自动上线要求</text>
        <text x="254" y="195" fill="#8cc0ff" fontSize="11.5">→ 新 AI 打开即拿即用</text>

        {/* Bidirectional sync with GitHub */}
        <line x1="408" y1="128" x2="446" y2="128" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#arr-p4)" />
        <line x1="446" y1="156" x2="408" y2="156" stroke="#4589ff" strokeWidth="1.6" markerEnd="url(#arr-p4)" />
        <text x="427" y="119" textAnchor="middle" fill="#b7d8ff" fontSize="10" fontFamily="monospace">push</text>
        <text x="427" y="173" textAnchor="middle" fill="#b7d8ff" fontSize="10" fontFamily="monospace">pull</text>

        {/* Right: GitHub single source of truth */}
        <rect x="450" y="68" width="132" height="146" fill="rgba(0,127,255,0.16)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="464" y="93" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">CLOUD TRUTH</text>
        <text x="464" y="118" fill="#f5f6f8" fontSize="14.5" fontWeight="700">GitHub 仓库</text>
        <text x="464" y="144" fill="#cfd3dc" fontSize="12">唯一云端源文件</text>
        <text x="464" y="166" fill="#cfd3dc" fontSize="12">跨电脑 / 跨工具</text>
        <text x="464" y="188" fill="#ffd99e" fontSize="12" fontWeight="600">版本永远同步</text>
      </svg>
    </div>
  )
}

function LocalToGithubDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 05 · LINK 01: LOCAL TO GITHUB</span>
        <span>本机一次授权通行证 + main 正式版发令枪</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 620 275" role="img" aria-label="本地免密自动推送到 GitHub main 主分支示意图">
        <defs>
          <marker id="arr-p5" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
          <marker id="arr-p5-gold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#f5b963" />
          </marker>
        </defs>

        {/* Left: Local Computer */}
        <rect x="18" y="24" width="234" height="226" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.2)" />
        <text x="34" y="48" fill="#8cc0ff" fontSize="11" fontFamily="monospace">MY COMPUTER · 本地电脑</text>

        <rect x="34" y="64" width="202" height="72" fill="rgba(245,185,99,0.11)" stroke="#f5b963" />
        <text x="48" y="87" fill="#ffd99e" fontSize="13" fontWeight="700">本机免密通行证（Token）</text>
        <text x="48" y="108" fill="#cfd3dc" fontSize="11.5">提前做过一次 GitHub 登录授权</text>
        <text x="48" y="125" fill="#8f95a3" fontSize="11">后续推送无需每次弹窗输密码</text>

        <rect x="34" y="152" width="202" height="80" fill="rgba(0,127,255,0.11)" stroke="rgba(140,192,255,0.45)" />
        <text x="48" y="175" fill="#f5f6f8" fontSize="13" fontWeight="600">AI 替你执行终端命令：</text>
        <text x="48" y="198" fill="#b7d8ff" fontSize="12" fontFamily="monospace">git commit (保存版本)</text>
        <text x="48" y="218" fill="#b7d8ff" fontSize="12" fontFamily="monospace">git push origin main</text>

        {/* Push arrow */}
        <line x1="252" y1="168" x2="322" y2="168" stroke="#4589ff" strokeWidth="2" markerEnd="url(#arr-p5)" />
        <text x="287" y="156" textAnchor="middle" fill="#b7d8ff" fontSize="11" fontWeight="600">携带凭证</text>
        <text x="287" y="186" textAnchor="middle" fill="#8f95a3" fontSize="10.5">自动推送</text>

        {/* Right: GitHub Branches */}
        <rect x="326" y="24" width="276" height="226" fill="rgba(0,127,255,0.08)" stroke="#4589ff" strokeWidth="1.3" />
        <text x="344" y="48" fill="#8cc0ff" fontSize="11" fontFamily="monospace">GITHUB REPO · 分支结构</text>

        {/* Draft branch */}
        <line x1="352" y1="92" x2="574" y2="92" stroke="rgba(255,255,255,0.25)" strokeWidth="2" strokeDasharray="5 4" />
        <circle cx="384" cy="92" r="5" fill="#8f95a3" />
        <circle cx="456" cy="92" r="5" fill="#8f95a3" />
        <text x="352" y="76" fill="#8f95a3" fontSize="12">其他测试分支（草稿实验，不触发上线）</text>

        {/* Main branch */}
        <rect x="342" y="130" width="244" height="102" fill="rgba(0,127,255,0.16)" stroke="#4589ff" />
        <text x="356" y="153" fill="#ffd99e" fontSize="13.5" fontWeight="700">main 主分支 = 正式上线版</text>
        <line x1="358" y1="178" x2="520" y2="178" stroke="#4589ff" strokeWidth="3" />
        <circle cx="384" cy="178" r="6" fill="#4589ff" />
        <circle cx="446" cy="178" r="6" fill="#4589ff" />
        <circle cx="508" cy="178" r="7" fill="#f5b963" stroke="#fff" strokeWidth="1.5" />
        <line x1="518" y1="178" x2="572" y2="178" stroke="#f5b963" strokeWidth="2" markerEnd="url(#arr-p5-gold)" />
        <text x="356" y="214" fill="#f5f6f8" fontSize="12">新代码推进 main → 立刻打响部署发令枪</text>
      </svg>
    </div>
  )
}

function ActionsPipelineDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 06 · GITHUB ACTIONS CLOUD RUNNER</span>
        <span>24 小时紧盯 main 分支的云端自动打包机器人</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 620 250" role="img" aria-label="GitHub Actions 自动监测 main 并云端打包流程图">
        <defs>
          <marker id="arr-p6" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        {/* Step 1: main updated */}
        <rect x="18" y="46" width="156" height="154" fill="rgba(0,127,255,0.12)" stroke="#4589ff" />
        <text x="32" y="72" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">TRIGGER</text>
        <text x="32" y="98" fill="#f5f6f8" fontSize="15" fontWeight="700">main 收到新提交</text>
        <text x="32" y="126" fill="#cfd3dc" fontSize="12">仓库内的部署剧本</text>
        <text x="32" y="146" fill="#ffd99e" fontSize="11.5" fontFamily="monospace">workflow.yml</text>
        <text x="32" y="170" fill="#8f95a3" fontSize="11.5">监测到变更自动唤醒</text>

        <line x1="174" y1="123" x2="214" y2="123" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#arr-p6)" />

        {/* Step 2: GitHub Cloud Runner builds */}
        <rect x="218" y="30" width="214" height="186" fill="rgba(245,185,99,0.09)" stroke="#f5b963" strokeWidth="1.4" />
        <text x="234" y="56" fill="#ffd99e" fontSize="10.5" fontFamily="monospace">GITHUB ACTIONS RUNNER</text>
        <text x="234" y="82" fill="#f5f6f8" fontSize="15.5" fontWeight="700">免费借一台云端临时电脑</text>
        <line x1="234" y1="96" x2="416" y2="96" stroke="rgba(255,255,255,0.14)" />
        <text x="234" y="120" fill="#cfd3dc" fontSize="12.5">1. 自动安装项目依赖环境</text>
        <text x="234" y="144" fill="#cfd3dc" fontSize="12.5">2. 云端编译打包出静态网页</text>
        <text x="234" y="168" fill="#cfd3dc" fontSize="12.5">3. 校验产物完整无误</text>
        <text x="234" y="196" fill="#ffd99e" fontSize="12" fontWeight="600">★ 完全不占 99 元小服务器内存</text>

        <line x1="432" y1="123" x2="472" y2="123" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#arr-p6)" />

        {/* Step 3: Ready for delivery */}
        <rect x="476" y="46" width="126" height="154" fill="rgba(0,127,255,0.16)" stroke="#4589ff" />
        <text x="490" y="72" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">READY</text>
        <text x="490" y="98" fill="#f5f6f8" fontSize="14.5" fontWeight="700">成品网页就绪</text>
        <text x="490" y="126" fill="#cfd3dc" fontSize="12">等待通过</text>
        <text x="490" y="148" fill="#b7d8ff" fontSize="12.5" fontWeight="600">SSH 通道</text>
        <text x="490" y="170" fill="#cfd3dc" fontSize="12">投递到云服务器</text>
      </svg>
    </div>
  )
}

function SshSecurityDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 07 · SSH LOCK &amp; KEY ARCHITECTURE</span>
        <span>服务器装“门锁” · GitHub 保险箱锁“钥匙” · 代码文件零密码</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 640 275" role="img" aria-label="SSH 公钥门锁与 GitHub Secrets 私钥保险箱加密连接图">
        <defs>
          <marker id="arr-p7" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#f5b963" />
          </marker>
        </defs>

        {/* Top-left: Public / Shared Repo Code (Clean, no keys) */}
        <rect x="18" y="20" width="236" height="84" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.2)" />
        <text x="34" y="43" fill="#8f95a3" fontSize="10.5" fontFamily="monospace">CODE FILES · 代码库普通文件</text>
        <text x="34" y="66" fill="#f5f6f8" fontSize="13.5" fontWeight="600">只放网页代码与部署流程脚本</text>
        <text x="34" y="88" fill="#8cc0ff" fontSize="12">✓ 不含任何密码，公开分享也安全</text>

        {/* Security boundary line */}
        <line x1="18" y1="118" x2="254" y2="118" stroke="rgba(245,185,99,0.5)" strokeDasharray="4 4" />
        <text x="34" y="133" fill="#ffd99e" fontSize="10" fontFamily="monospace">SECURITY ISOLATION · 权限隔离边界</text>

        {/* Bottom-left: GitHub Secrets Vault */}
        <rect x="18" y="144" width="236" height="112" fill="rgba(245,185,99,0.12)" stroke="#f5b963" strokeWidth="1.5" />
        <text x="34" y="168" fill="#ffd99e" fontSize="10.5" fontFamily="monospace">GITHUB SECRETS · 密码保险箱</text>
        <text x="34" y="193" fill="#f5f6f8" fontSize="14.5" fontWeight="700">存放：SSH 私钥（钥匙）</text>
        <text x="34" y="216" fill="#cfd3dc" fontSize="12">+ 各类大模型 API Key 敏感配置</text>
        <text x="34" y="238" fill="#ffd99e" fontSize="11.5">仅部署瞬间由 Actions 临时调用</text>

        {/* Middle: SSH Encrypted Tunnel */}
        <rect x="276" y="166" width="132" height="66" fill="rgba(0,127,255,0.16)" stroke="#4589ff" />
        <text x="342" y="192" textAnchor="middle" fill="#b7d8ff" fontSize="13" fontWeight="700">SSH 加密通道</text>
        <text x="342" y="214" textAnchor="middle" fill="#cfd3dc" fontSize="11">远程传文件 + 执行重启</text>
        <line x1="254" y1="199" x2="276" y2="199" stroke="#f5b963" strokeWidth="2" />
        <line x1="408" y1="199" x2="432" y2="199" stroke="#f5b963" strokeWidth="2" markerEnd="url(#arr-p7)" />

        {/* Right: Tencent Cloud Server */}
        <rect x="436" y="64" width="186" height="192" fill="rgba(0,127,255,0.12)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="452" y="90" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">CLOUD SERVER · 腾讯云</text>
        <text x="452" y="116" fill="#f5f6f8" fontSize="15" fontWeight="700">24h 云服务器</text>

        <rect x="452" y="136" width="154" height="58" fill="rgba(245,185,99,0.12)" stroke="#f5b963" />
        <text x="464" y="159" fill="#ffd99e" fontSize="13" fontWeight="700">装有：SSH 公钥（门锁）</text>
        <text x="464" y="180" fill="#cfd3dc" fontSize="11.5">核对私钥匹配才放行</text>

        <text x="452" y="220" fill="#cfd3dc" fontSize="12">接收最新打包网页与配置</text>
        <text x="452" y="240" fill="#8cc0ff" fontSize="12" fontWeight="600">→ 网站无缝更新生效</text>
      </svg>
    </div>
  )
}

function EndToEndPipelineDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 08 · END-TO-END AUTOMATED PIPELINE</span>
        <span>人工只做第 1 步指挥 · 其余 4 步后台全自动接力</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 960 132" role="img" aria-label="从本地提需求到线上更新完成的五步自动闭环图">
        <defs>
          <marker id="arr-p8" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        {/* Bracket Indicator */}
        <line x1="214" y1="18" x2="940" y2="18" stroke="#4589ff" strokeWidth="1.2" />
        <text x="577" y="13" textAnchor="middle" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">FULLY AUTOMATED · 全程零人工登服务器（约 1–2 分钟跑完）</text>

        {/* 1 */}
        <rect x="16" y="32" width="166" height="84" fill="rgba(245,185,99,0.13)" stroke="#f5b963" strokeWidth="1.4" />
        <text x="28" y="54" fill="#ffd99e" fontSize="10.5" fontFamily="monospace">01 · 人提需求 + AI 改码</text>
        <text x="28" y="77" fill="#f5f6f8" fontSize="13.5" fontWeight="700">本地 Vibe Coding</text>
        <text x="28" y="98" fill="#cfd3dc" fontSize="11.5">修改代码并完成本地自检</text>

        <line x1="182" y1="74" x2="208" y2="74" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#arr-p8)" />

        {/* 2 */}
        <rect x="212" y="32" width="166" height="84" fill="rgba(0,127,255,0.12)" stroke="#4589ff" />
        <text x="224" y="54" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">02 · 本机免密通行证</text>
        <text x="224" y="77" fill="#f5f6f8" fontSize="13.5" fontWeight="700">自动 push 到 main</text>
        <text x="224" y="98" fill="#cfd3dc" fontSize="11.5">推送进正式版主分支</text>

        <line x1="378" y1="74" x2="404" y2="74" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#arr-p8)" />

        {/* 3 */}
        <rect x="408" y="32" width="166" height="84" fill="rgba(0,127,255,0.12)" stroke="#4589ff" />
        <text x="420" y="54" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">03 · GitHub Actions</text>
        <text x="420" y="77" fill="#f5f6f8" fontSize="13.5" fontWeight="700">触发云端自动打包</text>
        <text x="420" y="98" fill="#cfd3dc" fontSize="11.5">云端编译网页不卡服务器</text>

        <line x1="574" y1="74" x2="600" y2="74" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#arr-p8)" />

        {/* 4 */}
        <rect x="604" y="32" width="166" height="84" fill="rgba(0,127,255,0.12)" stroke="#4589ff" />
        <text x="616" y="54" fill="#8cc0ff" fontSize="10.5" fontFamily="monospace">04 · Secrets + SSH</text>
        <text x="616" y="77" fill="#f5f6f8" fontSize="13.5" fontWeight="700">加密远程增量同步</text>
        <text x="616" y="98" fill="#cfd3dc" fontSize="11.5">取出私钥连上腾讯云传文件</text>

        <line x1="770" y1="74" x2="796" y2="74" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#arr-p8)" />

        {/* 5 */}
        <rect x="800" y="32" width="144" height="84" fill="rgba(0,127,255,0.22)" stroke="#8cc0ff" strokeWidth="1.5" />
        <text x="812" y="54" fill="#ffd99e" fontSize="10.5" fontFamily="monospace">05 · LIVE</text>
        <text x="812" y="77" fill="#f5f6f8" fontSize="13.5" fontWeight="700">刷新上线 &amp; 自检</text>
        <text x="812" y="98" fill="#b7d8ff" fontSize="11.5">打开网址即最新效果</text>
      </svg>
    </div>
  )
}

const SLIDES = [
  {
    id: 'cover',
    railLabel: '封面',
    isCover: true,
    shortTitle: '封面',
    render: () => (
      <div className="ed-cover-frame">
        <div className="ed-cover-meta-top">
          <span className="ed-cover-badge">COVER · 实战经验分享</span>
          <span>FIELD NOTES ON VIBE CODING &amp; AUTO-DEPLOYMENT</span>
        </div>

        <div className="ed-cover-hero">
          <div className="ed-cover-eyebrow">LOCAL VIBE CODING  ──▶  GITHUB (main)  ──▶  CLOUD SERVER</div>
          <h1 className="ed-cover-title">
            AI 时代的独立开发闭环
            <span>
              从本地 Vibe Coding 到<wbr />
              <em className="ed-nowrap" style={{ fontStyle: 'normal' }}>自动部署上线</em>
            </span>
          </h1>
          <p className="ed-cover-subtitle">
            结合近期实战开发经验，用最通俗的底层逻辑拆解：为什么有了自己的 GitHub 代码库就能跨 AI 工具即拿即用，以及本地改完代码后如何自动推送、自动发布到云服务器。
          </p>
        </div>

        <div className="ed-cover-footer">
          <div className="ed-cover-index-item is-gold">
            <small>PART I · 认知与全景 (01–03)</small>
            <strong>人的指挥逻辑、网页四块拼图与三端联动</strong>
          </div>
          <div className="ed-cover-index-item">
            <small>PART II · 核心机制拆解 (04–07)</small>
            <strong>跨工具同步、免密推送、main、Actions 与 SSH</strong>
          </div>
          <div className="ed-cover-index-item">
            <small>PART III · 闭环串讲 (08–09)</small>
            <strong>后台 2 分钟五步自动接力与独立开发总结</strong>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: '01',
    num: '01',
    railLabel: '01',
    kicker: 'OPENING · 开场立意与核心前提',
    shortTitle: 'AI写代码与人的指挥',
    title: '可以不懂怎么手敲代码，但一定要懂整套系统运转的逻辑',
    takeaway: 'AI 写代码的能力进化极快，但“源文件放哪、工具怎么接力、怎么自动发上线”必须由人来指挥。',
    render: () => (
      <div className="ed-two-col">
        <div className="ed-article-stack">
          <div className="ed-article-block">
            <h3>AI 写代码越来越容易，但离不开人的指挥</h3>
            <p>
              大家现在都在用 AI 工具写代码，随着 AI 发展得越来越快，写代码这件事本身只会越来越容易。但{' '}
              <span className="hl-gold">AI 虽然是很好的工具，依然离不开人的指挥</span>。
            </p>
          </div>
          <div className="ed-article-block">
            <h3>今天结合近期实战经验聊透两件事</h3>
            <ul>
              <li>
                在本地用 AI 写完或改完代码后，怎么 <span className="hl">自动推送放到 GitHub 代码库</span>？
              </li>
              <li>
                代码进了 GitHub 之后，又是怎么 <span className="hl">自动发布部署到自己的云服务器</span> 上的？
              </li>
            </ul>
          </div>
          <div className="ed-callout is-gold">
            <span className="ed-callout-label">CORE THESIS · 核心前提</span>
            <p>
              语法细节全都可以交给 AI，人最核心的价值是把 <span className="hl-gold">本地开发 → 代码库 → 云服务器</span> 这条自动化轨道铺好。
            </p>
          </div>
        </div>
        <CoverDiagram />
      </div>
    ),
  },
  {
    num: '02',
    kicker: 'FOUNDATION · 网站运行的四块拼图',
    shortTitle: '四个必备部分',
    title: '跑通一个真正能给别人用的网页，需要哪 4 个必备部分？',
    takeaway: '写代码只是第一步；想让做出来的网页走出自己的电脑、让所有人随时能访问，需要四块拼图配合。',
    render: () => (
      <>
        <FourPiecesDiagram />
        <div className="ed-four-grid">
          <article className="ed-four-item">
            <div className="ed-item-index">01 / VIBE CODING</div>
            <h3>写代码（最简单的一步）</h3>
            <p>
              现在 AI 写代码已经非常成熟，几乎你把需求跟它说清楚都能实现。大家平时用 WorkBuddy 做 HTML 或小工具，核心就是这一步。
            </p>
          </article>
          <article className="ed-four-item">
            <div className="ed-item-index">02 / GITHUB REPO</div>
            <h3>代码库（存“源文件”的地方）</h3>
            <p>
              用 WorkBuddy 时源文件在平台云上；将来自己做项目一定要用 <span className="hl">GitHub</span>：不占本地空间、免费云存储，且 <span className="hl">跨设备跨工具编辑极方便</span>。
            </p>
          </article>
          <article className="ed-four-item">
            <div className="ed-item-index">03 / CLOUD SERVER</div>
            <h3>云服务器（24h 开机的电脑）</h3>
            <p>
              本地 HTML 只是你电脑里的文件，别人打不开；放到云服务器上才能随时被外部访问。<span className="hl-gold">腾讯云一年也就 99 块钱</span>，AI 时代备一台一劳永逸。
            </p>
          </article>
          <article className="ed-four-item">
            <div className="ed-item-index">04 / DOMAIN (NEXT)</div>
            <h3>域名（访问入口 · 下期展开）</h3>
            <p>
              有了主域名就可以拆出很多 <span className="hl">可独立使用的子域名</span> 给不同工具用。域名解析与子域名配置比较细，留到下次专门展开分享。
            </p>
          </article>
        </div>
      </>
    ),
  },
  {
    num: '03',
    kicker: 'THE CORE QUESTION · 今天聚焦的主线',
    shortTitle: '三者自动联动',
    title: '脱离平台云之后，本地、代码库和服务器怎么实现“自动联动”？',
    takeaway: '自己拥有代码库和服务器后，绝不能每次改个小功能都手动打包、手动传文件——核心是打通两段自动化接力。',
    render: () => (
      <div className="ed-two-col">
        <div className="ed-article-stack">
          <div className="ed-article-block">
            <h3>为什么不能一直只靠集成平台云？</h3>
            <p>
              大家用 WorkBuddy 做 HTML、小工具甚至应用平台都很顺手，但代码和运行环境都在平台云上。一旦以后要做真正属于自己的独立工具或长期项目，就必须有 <span className="hl">自己的 GitHub 代码库 + 自己的云服务器</span>。
            </p>
          </div>
          <div className="ed-article-block">
            <h3>独立之后，最需要解决的两个联动问题</h3>
            <ul>
              <li>
                <strong>第一段联动（本地 → 代码库）</strong>：在本地电脑做 Vibe Coding 写好的代码，怎么 <span className="hl">自动推送放到 GitHub</span> 上？
              </li>
              <li>
                <strong>第二段联动（代码库 → 云服务器）</strong>：每次在本地改完功能推上去之后，又是怎么 <span className="hl-gold">自动发布部署到云服务器</span> 上的？
              </li>
            </ul>
          </div>
          <div className="ed-callout">
            <span className="ed-callout-label">KEY GOAL · 目标状态</span>
            <p>在本地跟 AI 说完修改需求，后台自动完成推送与服务器发布，刷新网页直接看到最新效果。</p>
          </div>
        </div>
        <RelayComparisonDiagram />
      </div>
    ),
  },
  {
    num: '04',
    kicker: 'BONUS ADVANTAGE · 独立代码库的隐藏红利',
    shortTitle: '跨AI工具即拿即用',
    title: '为什么有了 GitHub 代码库，不同的 AI 工具就能随时换着用？',
    takeaway: '源文件不绑死在某一个 AI 软件的聊天框里，才能真正做到跨工具“即拿即用、同步修改”。',
    render: () => (
      <div className="ed-two-col">
        <div className="ed-article-stack">
          <div className="ed-article-block">
            <h3>我这段时间的真实切换体验：从 Codex 到 Antigravity</h3>
            <p>
              我自己做项目时，<span className="hl">之前用 Codex 比较多，现在用 Antigravity 比较多</span>。之所以能随时换当下最好用的 AI 工具而不用重头再来，就是因为底层代码库一直在 GitHub 上。
            </p>
          </div>
          <div className="ed-article-block">
            <h3>怎么实现“即拿即用”与“同步修改”？</h3>
            <ul>
              <li>
                <strong>即拿即用</strong>：不同 AI 工具打开的都是电脑上 <span className="hl">同一个本地项目文件夹</span>，仓库里还放了一份项目规则文件（写清规范和“改完自动上线”），新工具一进来先读规则就能直接接手。
              </li>
              <li>
                <strong>同步修改</strong>：所有修改统一推回同一个 GitHub 源文件库。A 工具改完推上去，换 B 工具或换台电脑拉取（<span className="hl">pull</span>）最新代码接着改，永远基于最新版本迭代。
              </li>
            </ul>
          </div>
          <div className="ed-callout is-gold">
            <span className="ed-callout-label">ARCHITECTURAL RULE · 核心认知</span>
            <p>
              AI 工具只是随时可更换的 <span className="hl-gold">“施工队”</span>；你的 GitHub 代码库才是永远跟着你走的 <span className="hl-gold">“工程源文件资产”</span>。
            </p>
          </div>
        </div>
        <MultiToolSyncDiagram />
      </div>
    ),
  },
  {
    num: '05',
    kicker: 'LINK 01 · 本地到代码库的自动联动',
    shortTitle: '自动推送与 main',
    title: '第一段联动揭秘：电脑怎么能“自动推送”？main 又是什么？',
    takeaway: '搞懂“本地免密授权凭证”和“main 主分支”这两个概念，就搞懂了本地代码是怎么自动进 GitHub 并触发发布的。',
    render: () => (
      <div className="ed-two-col">
        <div className="ed-article-stack">
          <div className="ed-article-block">
            <h3>1. 电脑怎么能自己推代码？（本机免密通行证）</h3>
            <p>
              平时登网站都要输密码，为什么 AI 在我电脑上改完代码能直接传进我的 GitHub？因为电脑提前做过一次 GitHub 登录授权，在本地存好了 <span className="hl">访问凭证（Token / 通行证）</span>。AI 并没有绕过权限，它只是替你在电脑终端里执行了保存（<code>git commit</code>）和推送（<code>git push</code>）。
            </p>
          </div>
          <div className="ed-article-block">
            <h3>2. main 是什么？（正式上线的“主分支 / 发令枪”）</h3>
            <p>
              GitHub 仓库里可以建不同的分支用来做测试草稿；而 <span className="hl-gold">main 就是最核心的“正式版主线”</span>。我们在逻辑上定好规矩：平时在本地或测试分支怎么折腾都不影响线上；<strong>一旦代码被推送进 <code>main</code>，就代表拍板定稿，立刻打响自动部署的发令枪。</strong>
            </p>
          </div>
          <div className="ed-callout">
            <span className="ed-callout-label">IMPORTANT · 重点记忆</span>
            <p>
              <span className="hl">一次本地授权</span> 解决“不用每次输密码自动推送”；<span className="hl-gold">main 主分支</span> 解决“什么时候才算正式发布”。
            </p>
          </div>
        </div>
        <LocalToGithubDiagram />
      </div>
    ),
  },
  {
    num: '06',
    kicker: 'LINK 02 (PART A) · 代码库到云服务器的自动打包',
    shortTitle: 'GitHub Actions',
    title: '第二段联动揭秘 ①：代码进了 GitHub，谁在后台自动盯着并打包？',
    takeaway: '靠 GitHub 自带的 GitHub Actions——写在代码库里的“24 小时自动化部署流水线”。',
    render: () => (
      <div className="ed-two-col">
        <div className="ed-article-stack">
          <div className="ed-article-block">
            <h3>什么是 GitHub Actions？</h3>
            <p>
              代码推到 GitHub 还只是存好了源文件，不会自己变成网站。我们在代码库里放了一份自动化剧本（<code>.github/workflows/*.yml</code>），由 <span className="hl">GitHub Actions</span> 全天候盯着 <code>main</code> 分支。
            </p>
          </div>
          <div className="ed-article-block">
            <h3>为什么要在 GitHub 云端先打包？</h3>
            <ul>
              <li>
                只要监测到 <code>main</code> 有新代码推进来，GitHub 就会 <span className="hl">免费启动一台云端临时机器</span> 按剧本干活；
              </li>
              <li>
                它会先在云端把网页编译、打包成可直接运行的静态成品，再准备发往服务器；
              </li>
              <li>
                <strong>实战好处</strong>：编译打包最吃内存，放在 GitHub 云端做完，<span className="hl-gold">完全不消耗你那台 99 元小服务器的性能</span>，小机器也能稳稳跑。
              </li>
            </ul>
          </div>
          <div className="ed-callout">
            <span className="ed-callout-label">KEY CONCEPT · 核心知识点</span>
            <p>
              <span className="hl">GitHub Actions</span> = 免费的值班机器人：盯住 <code>main</code> 更新 → 云端自动打包 → 准备投递服务器。
            </p>
          </div>
        </div>
        <ActionsPipelineDiagram />
      </div>
    ),
  },
  {
    num: '07',
    kicker: 'LINK 02 (PART B) · 跨机器安全远程投递',
    shortTitle: 'SSH 与密码保险箱',
    title: '第二段联动揭秘 ②：SSH 是什么？GitHub 怎么安全登录我的云服务器？',
    takeaway: 'SSH 是两台电脑之间的加密遥控通道；用“服务器装门锁 + GitHub 保险箱存钥匙”，既全自动又不怕泄密。',
    render: () => (
      <div className="ed-two-col">
        <div className="ed-article-stack">
          <div className="ed-article-block">
            <h3>什么是 SSH？（加密远程遥控通道）</h3>
            <p>
              GitHub 打包好网页后，得远程登录进你的腾讯云服务器把旧文件替换掉、刷新服务。<span className="hl">SSH</span> 就是服务器世界里最标准的<strong>加密远程登录与文件传输通道</strong>。
            </p>
          </div>
          <div className="ed-article-block">
            <h3>怎么实现免密登录还不泄密？（公钥门锁 + 私钥保险箱）</h3>
            <ul>
              <li>
                <strong>公钥（相当于门锁）</strong>：装在你的腾讯云服务器上，认钥匙不认人；
              </li>
              <li>
                <strong>私钥（相当于钥匙）</strong>：锁在 GitHub 仓库后台的 <span className="hl-gold">Secrets（密码保险箱）</span> 里，项目用到的各种 API 密钥也统一锁在这里。
              </li>
            </ul>
          </div>
          <div className="ed-callout is-gold">
            <span className="ed-callout-label">SECURITY REDLINE · 安全底线</span>
            <p>
              <span className="hl-gold">任何私钥和密码都绝不写进代码文件里！</span>因为钥匙锁在 GitHub Secrets 保险箱中，哪怕你把代码库公开分享给别人看，别人也拿不到钥匙、进不了你的服务器。
            </p>
          </div>
        </div>
        <SshSecurityDiagram />
      </div>
    ),
  },
  {
    num: '08',
    kicker: 'END-TO-END WALKTHROUGH · 全链路实战串讲',
    shortTitle: '五步完整闭环',
    title: '把所有专业知识串成一条线：在本地改一句话，后台 2 分钟发生了什么？',
    takeaway: '当你把前面这几个要素配通一次之后，日常每一次迭代开发都会变成下面这 5 步全自动接力。',
    render: () => (
      <>
        <EndToEndPipelineDiagram />
        <div className="ed-steps-list">
          <article className="ed-step-col">
            <span className="ed-step-tag is-human">STEP 01 · 人工指挥</span>
            <h4>本地 Vibe Coding</h4>
            <p>在 Antigravity（或 Codex）里用大白话提需求，AI 修改本地源文件并先跑一遍本地自检。</p>
          </article>
          <article className="ed-step-col">
            <span className="ed-step-tag">STEP 02 · 自动推送</span>
            <h4>推入 GitHub main</h4>
            <p>AI 调用电脑本机提前授权好的通行证，自动执行 <code>commit</code> 与 <code>push</code> 推上 <code>main</code> 主分支。</p>
          </article>
          <article className="ed-step-col">
            <span className="ed-step-tag">STEP 03 · 自动打包</span>
            <h4>启动 GitHub Actions</h4>
            <p>GitHub 监测到 <code>main</code> 更新，自动拉起云端临时机器，按部署脚本把前端网页编译打包好。</p>
          </article>
          <article className="ed-step-col">
            <span className="ed-step-tag">STEP 04 · 加密传输</span>
            <h4>SSH 远程增量同步</h4>
            <p>Actions 从 Secrets 保险箱取出 SSH 私钥连上腾讯云，只把有改动的新网页和代码同步过去。</p>
          </article>
          <article className="ed-step-col">
            <span className="ed-step-tag">STEP 05 · 自动验收</span>
            <h4>服务器生效上线</h4>
            <p>服务器按需刷新服务并自动检查健康接口，外部任何人打开网址看到的就是最新版。</p>
          </article>
        </div>
        <div className="ed-callout">
          <span className="ed-callout-label">EXPERIENCE SHIFT · 体验质变</span>
          <p>
            整个过程 <span className="hl">不需要手动压缩上传文件</span>，<span className="hl">不需要自己登录服务器敲一行命令</span>——人只管最前面的“提需求”和最后的“看结果”。
          </p>
        </div>
      </>
    ),
  },
  {
    num: '09',
    kicker: 'CLOSING · 总结与下期预告',
    shortTitle: '总结与预告',
    title: 'AI 负责把代码写好，你负责把这套运转逻辑搭好',
    takeaway: '工具每个月都在进化，但“本地 Vibe Coding → GitHub 代码库 → 云服务器”这套底层闭环一旦搭通，长期受益。',
    render: () => (
      <>
        <div className="ed-three-pillars">
          <article className="ed-pillar">
            <div className="ed-item-index">PILLAR 01 · 独立阵地很轻</div>
            <h3>极低成本拥有自己的平台</h3>
            <p>
              从平台云走向独立项目并不重：<span className="hl">本地 AI 工具 + 免费 GitHub 代码库 + 99 元/年云服务器 + 域名</span>，就能搭起完全属于自己、24 小时在线的产品阵地。
            </p>
          </article>
          <article className="ed-pillar">
            <div className="ed-item-index">PILLAR 02 · 工具随时可换</div>
            <h3>源文件在手，不被工具绑架</h3>
            <p>
              不管是 WorkBuddy、之前常用的 <span className="hl">Codex</span>，还是现在主力用的 <span className="hl">Antigravity</span>，只要源文件沉淀在 GitHub、规则写在仓库里，新工具永远即拿即用。
            </p>
          </article>
          <article className="ed-pillar">
            <div className="ed-item-index">PILLAR 03 · 人的核心价值</div>
            <h3>懂逻辑，才能真正指挥 AI</h3>
            <p>
              搞懂 <span className="hl-gold">本机免密推送、main 分支、GitHub Actions、SSH 公私钥与 Secrets</span>，把两段自动联动配通一次，以后改任何功能都是“说完即上线”。
            </p>
          </article>
        </div>
        <div className="ed-two-col equal">
          <div className="ed-callout is-gold">
            <span className="ed-callout-label">TAKEAWAY · 一句话收尾</span>
            <p>
              写代码会越来越容易，但 <span className="hl-gold">架构逻辑与指挥权永远在人手里</span>——搭通一次自动闭环，一劳永逸。
            </p>
          </div>
          <div className="ed-callout">
            <span className="ed-callout-label">NEXT SESSION · 下次分享预告</span>
            <p>
              <strong>《域名入口实战》</strong>：怎么配置域名解析指向这台云服务器？以及怎么用一个主域名免费拆出多个可独立使用的子域名？
            </p>
          </div>
        </div>
      </>
    ),
  },
]

export default function AutoDeployDeck() {
  const [index, setIndex] = useState(0)
  const [mode, setMode] = useState('slides') // 'slides' | 'scroll'
  const [isFullscreen, setIsFullscreen] = useState(false)

  const total = SLIDES.length
  const goPrev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])
  const goNext = useCallback(() => setIndex((i) => Math.min(total - 1, i + 1)), [total])

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.().catch(() => {})
    }
  }, [])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        toggleFullscreen()
        return
      }
      if (mode !== 'slides') return
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault()
        goNext()
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        goPrev()
      } else if (e.key === 'Home') {
        e.preventDefault()
        setIndex(0)
      } else if (e.key === 'End') {
        e.preventDefault()
        setIndex(total - 1)
      } else if (e.key === '0') {
        setIndex(0)
      } else if (/^[1-9]$/.test(e.key)) {
        const target = Number(e.key)
        if (target < total) setIndex(target)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mode, goNext, goPrev, toggleFullscreen, total])

  const activeSlide = SLIDES[index]
  const progressPercent = ((index + 1) / total) * 100

  return (
    <div className={`ed-deck ${mode === 'slides' ? 'is-slides' : 'is-scroll'}`}>
      <GlobalBackground />

      <header className="ed-masthead">
        <div className="ed-masthead-left">
          <span className="ed-issue-badge">COVER + 09 CHAPTERS</span>
          <span className="ed-masthead-title">
            本地 Vibe Coding → GitHub 代码库 → 云服务器 自动联动实战分享
          </span>
        </div>

        <div className="ed-masthead-controls">
          <div className="ed-mode-switch" role="group" aria-label="浏览模式切换">
            <button
              type="button"
              className={mode === 'slides' ? 'is-active' : ''}
              onClick={() => setMode('slides')}
            >
              幻灯片演示
            </button>
            <button
              type="button"
              className={mode === 'scroll' ? 'is-active' : ''}
              onClick={() => setMode('scroll')}
            >
              杂志长卷
            </button>
          </div>
          <button type="button" className="ed-action-btn" onClick={toggleFullscreen}>
            {isFullscreen ? '退出全屏' : '全屏演示 (F)'}
          </button>
        </div>
      </header>

      <main className="ed-stage">
        {mode === 'slides' ? (
          <section
            className={`ed-spread ${activeSlide.isCover ? 'is-cover-spread' : ''}`}
            key={activeSlide.id || activeSlide.num}
          >
            {activeSlide.title && (
              <header className="ed-slide-header">
                <div className="ed-numeral">{activeSlide.num}</div>
                <div className="ed-heading-group">
                  <div className="ed-kicker">{activeSlide.kicker}</div>
                  <h2 className="ed-title">{activeSlide.title}</h2>
                  {activeSlide.takeaway && <p className="ed-takeaway">{activeSlide.takeaway}</p>}
                </div>
              </header>
            )}
            {activeSlide.render()}
          </section>
        ) : (
          SLIDES.map((slide) => (
            <section
              className={`ed-spread ${slide.isCover ? 'is-cover-spread' : ''}`}
              key={slide.id || slide.num}
              id={`chapter-${slide.id || slide.num}`}
            >
              {slide.title && (
                <header className="ed-slide-header">
                  <div className="ed-numeral">{slide.num}</div>
                  <div className="ed-heading-group">
                    <div className="ed-kicker">{slide.kicker}</div>
                    <h2 className="ed-title">{slide.title}</h2>
                    {slide.takeaway && <p className="ed-takeaway">{slide.takeaway}</p>}
                  </div>
                </header>
              )}
              {slide.render()}
            </section>
          ))
        )}
      </main>

      {mode === 'slides' && (
        <footer className="ed-footer">
          <div className="ed-progress-track" aria-hidden="true">
            <div className="ed-progress-bar" style={{ width: `${progressPercent}%` }} />
          </div>

          <nav className="ed-chapter-rail" aria-label="章节跳转">
            {SLIDES.map((slide, idx) => (
              <button
                type="button"
                key={slide.id || slide.num}
                className={`ed-rail-btn ${idx === index ? 'is-active' : ''}`}
                title={`${slide.railLabel || slide.num} · ${slide.shortTitle}`}
                onClick={() => setIndex(idx)}
              >
                {slide.railLabel || slide.num}
              </button>
            ))}
          </nav>

          <div className="ed-nav-buttons">
            <span className="ed-page-indicator">
              {activeSlide.isCover ? 'COVER' : `CH.${activeSlide.num}`} · {index + 1}/{total}
            </span>
            <button type="button" className="ed-nav-btn" onClick={goPrev} disabled={index === 0}>
              ← 上一页
            </button>
            <button
              type="button"
              className="ed-nav-btn"
              onClick={goNext}
              disabled={index === total - 1}
            >
              下一页 →
            </button>
          </div>
        </footer>
      )}
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import GlobalBackground from '../GlobalBackground.jsx'
import './autoDeployDeck.css'

function CommanderDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 01 · ROLE DIVISION</span>
        <span>人负责指挥与搭轨道 · AI 负责写代码</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 500 280" role="img" aria-label="人指挥与 AI 自动闭环分工图">
        <defs>
          <marker id="a1-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
          <marker id="a1-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#f5b963" />
          </marker>
        </defs>

        <rect x="24" y="16" width="452" height="54" fill="rgba(245,185,99,0.12)" stroke="#f5b963" strokeWidth="1.4" />
        <text x="42" y="38" fill="#ffd99e" fontSize="11" fontFamily="monospace">HUMAN · 人的指挥层</text>
        <text x="42" y="58" fill="#ffffff" fontSize="15" fontWeight="700">提需求  ·  搭联动逻辑  ·  验收结果</text>

        <line x1="250" y1="70" x2="250" y2="98" stroke="#f5b963" strokeWidth="1.5" strokeDasharray="3 3" markerEnd="url(#a1-g)" />

        <rect x="24" y="102" width="132" height="122" fill="rgba(0,127,255,0.11)" stroke="rgba(147,197,255,0.45)" />
        <text x="38" y="128" fill="#93c5ff" fontSize="11" fontFamily="monospace">01 LOCAL</text>
        <text x="38" y="156" fill="#ffffff" fontSize="15.5" fontWeight="700">本地写代码</text>
        <text x="38" y="182" fill="#c6cbd6" fontSize="12.5">Vibe Coding</text>
        <text x="38" y="204" fill="#858c9b" fontSize="11.5">AI 完成编码</text>

        <line x1="156" y1="163" x2="184" y2="163" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a1-b)" />

        <rect x="188" y="102" width="132" height="122" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.4" />
        <text x="202" y="128" fill="#93c5ff" fontSize="11" fontFamily="monospace">02 GITHUB</text>
        <text x="202" y="156" fill="#ffffff" fontSize="15.5" fontWeight="700">自动推送</text>
        <text x="202" y="182" fill="#c2deff" fontSize="12.5">云端源文件库</text>
        <text x="202" y="204" fill="#ffd99e" fontSize="11.5">main 触发发布</text>

        <line x1="320" y1="163" x2="348" y2="163" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a1-b)" />

        <rect x="352" y="102" width="124" height="122" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.4" />
        <text x="366" y="128" fill="#93c5ff" fontSize="11" fontFamily="monospace">03 SERVER</text>
        <text x="366" y="156" fill="#ffffff" fontSize="15.5" fontWeight="700">自动部署</text>
        <text x="366" y="182" fill="#c2deff" fontSize="12.5">24h 云服务器</text>
        <text x="366" y="204" fill="#858c9b" fontSize="11.5">随时公开访问</text>

        <text x="250" y="256" textAnchor="middle" fill="#93c5ff" fontSize="12" fontFamily="monospace">
          ─── 一次搭通自动链路，后续改功能全程免人工传文件 ───
        </text>
      </svg>
    </div>
  )
}

function FourPiecesDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 02 · FOUR BUILDING BLOCKS</span>
        <span>本地 HTML（仅自己可见） vs 完整网站四件套（全网随时访问）</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 880 156" role="img" aria-label="网页运行四个必备部分逻辑图">
        <defs>
          <marker id="a2-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
          <marker id="a2-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#f5b963" />
          </marker>
        </defs>

        <rect x="16" y="18" width="182" height="120" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.18)" strokeDasharray="4 4" />
        <text x="30" y="44" fill="#858c9b" fontSize="11" fontFamily="monospace">LOCAL FILE</text>
        <text x="30" y="72" fill="#c6cbd6" fontSize="15" fontWeight="700">本地单机 HTML</text>
        <text x="30" y="98" fill="#858c9b" fontSize="12.5">只能自己浏览器打开</text>
        <text x="30" y="120" fill="#ffd99e" fontSize="12.5" fontWeight="600">× 别人无法访问</text>

        <rect x="232" y="24" width="136" height="108" fill="rgba(0,127,255,0.10)" stroke="rgba(147,197,255,0.42)" />
        <text x="246" y="50" fill="#93c5ff" fontSize="11" fontFamily="monospace">01 写代码</text>
        <text x="246" y="78" fill="#ffffff" fontSize="15.5" fontWeight="700">Vibe Coding</text>
        <text x="246" y="106" fill="#858c9b" fontSize="12.5">AI 轻松生成</text>

        <line x1="368" y1="78" x2="398" y2="78" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#a2-b)" />

        <rect x="402" y="24" width="144" height="108" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.4" />
        <text x="416" y="50" fill="#93c5ff" fontSize="11" fontFamily="monospace">02 存源文件</text>
        <text x="416" y="78" fill="#ffffff" fontSize="15.5" fontWeight="700">GitHub 代码库</text>
        <text x="416" y="106" fill="#c2deff" fontSize="12.5">免费 · 跨设备编辑</text>

        <line x1="546" y1="78" x2="576" y2="78" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#a2-b)" />

        <rect x="580" y="24" width="144" height="108" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.4" />
        <text x="594" y="50" fill="#93c5ff" fontSize="11" fontFamily="monospace">03 24h 在线电脑</text>
        <text x="594" y="78" fill="#ffffff" fontSize="15.5" fontWeight="700">云服务器</text>
        <text x="594" y="106" fill="#ffd99e" fontSize="12.5">约 99 元/年</text>

        <line x1="754" y1="78" x2="728" y2="78" stroke="#f5b963" strokeWidth="1.8" markerEnd="url(#a2-g)" />

        <rect x="758" y="24" width="106" height="108" fill="rgba(245,185,99,0.10)" stroke="#f5b963" />
        <text x="772" y="50" fill="#ffd99e" fontSize="11" fontFamily="monospace">04 入口</text>
        <text x="772" y="78" fill="#ffffff" fontSize="15.5" fontWeight="700">域名</text>
        <text x="772" y="106" fill="#c6cbd6" fontSize="12">可拆子域名</text>
      </svg>
    </div>
  )
}

function RelayComparisonDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 03 · TWO AUTOMATED LINKS</span>
        <span>从平台云托管 → 自己的三端自动联动</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 620 245" role="img" aria-label="平台云托管与独立两段联动对比图">
        <defs>
          <marker id="a3-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <rect x="18" y="18" width="584" height="58" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.16)" />
        <text x="34" y="42" fill="#858c9b" fontSize="11" fontFamily="monospace">平台云模式（如 WorkBuddy）</text>
        <text x="34" y="63" fill="#c6cbd6" fontSize="13.5">源文件与运行都在平台云上 —— 试手很方便，但做自己的独立项目不够自由</text>

        <text x="18" y="108" fill="#ffd99e" fontSize="11.5" fontFamily="monospace">独立项目模式 · 今天要打通的“两段自动接力”</text>

        <rect x="18" y="124" width="146" height="96" fill="rgba(0,127,255,0.10)" stroke="rgba(147,197,255,0.45)" />
        <text x="32" y="152" fill="#93c5ff" fontSize="11" fontFamily="monospace">LOCAL</text>
        <text x="32" y="180" fill="#ffffff" fontSize="15.5" fontWeight="700">本地写代码</text>
        <text x="32" y="203" fill="#858c9b" fontSize="12">Vibe Coding</text>

        <line x1="164" y1="172" x2="234" y2="172" stroke="#4589ff" strokeWidth="2.2" markerEnd="url(#a3-b)" />
        <rect x="169" y="138" width="62" height="22" fill="rgba(245,185,99,0.18)" stroke="#f5b963" />
        <text x="200" y="153" textAnchor="middle" fill="#ffd99e" fontSize="11" fontWeight="700">联动 ①</text>
        <text x="200" y="194" textAnchor="middle" fill="#c2deff" fontSize="11.5" fontWeight="600">自动推送</text>

        <rect x="238" y="124" width="146" height="96" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="252" y="152" fill="#93c5ff" fontSize="11" fontFamily="monospace">GITHUB</text>
        <text x="252" y="180" fill="#ffffff" fontSize="15.5" fontWeight="700">自己的代码库</text>
        <text x="252" y="203" fill="#c2deff" fontSize="12">存源文件</text>

        <line x1="384" y1="172" x2="454" y2="172" stroke="#4589ff" strokeWidth="2.2" markerEnd="url(#a3-b)" />
        <rect x="389" y="138" width="62" height="22" fill="rgba(245,185,99,0.18)" stroke="#f5b963" />
        <text x="420" y="153" textAnchor="middle" fill="#ffd99e" fontSize="11" fontWeight="700">联动 ②</text>
        <text x="420" y="194" textAnchor="middle" fill="#c2deff" fontSize="11.5" fontWeight="600">自动部署</text>

        <rect x="458" y="124" width="144" height="96" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="472" y="152" fill="#93c5ff" fontSize="11" fontFamily="monospace">SERVER</text>
        <text x="472" y="180" fill="#ffffff" fontSize="15.5" fontWeight="700">自己的服务器</text>
        <text x="472" y="203" fill="#c2deff" fontSize="12">24h 在线生效</text>
      </svg>
    </div>
  )
}

function MultiToolSyncDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 04 · MULTI-TOOL SYNC</span>
        <span>Codex / Antigravity 随时切换 · 读写同一份仓库资产</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 600 246" role="img" aria-label="多 AI 工具共享本地目录与 GitHub 同步图">
        <defs>
          <marker id="a4-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <rect x="18" y="20" width="162" height="54" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.22)" />
        <text x="32" y="53" fill="#c6cbd6" fontSize="15" fontWeight="600">之前多用：Codex</text>

        <rect x="18" y="94" width="162" height="58" fill="rgba(0,127,255,0.20)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="32" y="129" fill="#ffffff" fontSize="15" fontWeight="700">现在多用：Antigravity</text>

        <rect x="18" y="172" width="162" height="54" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.18)" strokeDasharray="4 3" />
        <text x="32" y="205" fill="#858c9b" fontSize="14.5" fontWeight="600">未来更强的新 AI…</text>

        <line x1="180" y1="47" x2="228" y2="102" stroke="#4589ff" strokeWidth="1.5" markerEnd="url(#a4-b)" />
        <line x1="180" y1="123" x2="228" y2="123" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a4-b)" />
        <line x1="180" y1="199" x2="228" y2="144" stroke="#4589ff" strokeWidth="1.5" markerEnd="url(#a4-b)" />

        <rect x="232" y="52" width="166" height="142" fill="rgba(245,185,99,0.10)" stroke="#f5b963" strokeWidth="1.4" />
        <text x="248" y="82" fill="#ffd99e" fontSize="11" fontFamily="monospace">LOCAL FOLDER</text>
        <text x="248" y="110" fill="#ffffff" fontSize="15.5" fontWeight="700">同一本地项目目录</text>
        <text x="248" y="140" fill="#ffd99e" fontSize="13" fontWeight="600">+ 仓库内项目规则文件</text>
        <text x="248" y="168" fill="#c6cbd6" fontSize="12">新工具打开即读懂规范</text>

        <line x1="402" y1="110" x2="444" y2="110" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#a4-b)" />
        <line x1="444" y1="138" x2="402" y2="138" stroke="#4589ff" strokeWidth="1.8" markerEnd="url(#a4-b)" />
        <text x="423" y="101" textAnchor="middle" fill="#93c5ff" fontSize="10.5" fontFamily="monospace">push</text>
        <text x="423" y="155" textAnchor="middle" fill="#93c5ff" fontSize="10.5" fontFamily="monospace">pull</text>

        <rect x="448" y="52" width="134" height="142" fill="rgba(0,127,255,0.18)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="462" y="82" fill="#93c5ff" fontSize="11" fontFamily="monospace">SINGLE TRUTH</text>
        <text x="462" y="110" fill="#ffffff" fontSize="15.5" fontWeight="700">GitHub 仓库</text>
        <text x="462" y="140" fill="#c2deff" fontSize="12.5">唯一云端源文件</text>
        <text x="462" y="168" fill="#ffd99e" fontSize="12.5" fontWeight="600">版本永远对齐</text>
      </svg>
    </div>
  )
}

function LocalToGithubDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 05 · TOKEN AUTH &amp; MAIN BRANCH</span>
        <span>本机免密通行证 → 自动推进 main 正式版发令枪</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 620 236" role="img" aria-label="本地免密凭证推送到 GitHub main 主分支图">
        <defs>
          <marker id="a5-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
          <marker id="a5-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#f5b963" />
          </marker>
        </defs>

        <rect x="18" y="20" width="224" height="196" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.2)" />
        <text x="34" y="46" fill="#93c5ff" fontSize="11" fontFamily="monospace">本地电脑</text>

        <rect x="34" y="60" width="192" height="62" fill="rgba(245,185,99,0.12)" stroke="#f5b963" />
        <text x="48" y="84" fill="#ffd99e" fontSize="13.5" fontWeight="700">① 本机免密通行证 (Token)</text>
        <text x="48" y="107" fill="#c6cbd6" fontSize="12">登录授权一次，后续免输密码</text>

        <rect x="34" y="136" width="192" height="64" fill="rgba(0,127,255,0.12)" stroke="rgba(147,197,255,0.45)" />
        <text x="48" y="160" fill="#ffffff" fontSize="13.5" fontWeight="600">AI 代执行命令：</text>
        <text x="48" y="184" fill="#c2deff" fontSize="12.5" fontFamily="monospace">commit → push main</text>

        <line x1="242" y1="150" x2="314" y2="150" stroke="#4589ff" strokeWidth="2.2" markerEnd="url(#a5-b)" />
        <text x="278" y="139" textAnchor="middle" fill="#c2deff" fontSize="11.5" fontWeight="600">自动推送</text>

        <rect x="318" y="20" width="284" height="196" fill="rgba(0,127,255,0.08)" stroke="#4589ff" strokeWidth="1.4" />
        <text x="336" y="46" fill="#93c5ff" fontSize="11" fontFamily="monospace">GitHub 代码库分支</text>

        <line x1="342" y1="82" x2="576" y2="82" stroke="rgba(255,255,255,0.25)" strokeWidth="2" strokeDasharray="5 4" />
        <circle cx="380" cy="82" r="5" fill="#858c9b" />
        <circle cx="456" cy="82" r="5" fill="#858c9b" />
        <text x="342" y="68" fill="#858c9b" fontSize="12">草稿/测试分支（随便试，不触发上线）</text>

        <rect x="336" y="112" width="248" height="88" fill="rgba(0,127,255,0.18)" stroke="#4589ff" />
        <text x="352" y="138" fill="#ffd99e" fontSize="14" fontWeight="700">② main 主分支 = 正式上线版</text>
        <line x1="352" y1="162" x2="516" y2="162" stroke="#4589ff" strokeWidth="3" />
        <circle cx="384" cy="162" r="6" fill="#4589ff" />
        <circle cx="448" cy="162" r="6" fill="#4589ff" />
        <circle cx="510" cy="162" r="7" fill="#f5b963" stroke="#fff" strokeWidth="1.5" />
        <line x1="520" y1="162" x2="568" y2="162" stroke="#f5b963" strokeWidth="2.2" markerEnd="url(#a5-g)" />
        <text x="352" y="188" fill="#ffffff" fontSize="12">推进 main = 打响自动部署发令枪</text>
      </svg>
    </div>
  )
}

function ActionsPipelineDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 06 · GITHUB ACTIONS</span>
        <span>云端免费临时电脑先完成打包 · 不卡自己的小服务器</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 620 216" role="img" aria-label="GitHub Actions 自动打包流程图">
        <defs>
          <marker id="a6-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <rect x="18" y="34" width="150" height="148" fill="rgba(0,127,255,0.12)" stroke="#4589ff" />
        <text x="32" y="62" fill="#93c5ff" fontSize="11" fontFamily="monospace">01 TRIGGER</text>
        <text x="32" y="92" fill="#ffffff" fontSize="15.5" fontWeight="700">main 有新代码</text>
        <text x="32" y="122" fill="#c6cbd6" fontSize="12.5">自动唤醒仓库内的</text>
        <text x="32" y="146" fill="#ffd99e" fontSize="12.5" fontFamily="monospace">workflow 脚本</text>

        <line x1="168" y1="108" x2="208" y2="108" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a6-b)" />

        <rect x="212" y="22" width="222" height="172" fill="rgba(245,185,99,0.10)" stroke="#f5b963" strokeWidth="1.4" />
        <text x="228" y="50" fill="#ffd99e" fontSize="11" fontFamily="monospace">02 GITHUB ACTIONS</text>
        <text x="228" y="78" fill="#ffffff" fontSize="16" fontWeight="700">免费启动云端临时电脑</text>
        <text x="228" y="110" fill="#c6cbd6" fontSize="13">· 云端编译打包出静态网页</text>
        <text x="228" y="136" fill="#c6cbd6" fontSize="13">· 自动校验资源完整性</text>
        <text x="228" y="170" fill="#ffd99e" fontSize="12.5" fontWeight="700">★ 零消耗 99 元小服务器内存</text>

        <line x1="434" y1="108" x2="474" y2="108" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a6-b)" />

        <rect x="478" y="34" width="124" height="148" fill="rgba(0,127,255,0.18)" stroke="#4589ff" />
        <text x="492" y="62" fill="#93c5ff" fontSize="11" fontFamily="monospace">03 READY</text>
        <text x="492" y="92" fill="#ffffff" fontSize="15.5" fontWeight="700">打包产物就绪</text>
        <text x="492" y="122" fill="#c2deff" fontSize="12.5">准备经 SSH</text>
        <text x="492" y="146" fill="#c2deff" fontSize="12.5">送往云服务器</text>
      </svg>
    </div>
  )
}

function SshSecurityDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 07 · SSH &amp; SECRETS VAULT</span>
        <span>服务器装“公钥门锁” · GitHub 保险箱锁“私钥钥匙”</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 640 236" role="img" aria-label="SSH 公钥门锁与 GitHub Secrets 私钥保险箱连接图">
        <defs>
          <marker id="a7-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#f5b963" />
          </marker>
        </defs>

        <rect x="18" y="18" width="234" height="72" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.2)" />
        <text x="34" y="43" fill="#858c9b" fontSize="11" fontFamily="monospace">普通代码文件（可公开）</text>
        <text x="34" y="69" fill="#93c5ff" fontSize="13.5" fontWeight="600">✓ 绝不写任何密码或私钥</text>

        <line x1="18" y1="104" x2="252" y2="104" stroke="#f5b963" strokeDasharray="4 4" />

        <rect x="18" y="118" width="234" height="100" fill="rgba(245,185,99,0.13)" stroke="#f5b963" strokeWidth="1.5" />
        <text x="34" y="144" fill="#ffd99e" fontSize="11" fontFamily="monospace">GitHub Secrets 密码保险箱</text>
        <text x="34" y="172" fill="#ffffff" fontSize="15" fontWeight="700">存：SSH 私钥（钥匙）</text>
        <text x="34" y="198" fill="#c6cbd6" fontSize="12.5">+ 各类 API Key 敏感配置</text>

        <rect x="276" y="136" width="130" height="64" fill="rgba(0,127,255,0.18)" stroke="#4589ff" />
        <text x="341" y="164" textAnchor="middle" fill="#c2deff" fontSize="13.5" fontWeight="700">SSH 加密通道</text>
        <text x="341" y="185" textAnchor="middle" fill="#c6cbd6" fontSize="11.5">远程传文件 + 重启</text>
        <line x1="252" y1="168" x2="276" y2="168" stroke="#f5b963" strokeWidth="2" />
        <line x1="406" y1="168" x2="432" y2="168" stroke="#f5b963" strokeWidth="2" markerEnd="url(#a7-g)" />

        <rect x="436" y="34" width="186" height="184" fill="rgba(0,127,255,0.13)" stroke="#4589ff" strokeWidth="1.5" />
        <text x="452" y="62" fill="#93c5ff" fontSize="11" fontFamily="monospace">腾讯云服务器</text>
        <text x="452" y="90" fill="#ffffff" fontSize="16" fontWeight="700">24h 在线主机</text>

        <rect x="452" y="110" width="154" height="58" fill="rgba(245,185,99,0.13)" stroke="#f5b963" />
        <text x="464" y="135" fill="#ffd99e" fontSize="13.5" fontWeight="700">装：SSH 公钥（门锁）</text>
        <text x="464" y="156" fill="#c6cbd6" fontSize="12">钥匙对上自动放行</text>

        <text x="452" y="198" fill="#93c5ff" fontSize="13" fontWeight="600">→ 接收新网页立即生效</text>
      </svg>
    </div>
  )
}

function EndToEndPipelineDiagram() {
  return (
    <div className="ed-diagram-box">
      <div className="ed-diagram-caption">
        <span>FIG. 08 · 2-MINUTE FULL LOOP</span>
        <span>人只管第 1 步提需求 · 第 2–5 步全自动接力上线</span>
      </div>
      <svg className="ed-svg" viewBox="0 0 960 126" role="img" aria-label="五步自动接力全流程图">
        <defs>
          <marker id="a8-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="#4589ff" />
          </marker>
        </defs>

        <line x1="214" y1="16" x2="940" y2="16" stroke="#4589ff" strokeWidth="1.2" />
        <text x="577" y="12" textAnchor="middle" fill="#93c5ff" fontSize="10.5" fontFamily="monospace">
          AUTO PIPELINE · 第 2–5 步后台全自动完成（零人工登服务器）
        </text>

        <rect x="16" y="28" width="166" height="82" fill="rgba(245,185,99,0.14)" stroke="#f5b963" strokeWidth="1.4" />
        <text x="28" y="52" fill="#ffd99e" fontSize="11" fontFamily="monospace">01 人提需求</text>
        <text x="28" y="78" fill="#ffffff" fontSize="14.5" fontWeight="700">本地 Vibe Coding</text>
        <text x="28" y="98" fill="#c6cbd6" fontSize="11.5">AI 改代码 + 本地自检</text>

        <line x1="182" y1="69" x2="208" y2="69" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a8-b)" />

        <rect x="212" y="28" width="166" height="82" fill="rgba(0,127,255,0.13)" stroke="#4589ff" />
        <text x="224" y="52" fill="#93c5ff" fontSize="11" fontFamily="monospace">02 本机通行证</text>
        <text x="224" y="78" fill="#ffffff" fontSize="14.5" fontWeight="700">自动 push 到 main</text>
        <text x="224" y="98" fill="#c6cbd6" fontSize="11.5">进入正式版主分支</text>

        <line x1="378" y1="69" x2="404" y2="69" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a8-b)" />

        <rect x="408" y="28" width="166" height="82" fill="rgba(0,127,255,0.13)" stroke="#4589ff" />
        <text x="420" y="52" fill="#93c5ff" fontSize="11" fontFamily="monospace">03 GitHub Actions</text>
        <text x="420" y="78" fill="#ffffff" fontSize="14.5" fontWeight="700">云端自动打包</text>
        <text x="420" y="98" fill="#c6cbd6" fontSize="11.5">编译静态网页产物</text>

        <line x1="574" y1="69" x2="600" y2="69" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a8-b)" />

        <rect x="604" y="28" width="166" height="82" fill="rgba(0,127,255,0.13)" stroke="#4589ff" />
        <text x="616" y="52" fill="#93c5ff" fontSize="11" fontFamily="monospace">04 Secrets + SSH</text>
        <text x="616" y="78" fill="#ffffff" fontSize="14.5" fontWeight="700">加密增量同步</text>
        <text x="616" y="98" fill="#c6cbd6" fontSize="11.5">取私钥连腾讯云传文件</text>

        <line x1="770" y1="69" x2="796" y2="69" stroke="#4589ff" strokeWidth="2" markerEnd="url(#a8-b)" />

        <rect x="800" y="28" width="144" height="82" fill="rgba(0,127,255,0.24)" stroke="#93c5ff" strokeWidth="1.5" />
        <text x="812" y="52" fill="#ffd99e" fontSize="11" fontFamily="monospace">05 LIVE</text>
        <text x="812" y="78" fill="#ffffff" fontSize="14.5" fontWeight="700">上线 &amp; 健康自检</text>
        <text x="812" y="98" fill="#c2deff" fontSize="11.5">打开网址即最新版</text>
      </svg>
    </div>
  )
}

const NAV_ITEMS = [
  { id: 'cover', label: '封面' },
  { id: 'ch-01', label: '01' },
  { id: 'ch-02', label: '02' },
  { id: 'ch-03', label: '03' },
  { id: 'ch-04', label: '04' },
  { id: 'ch-05', label: '05' },
  { id: 'ch-06', label: '06' },
  { id: 'ch-07', label: '07' },
  { id: 'ch-08', label: '08' },
  { id: 'ch-09', label: '09' },
]

export default function AutoDeployDeck() {
  const [activeId, setActiveId] = useState('cover')
  const [scrollPct, setScrollPct] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)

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
    const onScroll = () => {
      const doc = document.documentElement
      const max = doc.scrollHeight - doc.clientHeight
      setScrollPct(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const elements = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(Boolean)
    if (!elements.length) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target?.id) setActiveId(visible[0].target.id)
      },
      { rootMargin: '-18% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] },
    )
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="ed-longform">
      <GlobalBackground />

      <header className="ed-topbar">
        <div className="ed-topbar-brand">
          <span className="ed-issue-tag">EDITORIAL LONGFORM</span>
        </div>

        <nav className="ed-jump-nav" aria-label="章节导航">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`ed-jump-link ${activeId === item.id ? 'is-active' : ''}`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <button type="button" className="ed-fs-btn" onClick={toggleFullscreen}>
          {isFullscreen ? '退出全屏' : '全屏演示'}
        </button>

        <div className="ed-scroll-progress" style={{ width: `${scrollPct}%` }} aria-hidden="true" />
      </header>

      <main className="ed-container">
        {/* ==================== COVER ==================== */}
        <section className="ed-cover-section" id="cover">
          <div className="ed-cover-card">
            <div className="ed-cover-head">
              <span className="ed-cover-pill">COVER · 实战开发经验分享</span>
              <span>VIBE CODING · GITHUB · CLOUD AUTO-DEPLOY</span>
            </div>

            <div className="ed-cover-center">
              <div className="ed-cover-route">LOCAL VIBE CODING  ──▶  GITHUB (main)  ──▶  CLOUD SERVER</div>
              <h1 className="ed-cover-h1">
                AI 时代的独立开发闭环
                <span>
                  从本地 Vibe Coding 到<wbr />
                  <em className="ed-nowrap" style={{ fontStyle: 'normal' }}>自动部署上线</em>
                </span>
              </h1>
              <p className="ed-cover-lead">
                结合近期实战经验，讲清「本地写代码 → 代码库 → 云服务器」如何自动联动，实现换 AI 工具即拿即用、改完功能自动发布。
              </p>
            </div>

            <div className="ed-cover-toc">
              <div className="ed-toc-col is-gold">
                <small>PART I · 认知与全景 (01–03)</small>
                <strong>人的指挥逻辑、网站四件套与两段联动</strong>
              </div>
              <div className="ed-toc-col">
                <small>PART II · 关键机制拆解 (04–07)</small>
                <strong>跨工具同步、免密推送、main、Actions 与 SSH</strong>
              </div>
              <div className="ed-toc-col">
                <small>PART III · 全链路闭环 (08–09)</small>
                <strong>后台 2 分钟五步自动接力与总结</strong>
              </div>
            </div>
          </div>

          <div className="ed-cover-divider">CHAPTERS 01 — 09 · 正文拆解</div>
        </section>

        {/* ==================== CHAPTER 01 ==================== */}
        <section className="ed-chapter" id="ch-01">
          <header className="ed-ch-header">
            <div className="ed-ch-num">01</div>
            <div>
              <span className="ed-ch-kicker">OPENING · 开场认知</span>
              <h2 className="ed-ch-title">可以不懂手敲代码，但必须懂运转逻辑</h2>
              <p className="ed-ch-summary">AI 让写代码越来越容易，但把系统串起来靠人的指挥。</p>
            </div>
          </header>

          <div className="ed-split">
            <div className="ed-cards-stack">
              <article className="ed-kcard is-gold">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">AI 是强工具，人是总指挥</h3>
                  <span className="ed-pill is-gold">核心前提</span>
                </div>
                <ul className="ed-points">
                  <li>
                    <strong>AI 负责写代码</strong>：你把需求说清，代码实现会越来越简单。
                  </li>
                  <li>
                    <strong>人负责定逻辑</strong>：<span className="hl-gold">代码存哪、工具怎么换、怎么自动上线</span>，必须由人搭好。
                  </li>
                </ul>
              </article>

              <article className="ed-kcard">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">今天要讲透的两段自动接力</h3>
                  <span className="ed-pill">实战主线</span>
                </div>
                <ul className="ed-points">
                  <li>
                    <strong>第一段</strong>：本地写完的代码，怎么 <span className="hl">自动推到 GitHub</span>？
                  </li>
                  <li>
                    <strong>第二段</strong>：进了 GitHub 后，怎么 <span className="hl">自动部署到云服务器</span>？
                  </li>
                </ul>
              </article>
            </div>
            <CommanderDiagram />
          </div>

          <div className="ed-keyline is-gold">
            <span className="ed-keyline-tag">重点记住</span>
            <p>不会写代码没关系；搞懂「本地 → 代码库 → 服务器」的联动逻辑，才能真正指挥 AI 交付产品。</p>
          </div>
        </section>

        {/* ==================== CHAPTER 02 ==================== */}
        <section className="ed-chapter" id="ch-02">
          <header className="ed-ch-header">
            <div className="ed-ch-num">02</div>
            <div>
              <span className="ed-ch-kicker">FOUNDATION · 网站四件套</span>
              <h2 className="ed-ch-title">跑通一个公开能用的网页，有哪 4 个必备部分？</h2>
              <p className="ed-ch-summary">本地 HTML 只是单机文件；凑齐四块拼图，别人才能随时访问。</p>
            </div>
          </header>

          <FourPiecesDiagram />

          <div className="ed-cards-grid-4">
            <article className="ed-kcard">
              <div className="ed-kcard-top">
                <h3 className="ed-kcard-title">1. Vibe Coding</h3>
                <span className="ed-pill">最简单</span>
              </div>
              <ul className="ed-points">
                <li>用 AI 写代码，目前最容易的一步。</li>
                <li>平时用 WorkBuddy 做页面/小工具就是这一步。</li>
              </ul>
            </article>

            <article className="ed-kcard">
              <div className="ed-kcard-top">
                <h3 className="ed-kcard-title">2. GitHub 代码库</h3>
                <span className="ed-pill">云端源文件</span>
              </div>
              <ul className="ed-points">
                <li>独立做项目必用，替代平台自带云。</li>
                <li><span className="hl">免费、不占空间、跨设备跨工具编辑</span>。</li>
              </ul>
            </article>

            <article className="ed-kcard is-gold">
              <div className="ed-kcard-top">
                <h3 className="ed-kcard-title">3. 云服务器</h3>
                <span className="ed-pill is-gold">约 99 元/年</span>
              </div>
              <ul className="ed-points">
                <li>本质是一台 <span className="hl-gold">24 小时开机的远程电脑</span>。</li>
                <li>网页放上去，所有人才能随时访问，一劳永逸。</li>
              </ul>
            </article>

            <article className="ed-kcard">
              <div className="ed-kcard-top">
                <h3 className="ed-kcard-title">4. 域名</h3>
                <span className="ed-pill is-muted">下期展开</span>
              </div>
              <ul className="ed-points">
                <li>网站的外部访问入口。</li>
                <li>1 个主域名可拆出 <span className="hl">多个独立子域名</span> 复用。</li>
              </ul>
            </article>
          </div>
        </section>

        {/* ==================== CHAPTER 03 ==================== */}
        <section className="ed-chapter" id="ch-03">
          <header className="ed-ch-header">
            <div className="ed-ch-num">03</div>
            <div>
              <span className="ed-ch-kicker">CORE PROBLEM · 核心问题</span>
              <h2 className="ed-ch-title">脱离平台云之后，三者怎么自动联动？</h2>
              <p className="ed-ch-summary">拥有自己的代码库和服务器后，不能靠“手动传文件”更新。</p>
            </div>
          </header>

          <div className="ed-split">
            <div className="ed-cards-stack">
              <article className="ed-kcard">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">平台云 vs 独立阵地</h3>
                  <span className="ed-pill is-muted">为什么要独立</span>
                </div>
                <ul className="ed-points">
                  <li>
                    <strong>WorkBuddy 等平台</strong>：默认托管在平台云，试手快但受限于平台。
                  </li>
                  <li>
                    <strong>自己做长期项目</strong>：必须掌握 <span className="hl">自己的代码库 + 自己的服务器</span>。
                  </li>
                </ul>
              </article>

              <article className="ed-kcard is-gold">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">要解决的痛点：改完即上线</h3>
                  <span className="ed-pill is-gold">拒绝手工搬运</span>
                </div>
                <ul className="ed-points">
                  <li>
                    <strong>联动 ①</strong>：本地改完代码 → <span className="hl">自动推送进 GitHub</span>。
                  </li>
                  <li>
                    <strong>联动 ②</strong>：GitHub 收到更新 → <span className="hl-gold">自动部署到云服务器</span>。
                  </li>
                </ul>
              </article>
            </div>
            <RelayComparisonDiagram />
          </div>
        </section>

        {/* ==================== CHAPTER 04 ==================== */}
        <section className="ed-chapter" id="ch-04">
          <header className="ed-ch-header">
            <div className="ed-ch-num">04</div>
            <div>
              <span className="ed-ch-kicker">MULTI-AGENT · 跨工具红利</span>
              <h2 className="ed-ch-title">有了 GitHub，为什么 AI 工具能随便换？</h2>
              <p className="ed-ch-summary">之前多用 Codex，现在多用 Antigravity——换工具零断档。</p>
            </div>
          </header>

          <div className="ed-split">
            <div className="ed-cards-stack">
              <article className="ed-kcard">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">即拿即用：共用目录 + 仓库规则</h3>
                  <span className="ed-pill">不用重新教</span>
                </div>
                <ul className="ed-points">
                  <li>所有 AI 打开的都是电脑里 <span className="hl">同一个本地项目文件夹</span>。</li>
                  <li>仓库内自带项目规则文件（写明规范与自动上线），新 AI 一读就懂。</li>
                </ul>
              </article>

              <article className="ed-kcard is-gold">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">同步修改：GitHub 是唯一标准</h3>
                  <span className="ed-pill is-gold">跨设备对齐</span>
                </div>
                <ul className="ed-points">
                  <li>A 工具改完 <code>push</code> 上去，换 B 工具或换电脑 <code>pull</code> 下来接着改。</li>
                  <li>源文件沉淀在 GitHub，<span className="hl-gold">永远不被单一 AI 软件绑死</span>。</li>
                </ul>
              </article>
            </div>
            <MultiToolSyncDiagram />
          </div>

          <div className="ed-keyline">
            <span className="ed-keyline-tag">重点记住</span>
            <p>AI 工具只是随时可换的“施工队”，GitHub 仓库才是永远属于你的“源文件总账本”。</p>
          </div>
        </section>

        {/* ==================== CHAPTER 05 ==================== */}
        <section className="ed-chapter" id="ch-05">
          <header className="ed-ch-header">
            <div className="ed-ch-num">05</div>
            <div>
              <span className="ed-ch-kicker">LINK 01 · 本地 → GitHub</span>
              <h2 className="ed-ch-title">第一段联动：电脑怎么自动推送？main 是什么？</h2>
              <p className="ed-ch-summary">本机办一次免密通行证，推入 main 分支就是按下发布键。</p>
            </div>
          </header>

          <div className="ed-split">
            <div className="ed-cards-stack">
              <article className="ed-kcard">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">① 电脑怎么免密自动推送？</h3>
                  <span className="ed-pill">本机通行证 Token</span>
                </div>
                <ul className="ed-points">
                  <li>电脑提前登录授权过一次 GitHub，本地存好了 <span className="hl">访问凭证</span>。</li>
                  <li>AI 没有特殊权限，只是替你在后台执行了 <code>commit</code> + <code>push</code>。</li>
                </ul>
              </article>

              <article className="ed-kcard is-gold">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">② main 是什么？</h3>
                  <span className="ed-pill is-gold">正式版发令枪</span>
                </div>
                <ul className="ed-points">
                  <li>仓库可建草稿分支做测试；<span className="hl-gold">main 是最核心的“正式版主分支”</span>。</li>
                  <li>约定规则：<strong>只要代码推进 <code>main</code>，就代表定稿并立即触发上线。</strong></li>
                </ul>
              </article>
            </div>
            <LocalToGithubDiagram />
          </div>

          <div className="ed-keyline is-gold">
            <span className="ed-keyline-tag">重点记住</span>
            <p>一次本地授权 = 自动推送免输密码；推进 main 主分支 = 正式拍板触发自动部署。</p>
          </div>
        </section>

        {/* ==================== CHAPTER 06 ==================== */}
        <section className="ed-chapter" id="ch-06">
          <header className="ed-ch-header">
            <div className="ed-ch-num">06</div>
            <div>
              <span className="ed-ch-kicker">LINK 02-A · GitHub 云端打包</span>
              <h2 className="ed-ch-title">第二段联动 ①：谁在后台盯着 main 并自动打包？</h2>
              <p className="ed-ch-summary">靠 GitHub Actions —— 写在仓库里的 24 小时免费流水线。</p>
            </div>
          </header>

          <div className="ed-split">
            <div className="ed-cards-stack">
              <article className="ed-kcard">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">GitHub Actions 自动触发</h3>
                  <span className="ed-pill">24h 值班机器人</span>
                </div>
                <ul className="ed-points">
                  <li>在仓库放一份部署剧本（<code>workflow.yml</code>），全天候盯住 <code>main</code>。</li>
                  <li>一旦 <code>main</code> 有新代码进入，立刻 <span className="hl">免费拉起云端临时电脑</span> 开工。</li>
                </ul>
              </article>

              <article className="ed-kcard is-gold">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">先在云端打包好，再送服务器</h3>
                  <span className="ed-pill is-gold">保护小服务器</span>
                </div>
                <ul className="ed-points">
                  <li>编译打包网页最吃内存，全部交给 GitHub 云端机器做完。</li>
                  <li><span className="hl-gold">不占 99 元云服务器性能</span>，入门级小主机也能长期稳定运行。</li>
                </ul>
              </article>
            </div>
            <ActionsPipelineDiagram />
          </div>
        </section>

        {/* ==================== CHAPTER 07 ==================== */}
        <section className="ed-chapter" id="ch-07">
          <header className="ed-ch-header">
            <div className="ed-ch-num">07</div>
            <div>
              <span className="ed-ch-kicker">LINK 02-B · 远程投递与安全</span>
              <h2 className="ed-ch-title">第二段联动 ②：SSH 是什么？怎么安全进服务器？</h2>
              <p className="ed-ch-summary">服务器装“公钥门锁”，GitHub 保险箱存“私钥钥匙”，代码零密码。</p>
            </div>
          </header>

          <div className="ed-split">
            <div className="ed-cards-stack">
              <article className="ed-kcard">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">SSH = 加密远程遥控通道</h3>
                  <span className="ed-pill">服务器门禁</span>
                </div>
                <ul className="ed-points">
                  <li>GitHub 要把打包好的网页传进腾讯云并刷新服务，走的就是 <span className="hl">SSH</span>。</li>
                  <li>采用配对的<strong>「公钥（门锁）+ 私钥（钥匙）」</strong>验证身份。</li>
                </ul>
              </article>

              <article className="ed-kcard is-gold">
                <div className="ed-kcard-top">
                  <h3 className="ed-kcard-title">Secrets = GitHub 密码保险箱</h3>
                  <span className="ed-pill is-gold">安全红线</span>
                </div>
                <ul className="ed-points">
                  <li><strong>门锁（公钥）</strong>装在腾讯云上；<strong>钥匙（私钥）和 API Key</strong> 锁进 <span className="hl-gold">Secrets</span>。</li>
                  <li><strong>代码文件里不写任何密码</strong>——即使仓库公开分享，别人也进不了服务器。</li>
                </ul>
              </article>
            </div>
            <SshSecurityDiagram />
          </div>

          <div className="ed-keyline is-gold">
            <span className="ed-keyline-tag">安全底线</span>
            <p>代码归代码，钥匙归 Secrets 保险箱；SSH 让 GitHub Actions 能自动且安全地更新你的云服务器。</p>
          </div>
        </section>

        {/* ==================== CHAPTER 08 ==================== */}
        <section className="ed-chapter" id="ch-08">
          <header className="ed-ch-header">
            <div className="ed-ch-num">08</div>
            <div>
              <span className="ed-ch-kicker">FULL PIPELINE · 全流程串讲</span>
              <h2 className="ed-ch-title">串成一条线：本地改一句话，后台 2 分钟发生了什么？</h2>
              <p className="ed-ch-summary">人只做第 1 步提需求，后面 4 步后台全自动接力跑完。</p>
            </div>
          </header>

          <EndToEndPipelineDiagram />

          <div className="ed-steps-row">
            <article className="ed-step-card is-human">
              <span className="ed-step-badge">STEP 01 · 人工指挥</span>
              <h4>本地 Vibe Coding</h4>
              <p>跟 AI 提修改需求，AI 改好本地代码并自检。</p>
            </article>
            <article className="ed-step-card">
              <span className="ed-step-badge">STEP 02 · 自动推送</span>
              <h4>推入 main 主分支</h4>
              <p>凭本机授权通行证自动执行 <code>push</code>。</p>
            </article>
            <article className="ed-step-card">
              <span className="ed-step-badge">STEP 03 · 云端打包</span>
              <h4>触发 Actions</h4>
              <p>GitHub 监测变更，拉起云端机器编译网页。</p>
            </article>
            <article className="ed-step-card">
              <span className="ed-step-badge">STEP 04 · 远程投递</span>
              <h4>SSH 加密同步</h4>
              <p>从 Secrets 取私钥连上腾讯云增量传文件。</p>
            </article>
            <article className="ed-step-card">
              <span className="ed-step-badge">STEP 05 · 自动验收</span>
              <h4>上线 &amp; 健康检查</h4>
              <p>服务刷新并自检通过，打开网址即最新版。</p>
            </article>
          </div>
        </section>

        {/* ==================== CHAPTER 09 ==================== */}
        <section className="ed-chapter" id="ch-09">
          <header className="ed-ch-header">
            <div className="ed-ch-num">09</div>
            <div>
              <span className="ed-ch-kicker">CLOSING · 总结与预告</span>
              <h2 className="ed-ch-title">AI 负责把代码写好，你负责把这套逻辑搭好</h2>
              <p className="ed-ch-summary">搭通一次三端自动闭环，工具随便换、改完即上线。</p>
            </div>
          </header>

          <div className="ed-cards-grid-3">
            <article className="ed-kcard">
              <div className="ed-kcard-top">
                <h3 className="ed-kcard-title">独立阵地成本极低</h3>
                <span className="ed-pill">四件套</span>
              </div>
              <ul className="ed-points">
                <li>本地 AI + 免费 GitHub + <span className="hl-gold">99 元/年服务器</span> + 域名。</li>
                <li>脱离平台云限制，拥有 24h 在线的独立产品。</li>
              </ul>
            </article>

            <article className="ed-kcard">
              <div className="ed-kcard-top">
                <h3 className="ed-kcard-title">AI 工具随时可换</h3>
                <span className="ed-pill">资产归自己</span>
              </div>
              <ul className="ed-points">
                <li>从 WorkBuddy、Codex 到 Antigravity 自由切换。</li>
                <li>源文件与规则都在 GitHub，<span className="hl">新工具永远即拿即用</span>。</li>
              </ul>
            </article>

            <article className="ed-kcard is-gold">
              <div className="ed-kcard-top">
                <h3 className="ed-kcard-title">下期分享预告</h3>
                <span className="ed-pill is-gold">NEXT</span>
              </div>
              <ul className="ed-points">
                <li><strong>域名解析实战</strong>：怎么把域名指向这台云服务器？</li>
                <li><strong>子域名复用</strong>：1 个主域名拆出多个独立子域名。</li>
              </ul>
            </article>
          </div>

          <div className="ed-keyline is-gold">
            <span className="ed-keyline-tag">收尾总结</span>
            <p>写代码会越来越简单；懂「本机免密推送 + main + GitHub Actions + SSH」这套联动逻辑，才是一劳永逸的指挥力。</p>
          </div>
        </section>
      </main>
    </div>
  )
}

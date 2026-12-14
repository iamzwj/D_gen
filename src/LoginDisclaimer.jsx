const sections = [
  {
    "title": "数据安全与使用范围",
    "content": "公测期间，请优先使用公开资料、虚构样例或经公司批准的脱敏素材。请勿上传公司机密、未公开的经营数据、客户或员工个人信息、账号凭据，以及其他未经授权的资料。涉及内部业务数据的场景，请遵循公司的信息安全和数据管理要求。任何内容产出都属个人行为，与本平台无关。"
  },
  {
    "title": "生成内容的使用",
    "content": "AI 生成结果可能存在事实错误、遗漏或不符合品牌规范的情况。对外发布或用于业务决策前，请核实内容、确认素材授权，并按公司流程完成必要审核。"
  },
  {
    "title": "后续部署计划",
    "content": "后续计划将 D-GEN 部署到公司服务器。部署进度和可使用的数据范围以公司正式通知为准。"
  }
]

export default function LoginDisclaimer() {
  return <div className="auth-disclaimer" id="login-disclaimer" tabIndex={0} role="region" aria-label="免责声明">
    {sections.map(({ title, content }) => (
      <section key={title}><h3>{title}</h3><p>{content}</p></section>
    ))}
    <p><strong>使用本工具时默认同意本声明。</strong></p>
  </div>
}

import { useRef } from 'react'
import { isSuperAdmin } from '../shared/adminAccount.js'
import PleaseDayAvatarStudio from './PleaseDayAvatarStudio.jsx'
import QrBatchStudio from './QrBatchStudio.jsx'
import PulinReport from './PulinReport.jsx'
import PulinRecruitPoster from './PulinRecruitPoster.jsx'
import YanxuanXhsStudio from './YanxuanXhsStudio.jsx'
import PulinAnnualMemory from './PulinAnnualMemory.jsx'
import WechatHongbaoStudio from './WechatHongbaoStudio.jsx'

export default function MoreTools({ reportThreads, tool, user, onLogin, onUserUpdate, conversation, onSave }) {
  const taskId = useRef(conversation?.id || crypto.randomUUID())
  if (tool === 'wechat-hongbao') return <WechatHongbaoStudio user={user} onLogin={onLogin} onUserUpdate={onUserUpdate}/>
  if (tool === 'pulin-annual-memory') return <PulinAnnualMemory user={user} onLogin={onLogin} onUserUpdate={onUserUpdate}/>
  if (tool === 'pulin-recruit') return isSuperAdmin(user) ? <PulinRecruitPoster user={user} onLogin={onLogin} onUserUpdate={onUserUpdate}/> : null
  if (tool === 'yanxuan-xhs') return <YanxuanXhsStudio user={user} onLogin={onLogin} onUserUpdate={onUserUpdate}/>
  if (['pulin-report', 'uniform-photo'].includes(tool)) return <PulinReport reportThreads={reportThreads} portraitOnly={tool === 'uniform-photo'} user={user} onLogin={onLogin} taskId={taskId.current} onSave={onSave}/>
  return tool === 'qr' ? <QrBatchStudio/> : <PleaseDayAvatarStudio/>
}

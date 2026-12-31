import fs from 'node:fs'
import path from 'node:path'

export function installBatchDeletion(app, {requireAdmin, getTasks, assetsDir, save}) {
  app.delete('/api/waterfall/tasks/:id/permanent', requireAdmin, async (req, res, next) => {
    const find = () => getTasks().find(t => t.id === req.params.id && t.userId === req.user.id && t.surface !== 'conversation')
    try {
      const original = find()
      if (!original) return res.status(404).json({error:'任务不存在或已删除'})
      const prefix = original.id + '-'
      const files = (await fs.promises.readdir(assetsDir)).filter(name => name.startsWith(prefix))
      // Recheck after the asynchronous directory scan. No await between validation and commit.
      const task = find()
      if (!task) return res.status(404).json({error:'任务已删除'})
      if (task !== original || !['succeeded','partial','failed','cancelled','timeout'].includes(task.status) ||
          task.slots?.some(s => s.status === 'running' || ['queued','running'].includes(s.logoRepairStatus))) {
        return res.status(409).json({error:'任务正在更新，请稍后再删除'})
      }
      const tasks = getTasks()
      const index = tasks.indexOf(task)
      if (tasks.some(other => other !== task && (other.id.startsWith(prefix) ||
          other.referenceImages?.some(url => typeof url === 'string' && url.includes('/waterfall/assets/' + prefix))))) {
        return res.status(409).json({error:'其他任务仍在使用这些图片，暂时无法删除'})
      }
      for (const name of files) fs.unlinkSync(path.join(assetsDir, name))
      tasks.splice(index, 1)
      try { save() } catch (error) { tasks.splice(index, 0, task); throw error }
      res.json({deleted:true})
    } catch (error) { next(error) }
  })
}

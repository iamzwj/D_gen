import { compressImageForUpload } from './imageUpload.js'

const readFile = file => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = reject
  reader.readAsDataURL(file)
})

export async function filmUpload(request, projectId, file, kind) {
  const prepared = kind === 'image' ? await compressImageForUpload(file) : file
  return request('/' + projectId + '/upload', { kind, name: prepared.name || file.name, data: await readFile(prepared) })
}

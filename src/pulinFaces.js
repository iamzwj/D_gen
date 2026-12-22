import {nets, tf, detectAllFaces, SsdMobilenetv1Options, euclideanDistance} from '@vladmandic/face-api'
import detector from '@vladmandic/face-api/model/ssd_mobilenetv1_model.bin?url'
import landmarks from '@vladmandic/face-api/model/face_landmark_68_model.bin?url'
import recognition from '@vladmandic/face-api/model/face_recognition_model.bin?url'
import detSpec from '@vladmandic/face-api/model/ssd_mobilenetv1_model-weights_manifest.json'
import markSpec from '@vladmandic/face-api/model/face_landmark_68_model-weights_manifest.json'
import recSpec from '@vladmandic/face-api/model/face_recognition_model-weights_manifest.json'
import {checkMatches,mergeTeamFaces} from './pulinTeam.js'

let ready
async function load(net, url, spec) {
  if (net.isLoaded) return
  const response = await fetch(url)
  if (!response.ok) throw new Error('模型下载失败')
  net.loadFromWeightMap(tf.io.decodeWeights(await response.arrayBuffer(),spec[0].weights))
}
async function faces(image) {
  ready ??= tf.ready().then(()=>Promise.all([
    load(nets.ssdMobilenetv1,detector,detSpec),
    load(nets.faceLandmark68Net,landmarks,markSpec),
    load(nets.faceRecognitionNet,recognition,recSpec)
  ])).catch(()=>{ready=null;throw new Error('人物核对组件加载失败，请刷新重试')})
  await ready
  return detectAllFaces(image,new SsdMobilenetv1Options({minConfidence:.45})).withFaceLandmarks().withFaceDescriptors()
}
export async function portrait(image,index) {
  const found=await faces(image)
  if(found.length!==1) throw new Error('第'+(index+1)+'张照片需要一张清晰的单人正脸照')
  return found[0]
}
export function referenceLocator() {
  const prior=[]
  return async (image,index)=>{
    const face=await portrait(image,index)
    const duplicate=prior.findIndex(ref=>euclideanDistance(ref,face.descriptor)<.28)
    if(duplicate>=0) throw new Error('第'+(duplicate+1)+'和第'+(index+1)+'张照片疑似同一人，请检查后再生成')
    prior.push(face.descriptor)
    return face
  }
}
// Recompute from the saved originals on resume. Never persist or transmit descriptors.
export async function verifyTeam(image,sources,loadImage,area=false) {
  let output=await faces(image)
  if(area && sources.length>=4 && output.length<sources.length){
    const width=image.naturalWidth, height=image.naturalHeight
    const tile=document.createElement('canvas')
    tile.width=Math.ceil(width/2)
    tile.height=Math.ceil(height/2)
    const ctx=tile.getContext('2d')
    const map=(face,left)=>{
      const {box,score}=face.detection
      return {face,score,x:left+box.x+box.width/2,y:box.y+box.height/2,w:box.width,h:box.height}
    }
    const results=output.map(face=>map(face,0))
    for(const left of [0,Math.floor(width/4),width-tile.width]){
      ctx.clearRect(0,0,tile.width,tile.height)
      ctx.drawImage(image,-left,0)
      for(const face of await faces(tile)){
        const {box}=face.detection
        if(box.x>1 && box.x+box.width<tile.width-1) results.push(map(face,left))
      }
    }
    output=mergeTeamFaces(results).map(hit=>hit.face)
  }
  if(output.length!==sources.length) checkMatches(output.map(()=>[]),sources.length)
  const refs=[]
  for(const [i,src] of sources.entries()) refs.push((await portrait(await loadImage(src),i)).descriptor)
  checkMatches(output.map(face=>refs.map(ref=>euclideanDistance(ref,face.descriptor))),refs.length)
}

import { summarize, filterRows, tones, percent } from './domain.js'

const cues={
  动力:/动力|起步|加速|提速|马力|发动机|推背|有劲|没劲|肉了|爬坡/,
  价格:/价格|价钱|车价|性价比|降价|售价|优惠|贵|便宜|划算|落地价/,
  内饰:/内饰|中控|做工|用料|塑料感|仪表盘/,
  配置:/配置|天窗|倒车影像|导航|车机|定速巡航|雷达|蓝牙/,
  安全性:/安全|刹车|制动|气囊|碰撞|车身强度/,
  外观:/外观|颜值|造型|外形|车身线条|前脸|车尾|好看|漂亮|丑/,
  操控:/操控|转向|方向盘|指向|操纵|过弯|底盘/,
  油耗:/油耗|耗油|费油|省油|油老虎|百公里|油量/,
  空间:/空间|宽敞|拥挤|后备箱|行李箱|腿部|头部|后排|坐不下/,
  舒适性:/舒适|舒服|隔音|异响|噪[音声]|胎噪|风噪|座椅|颠簸|减震|悬挂|安静/
}
const matchedTopics=text=>Object.keys(cues).filter(name=>cues[name].test(text))
const negative=/不[太够]?(好|行|足|满意|舒适|舒服|够|大|喜欢|稳|省油|理想|灵敏|宽敞|划算)|没劲|无力|糟|烂|差|太肉|很肉|贵|拥挤|太小|偏小|局促|费油|油老虎|丑|颠簸|异响|吵|失灵|简陋|难看|迟钝|吐槽|失望/
const positive=/不错|不差|不贵|不高|好|漂亮|帅|很棒|满意|给力|充沛|强劲|有劲|充足|够用|宽敞|舒适|舒服|安静|省油|便宜|低廉|精准|灵敏|喜欢|稳定|优秀|丰富|很稳|划算|大气|精致/
function sentiment(topic,clause){
  const high=/很高|太高|偏高|有点高|较高|略高|比较高|高了|高$/.test(clause)
  const low=/很低|偏低|较低|低$/.test(clause)
  if(/不贵|不算贵|不费油|不高|并不差|没有异响/.test(clause)) return '正向'
  if(negative.test(clause)) return '负向'
  if(topic==='价格' && /性价比/.test(clause) && (high || low)) return high?'正向':'负向'
  if(['油耗','价格'].includes(topic) && (high || low)) return high?'负向':'正向'
  if(/噪|噪声/.test(clause) && /大|小/.test(clause)) return clause.includes('小')?'正向':'负向'
  if(positive.test(clause) || high || /空间.*大|加速.*快|动力.*强|提速.*快|动力.*足/.test(clause)) return '正向'
  if(low || /动力.*弱|动力.*肉|空间.*小|加速.*慢/.test(clause)) return '负向'
  return '中立'
}
export function classify(text){
  const views=new Map()
  for(const clause of text.split(/[，,。；;！？!?\n]|但是|不过|可惜|但|而且|却/)){
    for(const topic of matchedTopics(clause)){
      const tone=sentiment(topic,clause)
      if(!views.has(topic)||tone!=='中立') views.set(topic,tone)
    }
  }
  return Array.from(views,([topic,tone])=>({topic,tone}))
}

export function answer(question,rows){
  const names=matchedTopics(question)
  const tone=/负向|负面|差评|负评|不满|抱怨|缺点|吐槽|投诉|问题/.test(question)?'负向':
    /正向|正面|好评|优点|满意|表扬/.test(question)?'正向':question.includes('中立')?'中立':''
  const {count,groups,all,multi}=summarize(rows)
  if(/概况|总量|多少条评论|情感分布|总体/.test(question)&&!names.length)
    return {tool:'总体概况',text:'共 '+count+' 条评论，其中 '+multi+' 条涉及多个主题。共 '+all.总数+' 条观点，'+
      tones.map(t=>t+' '+all[t]+' 条（'+percent(all[t],all.总数)+'）').join('，')+'。'}
  if(!/哪|什么|如何|怎么|多[少数]|最|对比|比较|关注|排名|占比|比例|率|数量|反馈|原文|评价|案例|不满|负向|正向|好评|差评|优点|缺点|吐槽|投诉|举例|统计|[?？]/.test(question)){
    const views=classify(question)
    if(views.length) return {tool:'浏览器主题识别',text:views.map(v=>v.topic+' · '+v.tone).join('，')}
    return {text:'可以问我哪个主题最受关注、对比两个主题的负向率，或粘贴一条车评。'}
  }
  const rate=tone && /率|占比|比例/.test(question)
  const metric=tone?tone+(rate?'率':'观点数'):'观点数'
  const score=g=>rate?g[tone]/g.总数:tone?g[tone]:g.总数
  const order=/最少|最低/.test(question)?1:-1
  const ranked=groups.filter(g=>g.总数 && (!names.length||names.includes(g.name))).sort((a,b)=>order*(score(a)-score(b)))
  if(!ranked.length) return {text:'所选数据中没有匹配的主题。'}
  const selected=names.length?ranked:ranked.slice(0,3)
  const facts=selected.map(g=>[g.name,g.总数,...tones.map(t=>g[t]+'（'+percent(g[t],g.总数)+'）')])
  const evidence=/不满|反馈|原文|案例|举例|吐槽|抱怨|投诉|缺点|优点/.test(question)
  const refs=evidence?selected.flatMap(g=>filterRows(rows,g.name,tone).filter(r=>!r.text.startsWith('[已隐藏')).slice(0,Math.ceil(4/selected.length))):[]
  const comparison=selected.map(g=>g.name+'的'+metric+'为'+(rate?percent(g[tone],g.总数):score(g)+' 条')).join('，')
  let text=comparison+'。'
  if(evidence) text+=refs.length?'例如，“'+refs[0].text.slice(0,130)+(refs[0].text.length>130?'…':'')+'”':'没有可展示的匹配原文。'
  return {tool:evidence?'检索原文':'统计排行',text,tone,facts,refs}
}

let data
export async function browserApi(url,body,signal){
  signal?.throwIfAborted()
  switch(url){
    case 'data': {
      const res=await fetch('./reviews.json')
      if(!res.ok) throw new Error('公开数据加载失败')
      data=await res.json()
      return data
    }
    case 'examples': {
      const pool=data.sample.filter(r=>!r.text.startsWith('[已隐藏'))
      const start=Math.floor(Math.random()*pool.length)
      return [0,1,2].map(i=>pool[(start+i)%pool.length].text)
    }
    case 'analyze':
      return {id:crypto.randomUUID().slice(0,12),text:body.text,views:classify(body.text)}
    case 'agent': {
      const rows=body.source==='live'?body.live:data[body.source]
      return new Response(JSON.stringify(answer(body.question,rows))+'\n').body
    }
    default: throw new Error('未知操作')
  }
}

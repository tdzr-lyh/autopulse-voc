import { insight } from './insights.js'

const cues={
  动力:/动力|起步|加速|提速|马力|发动机|推背|有劲|没劲|肉了|爬坡|烧机油|变速箱|跑不动/,
  价格:/价格|价钱|车价|性价比|降价|售价|优惠|贵|便宜|划算|落地价/,
  内饰:/内饰|中控|做工|用料|塑料感|仪表盘/,
  配置:/配置|天窗|倒车影像|导航|车机|定速巡航|雷达|蓝牙/,
  安全性:/安全|刹车|制动|气囊|碰撞|车身强度/,
  外观:/外观|颜值|造型|外形|车身线条|前脸|车尾|好看|漂亮|丑/,
  操控:/操控|转向|方向盘|指向|操纵|过弯|底盘/,
  油耗:/油耗|耗油|费油|省油|油老虎|百公里|油量|吃油|油费/,
  空间:/空间|宽敞|拥挤|后备箱|行李箱|腿部|头部|后排|坐不下/,
  舒适性:/舒适|舒服|隔音|异响|噪[音声]|胎噪|风噪|座椅|颠簸|减震|悬挂|安静|太吵|坐着|空调/
}
const matchedTopics=text=>Object.keys(cues).filter(name=>cues[name].test(text))
const negative=/不[太够]?(好|行|足|满意|舒适|舒服|够|大|喜欢|稳|省油|理想|灵敏|宽敞|划算)|没劲|无力|糟|烂|差|太肉|很肉|贵|拥挤|太小|偏小|局促|费油|油老虎|丑|颠簸|异响|吵|失灵|简陋|难看|迟钝|吐槽|失望/
const positive=/不错|不差|不贵|不高|好|漂亮|帅|很棒|满意|给力|充沛|强劲|有劲|充足|够用|宽敞|舒适|舒服|安静|省油|便宜|低廉|精准|灵敏|喜欢|稳定|优秀|丰富|很稳|划算|大气|精致/
function sentiment(topic,clause){
  const high=/很高|太高|偏高|有点高|较高|略高|比较高|高了|高$/.test(clause)
  const low=/很低|偏低|较低|低$/.test(clause)
  if(/不贵|不算贵|不费油|不高|并不差|没有异响/.test(clause)) return '正向'
  if(topic==='动力' && /起步.{0,3}肉|提速慢|跑不动|有点肉|动力.{0,3}弱/.test(clause)) return '负向'
  if(negative.test(clause)) return '负向'
  if(topic==='价格' && /性价比/.test(clause) && (high || low)) return high?'正向':'负向'
  if(['油耗','价格'].includes(topic) && (high || low)) return high?'负向':'正向'
  if(/噪/.test(clause) && /大|小/.test(clause)) return clause.includes('小')?'正向':'负向'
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

export function answer(question,rows,previous){
  return insight(question,rows,previous,matchedTopics,classify)
}

async function cloudChat({question,history},signal) {
  const recent=[]
  let left=7500-question.length
  for(const turn of history.slice(-6).reverse()){
    left-=turn.q.length+turn.a.length
    if(left<0 || turn.a.length>3000) break
    recent.unshift(turn)
  }
  const response=await fetch('https://autopulse-voc-chat-tdzr.tdzr522lyh.chatgpt.site/api/chat',{
    method:'POST',headers:{'Content-Type':'application/json'},signal,
    credentials:'omit',referrerPolicy:'no-referrer',
    body:JSON.stringify({question,history:recent})
  })
  const encoder=new TextEncoder()
  const event=value=>encoder.encode(JSON.stringify(value)+'\n')
  if(!response.ok){
    const error=await response.json()
    return new Response(event({error:error.error})).body
  }
  let buffer='',done=false,answered=false
  return response.body.pipeThrough(new TextDecoderStream()).pipeThrough(new TransformStream({
    transform(chunk,controller){
      buffer+=chunk
      const lines=buffer.split('\n')
      buffer=lines.pop()
      for(const line of lines){
        if(!line.startsWith('data:')) continue
        const data=line.slice(5).trim()
        if(data==='[DONE]'){done=true;continue}
        const choice=JSON.parse(data).choices?.[0]
        if(choice?.delta?.content){
          answered=true
          controller.enqueue(event({text:choice.delta.content}))
        }
        if(choice?.finish_reason==='length') controller.enqueue(event({text:'\n\n本次回答已达上限，发送“继续”可接着聊。'}))
      }
    },
    flush(controller){
      if(!done || !answered) controller.enqueue(event({error:'回复未完成，请重新提问。'}))
    }
  }))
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
      if(body.mode==='chat') return cloudChat(body,signal)
      const rows=body.source==='live'?body.live:data[body.source]
      return new Response(JSON.stringify(answer(body.question,rows,body.context))+'\n').body
    }
    default: throw new Error('未知操作')
  }
}

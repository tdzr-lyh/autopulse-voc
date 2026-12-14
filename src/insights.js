import { filterRows, format, percent, summarize, tones } from './domain.js'

// 表达同一个细节的词归在一起。只统计原文确实命中的评论。
const details = {
  动力:['烧机油|机油消耗','变速箱|换挡|换档|顿挫','起步|加速|提速|超车|推背','发动机|引擎','油门|响应','爬坡|上坡'],
  价格:['优惠|降价|折扣','保养|维修|配件','性价比|划算','定价|售价|车价|落地价','贵|偏高|太高'],
  内饰:['用料|塑料|硬塑|材质|真皮','做工|缝隙|粗糙|装配','设计|造型|老气|过时','座椅|坐垫','中控|仪表','异味|气味'],
  配置:['导航|地图','中控|车机|屏幕','倒车|影像|雷达','天窗','音响|蓝牙','巡航|辅助驾驶'],
  安全性:['刹车|制动','气囊|安全带','碰撞|撞击','车身|钢板','召回'],
  外观:['车漆|漆面|漆薄','前脸|车头|中网','尾部|车尾|屁股','造型|设计|线条','车灯|大灯','轮毂'],
  操控:['转向|方向盘|指向','底盘|悬挂|悬架','四驱|越野','过弯|弯道|侧倾','刹车|制动'],
  油耗:['市区|市内|城市|堵车|拥堵','高速|长途','磨合|新车','百公里|个油','路况|开空调','费油|油耗高|油耗太高'],
  空间:['后排|第二排','后备箱|尾箱|行李箱','头部|顶头','腿部|伸腿','储物|收纳','前排|驾驶位'],
  舒适性:['隔音|噪音|噪声|胎噪|风噪|路噪|声音大|太吵','异响|吱吱','座椅|坐垫|腰托','空调|制冷|暖风','悬挂|减震|避震|颠簸|悬架','震动|振动|抖动']
}
const aspects = Object.entries(details).flatMap(([topic,groups])=>
  groups.map(group=>({topic,terms:group.split('|'),pattern:new RegExp(group)})))
const help='我可以从当前车评中找出好评和吐槽集中的地方。试试问“大家最不满意啥”，再问“给我几条原话”或“和油耗比呢”。'
const negative=/负向|负面|差评|负评|不满|不太满意|抱怨|缺点|吐槽|投诉|问题|不爽|不行|差在哪|差在哪里|最烂|不喜欢|槽点|诟病|劝退|挨骂|被骂|最差|痛点|拉胯|嫌弃|不靠谱|不咋|毛病|短板|不好|翻车|踩雷|糟心|讨厌|骂|反感|嫌贵|改进|改善|优化/
const positive=/正向|正面|好评|优点|满意|表扬|称赞|喜欢|认可|夸|赞|亮点|出色|最棒|口碑最好|更好|哪个好|谁好|优势|好在哪/
const detailRequest=/具体|为啥|为什么|原因|体现在哪|哪方面|哪些|说说|聊聊|讲讲|说了什么|说啥|看法|怎么想|评价一下|谈谈|怎么说|咋说|说了啥|怎么评价|反馈|原[文话]|举[个些]?例|例子|案例|证据|几[句话条个]|看看|展开|细说|分析一下|概括|总结|归纳|主要|集中在|槽点|痛点|优点|缺点|优缺点|改进|建议|咋样|怎么样|如何|咋回事/
const moreRequest=/再来|再举|再给|还有吗|还有呢|换一批|换几|更多|其他例子|再看/
const digits='零一二三四五六七八九十'
const number=token=>Number.isNaN(Number(token))?digits.indexOf(token):Number(token)
const proportion=g=>percent(g.负向,g.总数)
const describe=(g,tone)=>tone?g.name+'有 '+format(g[tone])+' 条'+tone+'观点，占 '+percent(g[tone],g.总数):g.name+'有 '+format(g.总数)+' 条观点'
const facts=groups=>groups.map(g=>[g.name,format(g.总数),...tones.map(t=>format(g[t])+'（'+percent(g[t],g.总数)+'）')])

function collectEvidence(rows,group,tone,term,seen,limit,more){
  const matches=filterRows(rows,group.name,tone).filter(r=>!r.text.startsWith('[已隐藏'))
  const relevant=term?matches.filter(r=>r.text.includes(term)):matches
  const candidates=relevant.filter(r=>!seen.has(r.id))
  const clusters=aspects.filter(a=>a.topic===group.name).map(a=>{
    const hits=relevant.filter(r=>a.pattern.test(r.text))
    const labels=a.terms.filter(t=>hits.some(r=>r.text.includes(t)))
    return {hits,label:labels.slice(0,2).join('、')+(labels.length>2?'等':'')}
  }).filter(c=>c.hits.length).sort((a,b)=>b.hits.length-a.hits.length)

  const snippets=[]
  const cue=tone==='负向'?/差|不够|太|偏|难|严重|不行|失望|不满|异响|烧机油|生锈|粗糙|糟|顿挫|问题|噪音大|受不了/:tone==='正向'?/不错|满意|好|给力|喜欢|舒适|优秀|漂亮|充沛/:null
  const score=row=>Math.abs(row.text.length-34)+40*(row.views.length-1)+
    (/[?？]/.test(row.text)?40:0)-(cue?.test(row.text)?24:0)-(row.text.includes(group.name)?10:0)
  const take=pool=>{
    const row=pool.filter(r=>!seen.has(r.id)).sort((a,b)=>score(a)-score(b))[0]
    if(row && snippets.length<limit){
      snippets.push({id:row.id,text:row.text})
      seen.add(row.id)
    }
  }
  if(!term) for(const c of clusters.slice(0,limit)) take(c.hits)
  while(snippets.length<limit && candidates.some(r=>!seen.has(r.id))) take(candidates)
  const subject=group.name+tone+'评论'
  let text=''
  if(!relevant.length) text=subject+'中没有可展示的'+(term?'“'+term+'”相关':'')+'原文。'
  else if(!snippets.length) text='这组匹配的原文已经展示完了。'
  else if(more) text=''
  else if(term) text=subject+'中有 '+relevant.length+' 条可见原文提到“'+term+'”。'
  else if(clusters.length) text='在 '+matches.length+' 条可见的'+subject+'里，'+clusters.slice(0,3)
    .map(c=>c.hits.length+' 条提到'+c.label).join('，')+'。一条评论可能提到多项。'
  if(snippets.length){
    const quote=snippets[0].text
    text+=(text?'\n':'')+'车主原话：“'+quote.slice(0,105)+(quote.length>105?'…':'')+'”'
  }
  return {text,refs:snippets}
}

export function insight(question,rows,previous,matchedTopics,classify){
  const q=question.normalize('NFKC').replace(/\s+/g,'').replace(/俩/g,'两个')
  if(/哪(一)?(款|辆|台|个品牌|个车型)|品牌排名|销量|月趋势|年度趋势|哪个月|哪个城市|哪一年|买什么车|买哪|值不值得买|值得买吗|推荐车型/.test(q))
    return {text:'当前数据只标注了评论主题和情感，缺少可用于比较的车型、品牌和时间字段。可以问“车主对油耗有哪些不满？”'}
  if(/^(你好|您好|哈喽|嗨|hello|hi|你是谁|你能干嘛|你能做什么|帮助|在吗)[!?,。]*$/i.test(q)) return {text:help}
  if(/^(谢谢|多谢|好的|收到|明白了|懂了)[!。,]*$/.test(q)) return {text:'不客气。也可以继续追问具体的车评。'}
  const explicit=matchedTopics(q)
  const term=aspects.flatMap(a=>a.terms).filter(t=>q.includes(t)).sort((a,b)=>b.length-a.length)[0]
  const aspect=term && aspects.find(a=>a.terms.includes(term))
  const named=explicit.filter(t=>q.includes(t))
  const sameTopic=term && previous?.focus.find(name=>details[name].some(group=>group.split('|').includes(term)))
  const names=named.length?named:sameTopic?[sameTopic]:explicit.length?explicit:aspect?[aspect.topic]:[]
  const comparison=/对比|比较|相比|比起来|跟.+比|和.+比|差多少|相差|高多少|低多少|谁更|哪个更|哪个好|谁好|比它|比这个/.test(q)
  const ordinal=q.match(/第([一二三四五六七八九十]|\d+)/)
  const more=moreRequest.test(q)
  const top=q.match(/(?:前|top)(\d+|[一二三四五六七八九十])/i)
  const priority=/优先|改进|改善|最该改|从哪下手|先解决|怎么优化/.test(q)
  const rank=!!top || /哪个|哪一项|哪项|哪[个种些]主题|哪方面最|哪块最|排名|排行|最多|最少|最高|最低|最受|大家最|最让|最不|最该|最差|最常|最关心|最关注|最在意|最爱|最容易|最想|最被|最值得/.test(q)
  const follow=!!previous && (!rank || comparison || !!ordinal) && !/总体|整体|全局|全[部站]|所有主题|一共/.test(q) &&
    (more || comparison || ordinal || detailRequest.test(q) || /呢|那|它|这[个项两]|其中|占多少|比例|有多少|多少条|好评|差评|负向|正向|中立|换成|反过来|说的啥|夸|表扬|不满|吐槽|好不好|咋|占几成|怎么改|还有啥|原话|负面|正面|多不多|说啥|骂|咋说|举例|怎么想|高吗|低吗/.test(q))
  const asking=rank || priority || follow || comparison || ordinal || detailRequest.test(q) ||
    /[?？]|吗$|呢$|多少|占比|比例|率|怎么看|谁|什么|哪|啥|数量|分布|概况|大概|情况|统计|多主题|总[体量数]|一共|有几|口碑|最|关注|车主都|大家都|给我|帮我找|总结|概括|吐槽|投诉|抱怨|不满|负向|正向|中立|差评|好评/.test(q)
  if(/^(?:请|帮我)?(?:分析|识别|判断)(?:这条|这句|下面)?(?:评论|车评|情感)?[:“「]/.test(q) ||
     (!asking && names.length && !names.includes(q))){
    const views=classify(question)
    return {tool:'浏览器主题识别',text:views.length?views.map(v=>v.topic+' · '+v.tone).join('，'):'这段话里没有匹配到明确的汽车主题。'}
  }
  const both=/优缺点|好坏|褒贬|好评.*差评|差评.*好评/.test(q)
  const specified=both?'':negative.test(q)?'负向':positive.test(q)?'正向':/中立|中性/.test(q)?'中立':''
  const tone=both?'':specified || (priority?'负向':follow&&!/关注|总量|全部情感/.test(q)?previous.tone:'')
  const rate=!!tone && (/率|占比|比例|占多少|占几成|百分之|比重|口碑|更好|哪个好|谁好/.test(q) ||
    (follow && previous.rate && !/数量|有几条|多少条|条数/.test(q)))
  const {count,multi,groups,all}=summarize(rows)
  if(!all.总数) return {text:'当前数据里还没有识别出汽车相关观点。可以换一批评论再试。'}
  let targets=names
  if(ordinal && previous?.ranking){
    const target=previous.ranking[number(ordinal[1])-1]
    if(!target) return {text:'上次的排名里没有这一项。'}
    targets=[target]
  } else if(follow && !names.length) targets=previous.focus
  else if(follow && comparison && names.length===1) targets=[...new Set([previous.focus[0],...names].filter(Boolean))]
  const overview=/总结|概括|分析一下|整体|总体|概况|分布/.test(q)
  if(!targets.length && !rank && !priority && (overview || /多少|有几条|总[量数]|一共|多主题|占比|比例|几成|统计/.test(q))){
    if(tone) {
      const hits=filterRows(rows,'',tone).length
      return {tool:'总体概况',text:format(count)+' 条评论中，'+format(hits)+' 条含有'+tone+'观点（'+percent(hits,count)+'）。按观点计，'+format(all.总数)+' 条中有 '+format(all[tone])+' 条'+tone+'（'+percent(all[tone],all.总数)+'）。',context:{focus:[],tone,rate}}
    }
    const best=t=>groups.reduce((a,b)=>a[t]>=b[t]?a:b)
    const highlights=overview?['正向','负向'].filter(t=>all[t]).map(t=>t+'观点最多的是'+best(t).name+'（'+format(best(t)[t])+' 条）。').join(''):''
    return {tool:'总体概况',text:'共 '+format(count)+' 条评论，'+format(multi)+' 条涉及多个主题（'+percent(multi,count)+'）。共 '+format(all.总数)+' 条观点，'+tones.map(t=>t+' '+format(all[t])+' 条（'+percent(all[t],all.总数)+'）').join('，')+'。'+highlights,context:{focus:[],tone:'',rate:false}}
  }
  if(!targets.length && !priority && !tone && !(rank && /主题|方面|哪块|关注|讨论|在意|提及|关心|评价|提到|热门|观点|车主|热度|反馈/.test(q)))
    return {text:previous && !names.length?'你想继续看'+(previous.focus.join('和')||'当前数据')+'的哪些信息？可以问“好评呢”或“举几个例子”。':help,context:previous}

  const score=g=>rate?g[tone]/g.总数:tone?g[tone]:g.总数
  const lowest=/最低|最少|从低到高|更低|更少/.test(q)
  const ranked=groups.filter(g=>g.总数>0).sort((a,b)=>(lowest?1:-1)*(score(a)-score(b)))
  const selected=targets.length?ranked.filter(g=>targets.includes(g.name)):ranked.slice(0,top?number(top[1]):3)
  const missing=targets.filter(t=>!selected.some(g=>g.name===t))
  if(missing.length || !selected.length) return {text:(missing.join('、')||'该主题')+'在当前数据里没有相关观点，可以切换数据来源。'}
  const first=selected[0]
  const metric=tone?(tone+(rate?'率':'观点数')):'观点数'
  const focus=targets.length?selected.map(g=>g.name):[first.name]
  const context={focus,tone,rate,seen:previous?.seen,ranking:targets.length&&previous?.ranking?previous.ranking:ranked.map(g=>g.name)}
  const result={tool:'统计对比',tone,context,facts:facts(selected)}
  if(priority && !targets.length){
    const byCount=groups.reduce((a,b)=>a.负向>=b.负向?a:b)
    if(!byCount.负向) return {text:'当前数据没有负向观点，无法据此确定改进优先级。'}
    const byRate=groups.filter(g=>g.总数).sort((a,b)=>b.负向/b.总数-a.负向/a.总数)[0]
    context.focus=[byCount.name]
    context.rate=false
    result.facts=facts([...new Set([byCount,byRate])])
    result.text='如果希望覆盖更多负面反馈，建议先看'+byCount.name+'，有 '+byCount.负向+' 条负向观点（'+proportion(byCount)+'）。按负向比例看，'+byRate.name+'最高，'+byRate.总数+' 条中有 '+byRate.负向+' 条负向（'+proportion(byRate)+'）。'
  } else if(!targets.length){
    const ties=ranked.filter(g=>score(g)===score(first))
    const title=ties.length>1?ties.map(g=>g.name).join('、')+'并列':first.name
    result.text=title+'的'+metric+(lowest?'最低':'最高')+'，'+(tone?
      format(first.总数)+' 条观点中有 '+format(first[tone])+' 条'+tone+'（'+percent(first[tone],first.总数)+'）。':
      '共 '+format(first.总数)+' 条，占全部观点的 '+percent(first.总数,all.总数)+'。')
  } else if(selected.length>1){
    result.text=selected.map(g=>describe(g,tone)).join('，')+'。'
    if(selected.length===2){
      const gap=Math.abs(score(first)-score(selected[1]))
      result.text+=gap===0?'两者的'+metric+'相同。':first.name+'的'+metric+(lowest?'低':'高')+' '+(rate?(gap*100).toFixed(2)+' 个百分点':format(gap)+' 条')+'。'
    }
  } else {
    result.text=describe(first,tone)+'。'
    if(!tone) result.text+='占全部观点的 '+percent(first.总数,all.总数)+'，其中正向 '+first.正向+' 条，负向 '+first.负向+' 条，负向率 '+proportion(first)+'。'
  }

  const keyword=term || (follow && !names.length && !ordinal?previous.term:undefined)
  const evidence=more || priority || /最不满意|最差|最常吐槽|哪里不好|哪里不行|怎么改/.test(q) || detailRequest.test(q) || (keyword && !rank) ||
    (!rank && /吐槽|抱怨|不满|夸|诟病|问题|不爽|差在哪|骂|投诉|高吗|低吗/.test(q)) || (follow && previous.evidence && /呢[?。]?$/.test(q) && !comparison)
  if(evidence){
    const seen=new Set(more || (follow && previous.tone===tone && previous.term===keyword)?previous?.seen:[])
    const requested=q.match(/([一二三四五六七八九十两]|\d+)[条句个]/)
    const limit=requested?Math.min(10,number(requested[1].replace('两','二'))):4
    const group=groups.find(g=>g.name===context.focus[0])
    if(tone && !more && !keyword && !priority && focus.length===1 && all.总数>group.总数){
      const delta=(group[tone]/group.总数-all[tone]/all.总数)*100
      if(Math.abs(delta)>=0.1) result.text+=group.name+'的'+tone+'率比整体（'+percent(all[tone],all.总数)+'）'+(delta>0?'高 ':'低 ')+Math.abs(delta).toFixed(1)+' 个百分点。'
    }
    const parts=(both?['正向','负向']:[tone]).map(t=>collectEvidence(rows,group,t,keyword,seen,both?2:limit,more))
    result.tool='评论检索与归纳'
    result.refs=parts.flatMap(p=>p.refs)
    if(more) result.text=result.refs.length?'再看 '+result.refs.length+' 条'+group.name+tone+'评论'+(keyword?'，都提到“'+keyword+'”':'')+'。':''
    else if(selected.length>1 && targets.length) result.text+='\n先看'+group.name+'。'
    result.text+=(result.text?'\n':'')+parts.map(p=>p.text).join('\n')
    Object.assign(context,{term:keyword,seen:[...seen],evidence:true})
  }
  return result
}

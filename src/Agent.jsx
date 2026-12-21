import { useState, useRef, useEffect } from 'react'
import { ArrowUp, ArrowUpRight, MessageCircleMore, ChevronRight, Square, Wrench, MessagesSquare, RotateCcw } from 'lucide-react'
import { motion } from 'motion/react'
import { Panel, api, rise, Loader, pages, Segment } from './ui'

export const suggestions = ['哪个主题最受关注？','哪个主题负向率最高？','车主对舒适性有哪些不满？']

const chatIdeas = ['用一个例子讲懂自然语言处理','帮我写一段简短的答辩开场白','怎么安排一周的期末复习？']

function followups({context,refs}) {
  const {focus,tone}=context
  const next=[refs?.length?'再给我两条':'具体说说',tone==='负向'?'那好评呢？':'那差评呢？']
  if(focus.length===1) next.push(focus[0]==='动力'?'和油耗比呢？':'和动力比呢？')
  return next
}

export function Agent({close, preset, source, rows, model, label, openRow, messages, setMessages}) {
  const [draft,setDraft] = useState(preset)
  const otherDraft = useRef('')
  const [active,setActive] = useState(false)
  const [mode,setMode] = useState(preset ? '车评分析' : messages.at(-1)?.mode ?? '自由对话')
  const chatting = mode === '自由对话'
  const visible = messages.filter(m=>m.mode===mode)
  const ctrl = useRef()
  const chat = useRef()
  const input = useRef()
  useEffect(()=>{
    input.current.focus()
    if (preset && model.state==='在线') send(preset)
    return ()=>ctrl.current?.abort()
  },[])
  useEffect(()=>{
    const box=chat.current
    box.scrollTop=box.scrollHeight-(pages && !chatting && visible.length?Math.max(0,box.lastElementChild.offsetHeight-box.clientHeight+40):0)
  },[messages,mode])
  async function send(content) {
    const q = content.trim()
    if (!q || q.length>(chatting?1200:350) || active || model.state!=='在线') return
    setDraft('');setActive(true)
    ctrl.current = new AbortController()
    const turn = { q, a:'', mode }
    const render = () => setMessages([...messages,{...turn}])
    render()
    try {
      const history = visible.filter(m=>!m.error).slice(-6).map(({q,a})=>({q,a}))
      const context=visible.findLast(m=>!m.error)?.context
      const stream = await api('agent',{ question:q,history,source,mode:chatting?'chat':'reviews',context,live:!chatting && source==='live'?rows:undefined },ctrl.current.signal)
      let buffer = ''
      for await (const chunk of stream.pipeThrough(new TextDecoderStream())) {
        buffer+=chunk
        const lines = buffer.split('\n')
        buffer=lines.pop()
        for (const line of lines) {
          const {text,...event} = JSON.parse(line)
          if (text) turn.a += text
          Object.assign(turn,event)
        }
        render()
      }
    } catch(e) {
      turn.error = e.name==='AbortError'?'生成已停止':'助手连接中断，请重新提问。'
      render()
    } finally { setActive(false) }
  }
  const online = model.state==='在线'
  return <Panel close={close} side icon={MessageCircleMore} title="AI 助手">
    <div className="agent-meta">{pages && chatting?<span>DeepSeek Flash · 云端对话</span>:<span className={'status '+(online?'ok':'')}>{model.model} · {model.state}</span>}{!chatting && <span>{label}</span>}
      <button className="icon" title="清空对话" aria-label="清空对话" disabled={active||!visible.length} onClick={()=>setMessages(messages.filter(m=>m.mode!==mode))}><RotateCcw size={16}/></button>
    </div>
    <div className="chat-modes" inert={active}>
      <Segment options={['自由对话','车评分析']} value={mode} change={next=>{
        if(active || mode===next) return
        setDraft(otherDraft.current)
        otherDraft.current=draft
        setMode(next)
      }}/>
    </div>
    <div className="chat" ref={chat}>
      {!visible.length && <div className="welcome">
        <div className="orb"><MessageCircleMore size={28}/></div>
        <h2>{chatting?'今天想聊点什么？':'想了解哪些客户反馈？'}</h2>
        <p>{chatting?'可以问知识、改文案、写代码，也可以接着上一个问题聊。需要查车评时，切换到车评分析。':pages?'可以用大白话问我，接着追问“为啥”或“和动力比呢”。我会用车评原文和统计数据回答。':'可以先问“哪块差评率最高”，再问“第二名呢”或“具体都在吐槽啥”。也可以直接粘贴新车评。'}</p>
        {(chatting?chatIdeas:suggestions).map(q=><button key={q} onClick={()=>send(q)} disabled={!online}>{q}<ArrowUpRight size={16}/></button>)}
      </div>}
      {visible.map((m,i)=><motion.div key={i} {...rise} className="turn">
        <div className="user-text">{m.q}</div>
        {m.tool && <span className="tool"><Wrench size={13}/>已调用{m.tool}</span>}
        {m.a && <p>{m.a}</p>}
        {m.facts && <div className="facts">{m.facts.map(([name,count,...fields])=><button key={name} onClick={()=>openRow(name,m.tone)}>
          <b>{name} · {count} 条观点 <ChevronRight size={15}/></b>
          <span>{fields.map((f,k)=>['正向','中立','负向'][k]+' '+f).join('　')}</span>
        </button>)}</div>}
        {!!m.refs?.length && <details><summary><MessagesSquare size={15}/>查看 {m.refs.length} 条原文</summary>
          {m.refs.map(r=><button key={r.id} onClick={()=>openRow('','',r.id)}>{r.text}</button>)}</details>}
        {!active && !chatting && i===visible.length-1 && !!m.context?.focus.length && <div className="followups">
          {followups(m).map(q=><button key={q} onClick={()=>send(q)}>{q}</button>)}
        </div>}
        {m.error && <p role="alert">{m.error}</p>}
      </motion.div>)}
      {active && !messages.at(-1)?.a && <Loader>{chatting?'正在思考':messages.at(-1)?.tool?'正在整理回答':'正在查询车评'}</Loader>}
    </div>
    <div className="chat-bottom">
      {!chatting && draft.trim().length>350 && <small>车评分析最多输入 350 字，请缩短内容或切换到自由对话。</small>}
      <div className="ask">
        <textarea aria-label="向助手提问" maxLength={chatting?1200:350} ref={input} placeholder={chatting?'输入问题，Shift + Enter 换行':'输入问题或粘贴一条汽车评论'} value={draft} onChange={e=>setDraft(e.target.value)}
          onKeyDown={e=>{ if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing) { e.preventDefault();send(draft) }}}/>
        {active?<button className="primary" aria-label="停止生成" onClick={()=>ctrl.current.abort()}><Square size={15}/></button>:
          <button className="primary" aria-label="发送问题" disabled={!online || !draft.trim() || draft.trim().length>(chatting?1200:350)} onClick={()=>send(draft)}><ArrowUp size={20}/></button>}
      </div>
      <small>{pages?chatting?'提问和最近对话将发送至 DeepSeek，请勿输入隐私信息。':'仅在浏览器内分析，不消耗云端额度。':online?chatting?'本机离线对话，无法获取实时信息':'统计由程序计算，模型归纳请结合原文核对':'模型'+model.state+'，数据看板和评论查询仍可使用'}</small>
    </div>
  </Panel>
}

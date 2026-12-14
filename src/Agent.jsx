import { useState, useRef, useEffect } from 'react'
import { ArrowUp, ArrowUpRight, MessageCircleMore, ChevronRight, Square, Wrench, MessagesSquare, RotateCcw } from 'lucide-react'
import { motion } from 'motion/react'
import { Panel, api, rise, Loader, pages } from './ui'

export const suggestions = ['哪个主题最受关注？','哪个主题负向率最高？','车主对舒适性有哪些不满？']

function followups({context,refs}) {
  const {focus,tone}=context
  const next=[refs?.length?'再给我两条':'具体说说',tone==='负向'?'那好评呢？':'那差评呢？']
  if(focus.length===1) next.push(focus[0]==='动力'?'和油耗比呢？':'和动力比呢？')
  return next
}

export function Agent({close, preset, source, rows, model, label, openRow, messages, setMessages}) {
  const [draft,setDraft] = useState(preset)
  const [active,setActive] = useState(false)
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
    box.scrollTop=box.scrollHeight-(pages && messages.length?Math.max(0,box.lastElementChild.offsetHeight-box.clientHeight+40):0)
  },[messages])
  async function send(content) {
    const q = content.trim()
    if (!q || active || model.state!=='在线') return
    setDraft('');setActive(true)
    ctrl.current = new AbortController()
    const turn = { q, a:'' }
    const render = () => setMessages([...messages,{...turn}])
    render()
    try {
      const history = messages.filter(m=>!m.error).slice(-3).map(({q,a})=>({q,a}))
      const context=pages?messages.findLast(m=>m.context)?.context:undefined
      const stream = await api('agent',{ question:q,history,source,context,live:source==='live'?rows:undefined },ctrl.current.signal)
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
  return <Panel close={close} side icon={MessageCircleMore} title={pages?'数据助手':'AI 洞察助手'}>
    <div className="agent-meta"><span className={'status '+(online?'ok':'')}>{model.model} · {model.state}</span><span>{label}</span>
      <button className="icon" title="清空对话" aria-label="清空对话" disabled={active||!messages.length} onClick={()=>setMessages([])}><RotateCcw size={16}/></button>
    </div>
    <div className="chat" ref={chat}>
      {!messages.length && <div className="welcome">
        <div className="orb"><MessageCircleMore size={28}/></div>
        <h2>想了解哪些客户反馈？</h2>
        <p>{pages?'可以用大白话问我，接着追问“为啥”或“和动力比呢”。我会用车评原文和统计数据回答。':'我可以统计观点、查找评论原文，也能分析你发来的新评论。'}</p>
        {suggestions.map(q=><button key={q} onClick={()=>send(q)} disabled={!online}>{q}<ArrowUpRight size={16}/></button>)}
      </div>}
      {messages.map((m,i)=><motion.div key={i} {...rise} className="turn">
        <div className="user-text">{m.q}</div>
        {m.tool && <span className="tool"><Wrench size={13}/>已调用{m.tool}</span>}
        {m.a && <p>{m.a}</p>}
        {m.facts && <div className="facts">{m.facts.map(([name,count,...fields])=><button key={name} onClick={()=>openRow(name,m.tone)}>
          <b>{name} · {count} 条观点 <ChevronRight size={15}/></b>
          <span>{fields.map((f,k)=>['正向','中立','负向'][k]+' '+f).join('　')}</span>
        </button>)}</div>}
        {!!m.refs?.length && <details><summary><MessagesSquare size={15}/>查看 {m.refs.length} 条原文</summary>
          {m.refs.map(r=><button key={r.id} onClick={()=>openRow('','',r.id)}>{r.text}</button>)}</details>}
        {pages && !active && i===messages.length-1 && !!m.context?.focus.length && <div className="followups">
          {followups(m).map(q=><button key={q} onClick={()=>send(q)}>{q}</button>)}
        </div>}
        {m.error && <p role="alert">{m.error}</p>}
      </motion.div>)}
      {active && <Loader>{messages.at(-1)?.tool?'正在整理回答':'正在选择分析工具'}</Loader>}
    </div>
    <div className="chat-bottom">
      <div className="ask">
        <textarea aria-label="向助手提问" maxLength={350} ref={input} placeholder="输入问题或粘贴一条汽车评论" value={draft} onChange={e=>setDraft(e.target.value)}
          onKeyDown={e=>{ if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing) { e.preventDefault();send(draft) }}}/>
        {active?<button className="primary" aria-label="停止生成" onClick={()=>ctrl.current.abort()}><Square size={15}/></button>:
          <button className="primary" aria-label="发送问题" disabled={!online || !draft.trim()} onClick={()=>send(draft)}><ArrowUp size={20}/></button>}
      </div>
      <small>{pages?'浏览器内统计与规则匹配，输入仅保留在本页':online?'回答由本地模型生成，请结合统计和原文核对':'模型'+model.state+'，数据看板和评论查询仍可使用'}</small>
    </div>
  </Panel>
}

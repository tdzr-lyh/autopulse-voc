import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, ScanText, Play, Square, Shuffle, CircleCheckBig, Cpu } from 'lucide-react'
import { Loader, Tags, api, rise } from './ui'

export function Analyze({draft, setDraft, model, live, update, show}) {
  const [running,start] = useState(false)
  const [error,setError] = useState('')
  const [target,setTarget] = useState(0)
  const [completed, setCompleted] = useState(0)
  const ctrl = useRef()
  useEffect(()=>()=>ctrl.current?.abort(),[])
  const lines = draft.split('\n').map(t=>t.trim()).filter(Boolean)
  const problem = lines.length>20 ? '每批最多 20 条评论' : lines.some(l=>l.length>500)?'每条评论最多 500 个字符':''
  async function examples() {
    try { setDraft((await api('examples')).join('\n'));setError('') }
    catch { setError('测试集读取失败，请检查本地服务。') }
  }
  async function run(){
    ctrl.current = new AbortController()
    start(true);setTarget(lines.length);setError('');setCompleted(0)
    const results = []
    try {
      for(const text of lines) {
        const result = await api('analyze',{ text },ctrl.current.signal)
        results.push(result)
        update([...results])
        setCompleted(results.length)
      }
    } catch(e) {
      setError(e.name==='AbortError'?'任务已停止，已完成的结果已保留。':e.message)
    } finally { start(false) }
  }
  return <div className="analysis-layout">
    <section className="card editor">
      <div className="card-head"><h2><ScanText size={20}/>输入评论</h2><button className="link" disabled={running} onClick={examples}><Shuffle size={15}/>抽取测试评论</button></div>
      <textarea aria-label="评论原文" disabled={running} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="例如，起步很有劲，后排也挺宽敞，可惜油耗有点高。"/>
      <div className="caption"><span>每行一条，每条最多 500 字</span><span>{lines.length} / 20 条</span></div>
      <div className="editor-actions">
        <button className="link quiet" disabled={running || !draft} onClick={()=>{setDraft('');setError('')}}>清空输入</button>
        {running?<button className="secondary" onClick={()=>ctrl.current.abort()}><Square size={14}/>停止分析</button>:
          <button className="primary" disabled={!lines.length || !!problem || model.state!=='在线'} onClick={run}><Play size={15}/>开始分析</button>}
      </div>
      {(error || problem) && <p role="alert">{problem || error}</p>}
      <div className="privacy"><Cpu size={16}/>本机运行 · {model.model} · {model.state}</div>
    </section>
    <section className="card output">
      <div className="card-head"><h2>识别结果</h2>{!!live.length && !running && <button className="link" onClick={show}>在看板中查看 <ArrowRight size={16}/></button>}</div>
      {running && <Loader>正在分析第 {Math.min(completed+1,target)} / {target} 条评论</Loader>}
      {!running && !live.length && <div className="empty"><ScanText size={35}/><b>等待分析</b>每条评论的主题与情感将在这里显示</div>}
      <div aria-live="polite">
      {(!running || completed>0) && live.map((r,i)=><motion.article key={r.id} {...rise} className="output-row">
        <div><CircleCheckBig size={16}/>评论 {i+1}</div>
        <p>{r.text}</p><Tags views={r.views}/>
      </motion.article>)}
      </div>
      {!!live.length && <p className="muted">只保留最近一批结果，刷新页面后清空。</p>}
    </section>
  </div>
}

import { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import 'highlight.js/styles/github.css'
import 'highlight.js/styles/github-dark-dimmed.css'
import './App.css'

type Msg = { role: 'user' | 'assistant'; content: string; model?: string; attachments?: string[]; attachmentContext?: string }
type Conv = { id: string; title: string; projectId: string | null; model: string; provider?: string; agent?: boolean; messages: Msg[]; updatedAt?: number }
type Project = { id: string; name: string; directory: string; instructions: string }
type Model = { name: string; size?: number; capabilities?: string[]; details?: { parameter_size?: string } }
type Attachment = { name: string; content: string; mimeType?: string; base64?: string }
type SearchHit = { path: string; line?: number; preview?: string; text?: string }
type CloudProvider = 'openai' | 'anthropic' | 'gemini'
declare global { interface Window { aster: any } }
const providers: { id: CloudProvider; label: string; hint: string }[] = [
  { id: 'openai', label: 'OpenAI', hint: 'OpenAI API key' },
  { id: 'anthropic', label: 'Anthropic', hint: 'Anthropic API key' },
  { id: 'gemini', label: 'Google Gemini', hint: 'Gemini API key' },
]
const folderLabel=(folder:string|undefined)=>folder?.split(/[\\/]/).filter(Boolean).at(-1)||'local folder'

export default function App() {
  const [data, setData] = useState<any>(null)
  const [models, setModels] = useState<Model[]>([])
  const [cloudModels, setCloudModels] = useState<Record<string, string[]>>({})
  const [connected, setConnected] = useState<Record<string, boolean>>({})
  const [keys, setKeys] = useState<Record<string, string>>({})
  const [cloudStatus, setCloudStatus] = useState<Record<string, string>>({})
  const [page, setPage] = useState<'chat' | 'projects' | 'settings'>('chat')
  const [project, setProject] = useState<string | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [files, setFiles] = useState<Attachment[]>([])
  const [tree, setTree] = useState<any[]>([])
  const [treePath, setTreePath] = useState('.')
  const [opened, setOpened] = useState<{ path: string; content: string } | null>(null)
  const [instructions, setInstructions] = useState('')
  const [agentMode, setAgentMode] = useState(false)
  const [agentLogs, setAgentLogs] = useState<Record<string, string[]>>({})
  const [search, setSearch] = useState('')
  const [searchContents, setSearchContents] = useState(false)
  const [searchHits, setSearchHits] = useState<SearchHit[]>([])
  const bottom = useRef<HTMLDivElement>(null)
  const conversations: Conv[] = data?.conversations || []
  const projects: Project[] = data?.projects || []
  const selected = conversations.find(c => c.id === active)
  const activeProject = projects.find(p => p.id === project)
  const currentChoice = selected?.model
    ? `${selected.provider || 'ollama'}|${selected.model.includes('|') ? selected.model.split('|').slice(1).join('|') : selected.model}`
    : `${data?.settings?.provider || 'ollama'}|${data?.settings?.model || models[0]?.name || ''}`
  const modelOptions = useMemo(() => [
    ...models.map(m => ({ id: `ollama|${m.name}`, label: `${m.name} · Local` })),
    ...providers.flatMap(p => (cloudModels[p.id] || []).map(m => ({ id: `${p.id}|${m}`, label: `${m} · ${p.label}` }))),
  ], [models, cloudModels])
  const chats = conversations.filter(c => c.projectId === project)

  const sync = async () => setData(await window.aster.bootstrap())
  const refreshModels = async () => {
    let local: Model[]=[]
    try { local=await window.aster.models();setModels(local);setError('') } catch { setModels([]);setError('') }
    try {
      const status = await window.aster.providerStatus()
      setConnected(status)
      for (const provider of providers) if (status[provider.id]) {
        try { setCloudModels(old => ({ ...old, [provider.id]: old[provider.id] || [] })); const items = await window.aster.providerModels(provider.id); setCloudModels(old => ({ ...old, [provider.id]: items })) }
        catch (e: any) { setCloudStatus(old => ({ ...old, [provider.id]: e.message })) }
      }
    } catch { /* secure storage can be unavailable in development */ }
    return local
  }

  useEffect(() => { sync().then(refreshModels) }, [])
  useEffect(() => {
    const offChunk = window.aster.onChunk((id: string, text: string) => {
      if (id !== active) return
      setData((d: any) => {
        const c = d?.conversations.find((x: Conv) => x.id === id); if (!c) return d
        const messages = [...c.messages]; messages[messages.length - 1] = { ...messages.at(-1)!, content: messages.at(-1)!.content + text }
        const updated = { ...c, messages }; window.aster.saveConversation(updated)
        return { ...d, conversations: d.conversations.map((x: Conv) => x.id === id ? updated : x) }
      })
    })
    const offDone = window.aster.onDone((id: string) => { if (id === active) setBusy(false) })
    const offError = window.aster.onError((id: string, message: string) => { if (id === active) { setError(message); setBusy(false) } })
    const offAgent = window.aster.onAgentLog((id: string, message: string) => { if (id === active) setAgentLogs(old => ({ ...old, [id]: [...(old[id] || []), message] })) })
    return () => { offChunk(); offDone(); offError(); offAgent() }
  }, [active])
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [selected?.messages])
  useEffect(() => {
    if (!project) return
    setInstructions(activeProject?.instructions || '')
    setTreePath('.')
    window.aster.tree(project, '.').then(setTree).catch((e: any) => setError(e.message))
  }, [project, activeProject?.directory])

  if (!data) return <div className="loading">Starting Aster…</div>

  const setModel = async (choice: string) => {
    const [provider, ...rest] = choice.split('|'); const model = rest.join('|')
    await window.aster.setSetting('provider', provider); await window.aster.setSetting('model', model)
    if (selected) await window.aster.saveConversation({ ...selected, provider, model })
    await sync()
  }
  const newChat = async () => { const c = await window.aster.newConversation(project); await sync(); setActive(c.id); setError(''); setFiles([]); setAgentMode(false) }
  const send = async () => {
    if ((!input.trim() && !files.length) || busy) return
    let conversation: Conv | undefined = selected
    if (!conversation) { const created: Conv = await window.aster.newConversation(project); conversation = created; setActive(created.id) }
    const choice = currentChoice || modelOptions[0]?.id || ''
    const [provider, ...rest] = choice.split('|'); const model = rest.join('|')
    if (!model) { setError('Choose a model in Settings or install a local Ollama model.'); return }
    const userText = input.trim() || 'Please review the attached files.'
    const attachments = files
    const textContext=attachments.filter(f=>!f.base64).map(f=>`--- ${f.name} ---\n${f.content}`).join('\n\n')
    const messages: Msg[] = [...conversation.messages, { role: 'user', content: userText, attachments: attachments.map(f=>f.name), attachmentContext:textContext }, { role: 'assistant', content: '', model: `${provider} · ${model}` }]
    const updated: Conv = { ...conversation, title: conversation.messages.length ? conversation.title : userText.slice(0, 48), provider, model, agent: agentMode, messages }
    await window.aster.saveConversation(updated); await sync(); setInput(''); setBusy(true); setError('')
    setFiles([]); setAgentLogs(old => ({ ...old, [updated.id]: [] })); await window.aster.streamChat(updated.id, choice, messages, project, attachments, agentMode)
  }
  const editMessage = async (index: number) => { if(!selected)return;setInput(selected.messages[index].content);const updated={...selected,messages:selected.messages.slice(0,index)};await window.aster.saveConversation(updated);await sync() }
  const regenerate = async () => { if(!selected||busy)return;const prior=selected.provider||'ollama';const choice=`${prior}|${selected.model}`;const messages:Msg[]=[...selected.messages.filter((_,i)=>i<selected.messages.length-1),{role:'assistant',content:'',model:`${prior} · ${selected.model}`}];const updated={...selected,messages};await window.aster.saveConversation(updated);await sync();setBusy(true);setError('');await window.aster.streamChat(selected.id,choice,messages,project,[],Boolean(selected.agent)) }
  const renameConversation = async (conversation: Conv) => { const title=window.prompt('Rename conversation',conversation.title);if(title?.trim()){await window.aster.renameConversation(conversation.id,title);await sync()} }
  const createProject = async () => { const p = await window.aster.createProject(); if (p) { await sync(); setProject(p.id); setPage('projects'); setActive(null) } }
  const selectConversation = (c: Conv) => { setProject(c.projectId); setActive(c.id); setAgentMode(Boolean((c as any).agent)); setPage(c.projectId ? 'projects' : 'chat'); setError('') }
  const pickFiles = async () => { try { setFiles([...files, ...await window.aster.pickFiles()]) } catch (e: any) { setError(e.message) } }
  const connectProvider = async (provider: CloudProvider) => {
    setCloudStatus(old => ({ ...old, [provider]: 'Checking connection…' }))
    try {
      const key = keys[provider] || ''
      if (key) await window.aster.saveProviderKey(provider, key)
      const found = await window.aster.providerModels(provider)
      setConnected(old => ({ ...old, [provider]: true })); setCloudModels(old => ({ ...old, [provider]: found })); setKeys(old => ({ ...old, [provider]: '' }))
      setCloudStatus(old => ({ ...old, [provider]: `Connected · ${found.length} models available` }))
    } catch (e: any) { setCloudStatus(old => ({ ...old, [provider]: e.message })) }
  }
  const saveInstructions = async () => { if (project) { await window.aster.projectInstructions(project, instructions); await sync() } }
  const openFolder = async (rel: string) => { try { setTreePath(rel); setTree(await window.aster.tree(project, rel)) } catch (e: any) { setError(e.message) } }
  const runSearch = async () => { if (!project || !search.trim()) return; try { setSearchHits(await window.aster.searchProject(project, search, searchContents)) } catch (e: any) { setError(e.message) } }
  const openFile = async (rel: string) => { try { setOpened({ path: rel, content: await window.aster.readFile(project, rel) }) } catch (e: any) { setError(e.message) } }

  return <div className="app-shell" data-theme={data.settings.appearance || 'light'}>
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">A</span>Aster<span className="local-badge">WORKSPACE</span></div>
      <div className="section-label">WORKSPACE</div>
      <button className={`nav-item ${page === 'chat' ? 'active' : ''}`} onClick={() => { setPage('chat'); setProject(null); setActive(null) }}>◷ &nbsp; General chat</button>
      <button className={`nav-item ${page === 'projects' ? 'active' : ''}`} onClick={() => { setPage('projects'); setProject(null); setActive(null) }}>▧ &nbsp; Projects</button>
      <div className="history-head">{project ? activeProject?.name : 'RECENT CHATS'}{project && <button onClick={newChat}>＋</button>}</div>
      <div className="history-list">{chats.slice(0, 40).map(c => <div key={c.id} className={`history-row ${c.id === active ? 'selected' : ''}`}><button className="history-title" onClick={() => selectConversation(c)} onDoubleClick={() => renameConversation(c)} title="Double-click to rename">{c.title}</button><button className="rename-chat" title="Rename conversation" onClick={() => renameConversation(c)}>✎</button><button className="delete-chat" title="Delete conversation" onClick={async () => { await window.aster.deleteConversation(c.id); if (active === c.id) setActive(null); await sync() }}>×</button></div>)}</div>
      {project && <button className="back-projects" onClick={() => { setProject(null); setActive(null) }}>← All projects</button>}
      <div className="sidebar-bottom"><div className="ollama-status"><i className={models.length ? 'online' : ''} />{models.length ? `${models.length} local models` : 'Ollama not connected'}</div><button className={`nav-item ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')}>⚙ &nbsp; Settings</button></div>
    </aside>
    <main className="main-area">
      {page === 'settings' ? <section className="settings-page">
        <div className="eyebrow">PREFERENCES</div><h1>Settings</h1><p className="subheading">Models, providers and appearance.</p>
        <div className="setting-block"><label>Appearance</label><p>Choose a light or dark workspace.</p><div className="appearance-toggle"><button className={data.settings.appearance !== 'dark' ? 'chosen' : ''} onClick={async () => { await window.aster.setSetting('appearance', 'light'); await sync() }}>Light</button><button className={data.settings.appearance === 'dark' ? 'chosen' : ''} onClick={async () => { await window.aster.setSetting('appearance', 'dark'); await sync() }}>Dark <span className="orange-swatch" /></button></div></div>
        <div className="setting-block"><label>Ollama</label><p>Connect to an Ollama server. The default address is local; a different address sends prompts to that server.</p><div className="inline-form"><input value={data.settings.ollamaUrl} onChange={e => setData({ ...data, settings: { ...data.settings, ollamaUrl: e.target.value } })} onBlur={e => window.aster.setSetting('ollamaUrl', e.target.value)} /><button className="secondary-button" onClick={async () => { const found=await refreshModels(); setCloudStatus(s => ({ ...s, ollama: found.length ? `Connected · ${found.length} models` : 'Could not reach Ollama' })) }}>Refresh models</button></div><div className="connection-line"><i className={models.length ? 'online' : ''} />{models.length ? `${models.length} models available` : error || 'Not connected. Start Ollama and refresh.'}</div>{models.map(m => <div className="model-line" key={m.name}><span>{m.name}{m.details?.parameter_size ? ` · ${m.details.parameter_size}` : ''}{m.capabilities?.length?` · ${m.capabilities.join(', ')}`:''}</span><small>{m.size ? `${(m.size / 1e9).toFixed(1)} GB` : ''}</small></div>)}</div>
        {providers.map(p => <div className="setting-block" key={p.id}><label>{p.label}</label><p>Use your own provider API key. API access and billing are managed by the provider.</p><div className="inline-form"><input type="password" autoComplete="off" placeholder={connected[p.id] ? 'Key saved securely' : p.hint} value={keys[p.id] || ''} onChange={e => setKeys({ ...keys, [p.id]: e.target.value })} /><button className="secondary-button" onClick={() => connectProvider(p.id)}>{connected[p.id] && !keys[p.id] ? 'Test connection' : 'Save & test'}</button>{connected[p.id] && <button className="text-button" onClick={async () => { await window.aster.saveProviderKey(p.id, ''); setConnected({ ...connected, [p.id]: false }); setCloudModels({ ...cloudModels, [p.id]: [] }); setCloudStatus({ ...cloudStatus, [p.id]: 'Key removed' }) }}>Remove key</button>}</div>{cloudStatus[p.id] && <div className="connection-line"><i className={connected[p.id] ? 'online' : ''} />{cloudStatus[p.id]}</div>}{(cloudModels[p.id] || []).length > 0 && <div className="model-line"><span>{cloudModels[p.id].length} models loaded</span><button className="text-button" onClick={() => connectProvider(p.id)}>Refresh</button></div>}</div>)}
        <div className="setting-block"><label>Default model</label><p>Available in the model selector at the top of each chat.</p><select value={currentChoice} onChange={e => setModel(e.target.value)}>{modelOptions.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select>{!modelOptions.length && <div className="muted">Connect Ollama or a cloud provider to load models.</div>}</div>
        <div className="setting-block"><label>Application</label><p>Aster · Personal AI workspace</p><p className="muted">Conversations, project metadata and preferences are saved locally. Provider keys are encrypted by Windows.</p></div>
      </section> : page === 'projects' && !project ? <section className="projects-page"><div className="eyebrow">DEVELOPMENT</div><h1>Your projects</h1><p className="subheading">Work with AI alongside files in your local folders.</p>{projects.length ? <div className="project-list">{projects.map(p => <div className="project-row" key={p.id}><button className="project-open" onClick={() => { setProject(p.id); setActive(null) }}><span className="folder-icon">▱</span><span><strong>{p.name}</strong><small title={p.directory}>Local folder · {folderLabel(p.directory)}</small></span></button><button className="text-button" onClick={async () => { await window.aster.removeProject(p.id); await sync() }}>Remove</button></div>)}</div> : <div className="empty-projects"><div className="empty-icon">▱</div><h2>No projects yet</h2><p>Choose a folder to start. Your files stay where they are.</p></div>}<button className="primary-button" onClick={createProject}>＋ &nbsp;Open a project folder</button></section> : <>
        {page === 'projects' && project && <div className="project-top"><div><div className="eyebrow">PROJECT</div><h1>{activeProject?.name}</h1><div className="project-path" title={activeProject?.directory}>Local folder · {folderLabel(activeProject?.directory)}</div></div><button className="secondary-button" onClick={() => openFolder('.')}>Refresh files</button></div>}
        {page === 'projects' && project && <aside className="file-strip">{treePath !== '.' && <button className="file-row" onClick={() => openFolder(treePath.split('/').slice(0, -1).join('/') || '.')}>← Parent folder</button>}<div className="project-search"><input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') runSearch() }} placeholder="Search project…"/><button className="text-button" onClick={runSearch}>Find</button><label><input type="checkbox" checked={searchContents} onChange={e => setSearchContents(e.target.checked)}/> In file contents</label></div>{searchHits.map((hit,i)=><button className="file-row search-hit" key={`${hit.path}-${hit.line||0}-${i}`} onClick={() => openFile(hit.path)}><strong>{hit.path}{hit.line?`:${hit.line}`:''}</strong>{hit.text&&<small>{hit.text}</small>}</button>)}{tree.map(x => <button className="file-row" key={x.path} onClick={() => x.directory ? openFolder(x.path) : openFile(x.path)}>{x.directory ? '▸' : '·'} {x.name}</button>)}<label className="instructions-label">PROJECT INSTRUCTIONS</label><textarea className="instructions" value={instructions} onChange={e => setInstructions(e.target.value)} placeholder="Purpose, conventions, constraints…" /><button className="text-button" onClick={saveInstructions}>Save instructions</button></aside>}
        <section className={`chat-page ${page === 'projects' && project ? 'in-project' : ''}`}>
          <header className="chat-header"><div><div className="eyebrow">{project ? 'PROJECT CHAT' : 'PERSONAL WORKSPACE'}</div><div className="chat-name">{selected?.title || 'New conversation'}</div></div><div className="model-select-wrap"><span className="model-dot" /><select value={modelOptions.some(m => m.id === currentChoice) ? currentChoice : modelOptions[0]?.id || ''} onChange={e => setModel(e.target.value)}>{modelOptions.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select><button className="icon-button" onClick={newChat}>＋</button></div></header>
          <div className="messages">{!selected?.messages.length ? <div className="welcome"><div className="welcome-icon">✳</div><div className="eyebrow">A PRIVATE AI WORKSPACE</div><h1>What are you working on?</h1><p>Chat with local models, or open a project to work with its files.</p><div className="suggestions"><button onClick={() => setInput('Help me understand this codebase.')}>Understand a codebase <span>↗</span></button><button onClick={() => setInput('Help me plan a small feature.')}>Plan a feature <span>↗</span></button><button onClick={() => setInput('Explain a concept in simple terms.')}>Learn something <span>↗</span></button></div></div> : <div className="message-list">{selected.messages.map((m, i) => <article key={i} className={`message ${m.role}`}><div className="message-label">{m.role === 'user' ? 'YOU' : m.model || currentChoice.split('|').join(' · ')}</div><div className="message-content">{m.content ? <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} components={{pre:({children})=><div className="code-wrap"><pre>{children}</pre><button className="code-copy" onClick={e=>navigator.clipboard.writeText((e.currentTarget.parentElement?.querySelector('code')?.textContent)||'')}>Copy code</button></div>}}>{m.content}</ReactMarkdown> : busy && i === selected.messages.length - 1 ? <span className="typing">Thinking…</span> : null}</div>{m.attachments?.length&&<div className="message-attachments">{m.attachments.map(name=><span key={name}>▤ {name}</span>)}</div>}{m.content&&<div className="message-actions"><button onClick={()=>navigator.clipboard.writeText(m.content)}>Copy</button>{m.role==='user'&&<button onClick={()=>editMessage(i)}>Edit & resend</button>}{m.role==='assistant'&&i===selected.messages.length-1&&<button onClick={regenerate}>Regenerate</button>}</div>}</article>)}{(agentLogs[active||'']||[]).length>0&&<div className="agent-activity"><strong>Agent activity</strong>{agentLogs[active||''].map((log,i)=><div key={i}>{log}</div>)}</div>}<div ref={bottom} /></div>}</div>
          <div className="composer-area">{error && <div className="error-banner">{error}</div>}{files.length > 0 && <div className="attachment-list">{files.map((f, i) => <div className="attachment" key={i}>{f.name}<button onClick={() => setFiles(files.filter((_, j) => j !== i))}>×</button></div>)}</div>}<div className="composer"><textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} placeholder="Message Aster…" rows={2} /><div className="composer-tools">{project&&<label className="agent-toggle"><input type="checkbox" checked={agentMode} onChange={e=>setAgentMode(e.target.checked)}/> Coding agent</label>}<button className="attach-button" onClick={pickFiles}>＋ Attach files</button><span className="hint">Enter to send · Shift + Enter for a new line</span>{busy ? <button className="send-button stop" onClick={() => active && window.aster.stopChat(active)}>■ Stop</button> : <button className="send-button" disabled={!input.trim() && !files.length} onClick={send}>↑</button>}</div></div><div className="privacy-note">Ollama requests go to your configured server. Cloud prompts go to the selected provider.</div></div>
        </section>
        {opened && <div className="file-modal"><div className="preview-head"><strong>{opened.path}</strong><button onClick={() => setOpened(null)}>×</button></div><textarea value={opened.content} onChange={e => setOpened({ ...opened, content: e.target.value })} /><div className="preview-actions"><button className="secondary-button" onClick={() => setOpened(null)}>Close</button><button className="primary-button" onClick={async () => { if (await window.aster.writeFile(project, opened.path, opened.content)) { setOpened(null); await openFolder(treePath) } }}>Save file</button></div></div>}
      </>}
    </main>
  </div>
}

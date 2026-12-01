import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CalendarDays, Clock3, LoaderCircle, MessageSquare, Plus, RefreshCw } from 'lucide-react'
import { crmRepository } from './repository'
import type { DashboardData, Project, Sprint, Story, WorkStatus } from './types'

const statuses: WorkStatus[] = ['Backlog', 'Em andamento', 'Em revisão', 'Concluído', 'Bloqueado']
const sprintStatuses: Sprint['status'][] = ['Planejada', 'Ativa', 'Concluída']
const iso = (date: Date) => date.toISOString().slice(0, 10)
const addDays = (value: string, days: number) => {
  const raw = String(value || '').trim()
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw)
  if (Number.isNaN(date.getTime())) return ''
  date.setDate(date.getDate() + days)
  return iso(date)
}
const humanDate = (value?: string) => {
  const raw = String(value || '').trim()
  if (!raw) return '—'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(raw)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date).replace('.', '')
}

type WorkspaceTab = 'Trabalho' | 'Sprints' | 'Atividades'
type Props = { project: Project; data: DashboardData; close: () => void; reload: () => void }

export function ProjectWorkspace({ project, data, close, reload }: Props) {
  const [tab, setTab] = useState<WorkspaceTab>('Trabalho')
  const [projectStatus, setProjectStatus] = useState(project.status)
  const [busy, setBusy] = useState(false)
  const [creatingSprint, setCreatingSprint] = useState(false)
  const [sprintFormOpen, setSprintFormOpen] = useState(false)
  const [sprintError, setSprintError] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [activity, setActivity] = useState('')
  const [savingStoryId, setSavingStoryId] = useState<string | null>(null)
  const [storySaveError, setStorySaveError] = useState('')
  const [pendingStoryEdits, setPendingStoryEdits] = useState<Record<string, Partial<Story>>>({})
  const [sprintForm, setSprintForm] = useState({ name: '', goal: '', startDate: iso(new Date()), durationDays: 15 })
  const baseStories = useMemo(() => (data.stories ?? []).filter(item => item.projectId === project.id).sort((a, b) => a.position - b.position), [data.stories, project.id])
  const stories = useMemo(() => baseStories.map(story => ({ ...story, ...(pendingStoryEdits[story.id] ?? {}) })), [baseStories, pendingStoryEdits])
  const sprints = useMemo(() => (data.sprints ?? []).filter(item => item.projectId === project.id), [data.sprints, project.id])
  const activities = (data.activities ?? []).filter(item => item.entityId === project.id || (item.entityType === 'story' && stories.some(story => story.id === item.entityId)))
  const focusedSprint = sprints.find(item => item.status === 'Ativa') ?? sprints.find(item => item.status === 'Planejada')
  const focusedStories = focusedSprint ? stories.filter(story => story.sprintId === focusedSprint.id) : []
  const backlogStories = stories.filter(story => !story.sprintId)
  const otherSprintStories = stories.filter(story => story.sprintId && story.sprintId !== focusedSprint?.id)
  const completed = stories.filter(story => story.status === 'Concluído').length
  const progress = stories.length ? Math.round(completed / stories.length * 100) : 0

  useEffect(() => {
    setProjectStatus(project.status)
  }, [project.id, project.status])

  useEffect(() => {
    setPendingStoryEdits(current => {
      const next = { ...current }
      Object.entries(current).forEach(([storyId, edit]) => {
        const remote = baseStories.find(story => story.id === storyId)
        if (!remote) return
        const synchronized = Object.entries(edit).every(([key, value]) => remote[key as keyof Story] === value)
        if (synchronized) delete next[storyId]
      })
      return next
    })
  }, [baseStories])

  const updateProjectStatus = async (status: Project['status']) => {
    const previous = projectStatus
    setProjectStatus(status)
    try {
      await crmRepository.updateProjectStatus(project.id, status)
      void reload()
    } catch (cause) {
      setProjectStatus(previous)
      setStorySaveError(cause instanceof Error ? cause.message : 'Não foi possível atualizar o projeto.')
    }
  }

  const updateStory = async (story: Story, values: Partial<Story>) => {
    setSavingStoryId(story.id)
    setStorySaveError('')
    setPendingStoryEdits(current => ({ ...current, [story.id]: { ...current[story.id], ...values } }))
    try {
      await crmRepository.updateStory(story.id, { projectId: story.projectId, sprintId: values.sprintId ?? story.sprintId, quoteItemId: story.quoteItemId, serviceId: story.serviceId, title: story.title, description: story.description, status: values.status ?? story.status, priority: story.priority, assignee: story.assignee, startDate: story.startDate, dueDate: story.dueDate, position: story.position })
      void reload()
    } catch (cause) {
      setPendingStoryEdits(current => {
        const next = { ...current }
        delete next[story.id]
        return next
      })
      setStorySaveError(cause instanceof Error ? cause.message : 'Não foi possível atualizar a história.')
    } finally { setSavingStoryId(null) }
  }
  const createSprint = async () => {
    const name = sprintForm.name.trim() || `Sprint ${sprints.length + 1}`
    setCreatingSprint(true)
    setSprintError('')
    try {
      await crmRepository.createSprint({ projectId: project.id, name, goal: sprintForm.goal, startDate: sprintForm.startDate, endDate: addDays(sprintForm.startDate, Math.max(1, sprintForm.durationDays) - 1), status: sprints.length ? 'Planejada' : 'Ativa', durationDays: Math.max(1, sprintForm.durationDays) })
      setSprintForm({ name: '', goal: '', startDate: sprintForm.startDate, durationDays: 15 })
      setSprintFormOpen(false)
      await reload()
    } catch (cause) {
      setSprintError(cause instanceof Error ? cause.message : 'Não foi possível criar a sprint.')
    } finally { setCreatingSprint(false) }
  }
  const createFirstSprint = async () => {
    setCreatingSprint(true)
    setSprintError('')
    try {
      const startDate = project.startDate || iso(new Date())
      await crmRepository.createSprint({ projectId: project.id, name: 'Sprint 1', goal: 'Iniciar as histórias do projeto.', startDate, endDate: addDays(startDate, 14), status: 'Ativa', durationDays: 15 })
      await reload()
    } catch (cause) {
      setSprintError(cause instanceof Error ? cause.message : 'Não foi possível criar a sprint.')
    } finally { setCreatingSprint(false) }
  }
  const addActivity = async () => {
    if (!activity.trim()) return
    setBusy(true)
    try { await crmRepository.createActivity({ entityType: 'project', entityId: project.id, type: 'comment', message: activity.trim() }); setActivity(''); await reload() } finally { setBusy(false) }
  }
  const storyTitle = (story: Story) => story.title.startsWith('servicos-') ? data.services.find(service => service.id === story.serviceId)?.name ?? story.title : story.title
  const renderStory = (story: Story) => {
    const storyActivities = activities.filter(item => item.entityId === story.id)
    const title = storyTitle(story)
    return <article className={`crm-workspace-story ${expanded === story.id ? 'is-open' : ''}`} key={story.id}>
      <div className="crm-workspace-story-main">
        <button type="button" className="crm-workspace-story-open" onClick={() => setExpanded(expanded === story.id ? null : story.id)}><i className={`crm-story-status crm-story-status-${story.status.toLowerCase().replace(/ /g, '-')}`} aria-hidden="true" /><span><strong>{title}</strong><small>{story.description && story.description !== title ? story.description : 'Sem descrição'}</small></span></button>
        <div className="crm-workspace-story-controls"><span className="crm-story-sprint-tag">{story.sprintId ? 'Sprint' : 'Backlog'}</span><select aria-label={`Status de ${title}`} aria-busy={savingStoryId === story.id} value={story.status} disabled={savingStoryId === story.id} onChange={event => void updateStory(story, { status: event.target.value as WorkStatus })}>{statuses.map(status => <option key={status}>{status}</option>)}</select></div>
      </div>
      {expanded === story.id && <div className="crm-workspace-story-details"><label>Sprint<select value={story.sprintId || ''} onChange={event => void updateStory(story, { sprintId: event.target.value || undefined })}><option value="">Backlog</option>{sprints.map(sprint => <option key={sprint.id} value={sprint.id}>{sprint.name}</option>)}</select></label>{storyActivities.length ? storyActivities.map(item => <p className="crm-workspace-activity" key={item.id}><MessageSquare size={13} />{item.message}</p>) : <span className="crm-story-empty-detail">Nenhuma atividade registrada nesta história.</span>}</div>}
    </article>
  }
  const openSprintForm = () => {
    setSprintError('')
    setSprintFormOpen(true)
    setSprintForm(current => ({ ...current, startDate: current.startDate || iso(new Date()), durationDays: current.durationDays || 15 }))
  }

  return <div className="crm-project-workspace">
        <header className="crm-workspace-header"><button className="crm-button secondary" onClick={close}><ArrowLeft size={16} /> Projetos</button><div><small>PROJETO · {project.epicKey || project.id}</small><h1>{project.name}</h1><p>{project.clientName} · {stories.length} histórias · {completed} concluídas</p></div><div className="crm-workspace-header-actions"><select aria-label="Etapa do projeto" value={projectStatus} onChange={event => void updateProjectStatus(event.target.value as Project['status'])}><option>Backlog</option><option>Briefing</option><option>Em produção</option><option>Em revisão</option><option>Concluído</option><option>Arquivo</option></select><button className="crm-button secondary" onClick={reload} aria-label="Atualizar projeto"><RefreshCw size={15} /></button></div></header>
    <nav className="crm-workspace-tabs" aria-label="Seções do projeto">{(['Trabalho', 'Sprints', 'Atividades'] as const).map(item => <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>)}</nav>
    <main className="crm-workspace-body">
      {tab === 'Trabalho' && <><section className="crm-workspace-focus"><div><span className="crm-eyebrow">Em foco</span><strong>{focusedSprint?.name ?? 'Backlog do projeto'}</strong><p>{focusedSprint ? `${focusedStories.length} histórias nesta sprint` : 'Crie uma sprint para organizar as histórias.'}</p></div><div className="crm-workspace-focus-progress"><strong>{progress}%</strong><span>concluído</span></div></section><section className="crm-workspace-panel crm-work-panel"><div className="crm-panel-heading"><div><h2>Histórias</h2><p>Abra uma história para atribuir sprint e acompanhar atividades.</p></div><button className="crm-button secondary" onClick={() => setTab('Sprints')}>{focusedSprint ? 'Gerenciar sprints' : 'Criar sprint'}</button></div>{storySaveError && <div className="crm-inline-error" role="alert">{storySaveError}</div>}{focusedStories.length ? <><h3 className="crm-work-section-label">Sprint em foco</h3>{focusedStories.map(renderStory)}</> : <div className="crm-empty crm-work-empty"><CalendarDays size={22} /><strong>{focusedSprint ? 'Nenhuma história nesta sprint' : 'Nenhuma sprint criada'}</strong><span>{focusedSprint ? 'Mova histórias do backlog para começar. O backlog aparece logo abaixo.' : 'Comece com um ciclo de 15 dias.'}</span>{!focusedSprint && <button className="crm-button primary" onClick={() => { setTab('Sprints'); void createFirstSprint() }} disabled={creatingSprint}>{creatingSprint ? <><LoaderCircle className="crm-spin" size={15} /> Criando…</> : 'Criar sprint de 15 dias'}</button>}</div>}{backlogStories.length > 0 && <div className="crm-work-section"><div className="crm-work-section-heading"><h3>Backlog</h3><span>{backlogStories.length} histórias</span></div>{backlogStories.map(renderStory)}</div>}{otherSprintStories.length > 0 && <div className="crm-work-section"><div className="crm-work-section-heading"><h3>Outras sprints</h3><span>{otherSprintStories.length} histórias</span></div>{otherSprintStories.map(renderStory)}</div>}</section></>}
      {tab === 'Sprints' && <section className="crm-workspace-panel"><div className="crm-panel-heading"><div><h2>Sprints</h2><p>Ciclos de 15 dias para organizar a execução.</p></div><button className="crm-button primary" onClick={openSprintForm} disabled={creatingSprint}><Plus size={15} /> Nova sprint</button></div>{creatingSprint && <div className="crm-sprint-loading" role="status"><LoaderCircle className="crm-spin" size={16} /><span>Criando sprint e atualizando o projeto…</span></div>}{sprintError && <div className="crm-inline-error" role="alert">{sprintError}</div>}{sprintFormOpen && <div className="crm-sprint-form"><div className="crm-form-grid"><label>Nome<input placeholder={`Sprint ${sprints.length + 1}`} value={sprintForm.name} onChange={event => setSprintForm({ ...sprintForm, name: event.target.value })} disabled={creatingSprint} /></label><label>Objetivo<input placeholder="O que será entregue?" value={sprintForm.goal} onChange={event => setSprintForm({ ...sprintForm, goal: event.target.value })} disabled={creatingSprint} /></label><label>Início<input type="date" value={sprintForm.startDate} onChange={event => setSprintForm({ ...sprintForm, startDate: event.target.value })} disabled={creatingSprint} /></label><label>Duração<input type="number" min="1" value={sprintForm.durationDays} onChange={event => setSprintForm({ ...sprintForm, durationDays: Number(event.target.value) })} disabled={creatingSprint} /></label></div><div className="crm-form-actions"><button className="crm-button secondary" onClick={() => setSprintFormOpen(false)} disabled={creatingSprint}>Cancelar</button><button className="crm-button primary" onClick={() => void createSprint()} disabled={creatingSprint}>{creatingSprint ? 'Salvando…' : 'Salvar sprint'}</button></div></div>}{sprints.length ? <div className="crm-sprint-grid">{sprints.map(sprint => <article className="crm-sprint-card" key={sprint.id}><div className="crm-sprint-card-top"><span><Clock3 size={15} />{sprint.name}</span><select aria-label={`Status de ${sprint.name}`} value={sprint.status} onChange={event => void crmRepository.updateSprint(sprint.id, { ...sprint, status: event.target.value as Sprint['status'] }).then(reload)}>{sprintStatuses.map(status => <option key={status}>{status}</option>)}</select></div><strong>{humanDate(sprint.startDate)} — {humanDate(sprint.endDate)}</strong><p>{sprint.goal || 'Sem objetivo definido.'}</p><small>{stories.filter(story => story.sprintId === sprint.id).length} histórias · {sprint.durationDays} dias</small></article>)}</div> : <div className="crm-empty"><CalendarDays size={22} /><strong>Nenhuma sprint criada</strong><span>Comece com um ciclo de 15 dias.</span><button className="crm-button primary" onClick={() => void createFirstSprint()} disabled={creatingSprint}>{creatingSprint ? <><LoaderCircle className="crm-spin" size={15} /> Criando sprint…</> : 'Criar sprint de 15 dias'}</button></div>}</section>}
      {tab === 'Atividades' && <section className="crm-workspace-panel"><div className="crm-panel-heading"><div><h2>Atividades</h2><p>Registre decisões, comentários e links do projeto.</p></div></div><textarea className="crm-workspace-activity-input" value={activity} onChange={event => setActivity(event.target.value)} placeholder="Adicionar comentário ou link..." /><button className="crm-button primary" disabled={busy || !activity.trim()} onClick={() => void addActivity()}>{busy ? 'Registrando…' : 'Registrar atividade'}</button><div className="crm-activity-feed">{activities.filter(item => item.entityType === 'project').map(item => <div key={item.id}><small>{item.author} · {new Date(item.createdAt).toLocaleString('pt-BR')}</small><span>{item.message}</span></div>)}</div></section>}
    </main>
  </div>
}

"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { api, type TaskData, type ProjectData, type TaskDependencyData, type TaskBlockerData } from "@/lib/api-client";
import { PRIORITY_CONFIG, TASK_STATUS_CONFIG } from "@/lib/constants";
import { getPriority, getTaskStatus } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, CalendarDays, Hash, Edit3, Trash2, Save, X, Timer, ListChecks, Plus, Square, Link2, AlertTriangle } from "lucide-react";
import Link from "next/link";

interface PageProps { params: Promise<{ id: string }>; }

export default function TaskDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { data: tasks = [], mutate } = useSWR<TaskData[]>("tasks", api.getTasks);
  const { data: projects = [] } = useSWR<ProjectData[]>("projects", api.getProjects);
  const { data: checklist = [], mutate: mutateChecklist } = useSWR(`task-checklist-${id}`, () => api.getChecklist(id));
  const { data: timeEntries = [], mutate: mutateTimeEntries } = useSWR(`task-time-${id}`, () => api.getTimeEntries(id));
  const { data: dependencies = [], mutate: mutateDependencies } = useSWR<TaskDependencyData[]>(`task-dependencies-${id}`, () => api.getDependencies(id));
  const { data: blockers = [], mutate: mutateBlockers } = useSWR<TaskBlockerData[]>(`task-blockers-${id}`, () => api.getBlockers(id));
  const task = tasks.find(t => t.id === id);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ title:"",content:"",projectId:"",priority:"medium",status:"todo",startDate:"",dueDate:"",tags:"" });

  if (!task) return <div className="p-6 text-sm text-muted-foreground">任务未找到</div>;

  const prio = getPriority(task.priority);
  const st = getTaskStatus(task.status);

  const startEdit = () => { setForm({ title:task.title, content:task.content, projectId:task.projectId ?? "", priority:task.priority, status:task.status, startDate:task.startDate?.split("T")[0]||"", dueDate:task.dueDate?.split("T")[0]||"", tags:(task.tags||[]).join(", ") }); setEditing(true); };

  const handleSave = async () => {
    if (form.startDate && form.dueDate && form.dueDate < form.startDate) { alert("截止日期不能早于开始日期"); return; }
    await api.updateTask(id, { title:form.title, content:form.content, projectId:form.projectId, priority:form.priority, status:form.status, startDate:form.startDate||null, dueDate:form.dueDate||null, tags:form.tags?form.tags.split(",").map((s:string)=>s.trim()).filter(Boolean):[] });
    setEditing(false); mutate();
  };

  const handleDelete = async () => { if (confirm("确定删除？")) { await api.deleteTask(id); mutate(); router.push("/tasks"); } };

  return (
    <div className="space-y-6 p-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <Link href="/tasks"><ArrowLeft className="h-5 w-5 text-muted-foreground hover:text-foreground" /></Link>
        <div className="flex gap-1">
          {editing ? <><Button variant="ghost" size="sm" onClick={()=>setEditing(false)}><X className="mr-1 h-4 w-4" />取消</Button><Button size="sm" onClick={handleSave}><Save className="mr-1 h-4 w-4" />保存</Button></> : <><Button variant="ghost" size="icon" className="h-8 w-8" onClick={startEdit}><Edit3 className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-red-400" onClick={handleDelete}><Trash2 className="h-4 w-4" /></Button></>}
        </div>
      </div>

      {editing ? (
        <Card><CardContent className="p-4 space-y-4">
          <div><label className="text-xs font-medium text-muted-foreground">标题</label><Input value={form.title} onChange={e=>setForm({...form,title:e.target.value})} className="mt-1 h-9 text-sm" /></div>
          <div><label className="text-xs font-medium text-muted-foreground">描述</label><Textarea value={form.content} onChange={e=>setForm({...form,content:e.target.value})} className="mt-1 text-xs min-h-[100px]" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-medium text-muted-foreground">项目</label><Select value={form.projectId || "__inbox__"} onValueChange={v=>setForm({...form,projectId:v === "__inbox__" ? "" : (v ?? "")})}><SelectTrigger className="mt-1 h-10 text-sm"><SelectValue placeholder="选择项目" /></SelectTrigger><SelectContent><SelectItem value="__inbox__">收件箱</SelectItem>{projects.map(p=><SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
            <div><label className="text-xs font-medium text-muted-foreground">优先级</label><Select value={form.priority} onValueChange={v=>setForm({...form,priority:v??"medium"})}><SelectTrigger className="mt-1 h-10 text-sm"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(PRIORITY_CONFIG).map(([k,v])=><SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent></Select></div>
            <div><label className="text-xs font-medium text-muted-foreground">状态</label><Select value={form.status} onValueChange={v=>setForm({...form,status:v??"todo"})}><SelectTrigger className="mt-1 h-10 text-sm"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(TASK_STATUS_CONFIG).map(([k,v])=><SelectItem key={k} value={k}>{v.label}</SelectItem>)}</SelectContent></Select></div>
            <div><label className="text-xs font-medium text-muted-foreground">标签</label><Input placeholder="逗号分隔" value={form.tags} onChange={e=>setForm({...form,tags:e.target.value})} className="mt-1 h-10 text-sm" /></div>
            <div><label className="text-xs font-medium text-muted-foreground">开始日期</label><Input type="date" value={form.startDate} onChange={e=>setForm({...form,startDate:e.target.value})} className="mt-1 h-10 text-sm" /></div>
            <div><label className="text-xs font-medium text-muted-foreground">截止日期</label><Input type="date" value={form.dueDate} onChange={e=>setForm({...form,dueDate:e.target.value})} className="mt-1 h-10 text-sm" /></div>
          </div>
        </CardContent></Card>
      ) : (
        <>
          <div>
            <div className="flex items-center gap-3 mb-2"><span className={`h-3 w-3 rounded-full ${prio.dot}`} /><h1 className="text-xl font-semibold">{task.title}</h1><Badge variant="outline" className={st.color}><span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${st.dot}`} />{st.label}</Badge></div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {task.projectId ? <Link href={`/projects/${task.projectId}`}><Badge variant="outline" className="text-[10px]" style={{borderColor:task.project.color+"40",color:task.project.color}}>{task.project.name}</Badge></Link> : <Badge variant="outline" className="text-[10px]">收件箱</Badge>}
              <Badge variant="outline" className="text-[10px]">{prio.label}优先级</Badge>
              {task.startDate && <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{task.startDate.split("T")[0]}</span>}
              {task.dueDate && <span className="flex items-center gap-1">→ {task.dueDate.split("T")[0]}</span>}
            </div>
          </div>
          {task.content && <Card><CardContent className="p-4"><p className="text-sm whitespace-pre-wrap">{task.content}</p></CardContent></Card>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card><CardContent className="p-3 text-center"><p className="text-xs font-medium">{prio.label}</p><p className="text-[10px] text-muted-foreground">优先级</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-xs font-medium">{st.label}</p><p className="text-[10px] text-muted-foreground">状态</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-xs font-medium">{task.createdAt?.split("T")[0]||"—"}</p><p className="text-[10px] text-muted-foreground">创建</p></CardContent></Card>
            <Card><CardContent className="p-3 text-center"><p className="text-xs font-medium">{task.completedAt?.split("T")[0]||"—"}</p><p className="text-[10px] text-muted-foreground">完成</p></CardContent></Card>
          </div>
          {(task.tags||[]).length>0 && <div className="flex flex-wrap items-center gap-1.5"><Hash className="h-3.5 w-3.5 text-muted-foreground" />{task.tags.map(tag=><Badge key={tag} variant="outline" className="text-[10px] text-blue-400">{tag}</Badge>)}</div>}
          <TaskExecutionPanel taskId={id} allTasks={tasks} checklist={checklist} timeEntries={timeEntries} dependencies={dependencies} blockers={blockers} mutateChecklist={mutateChecklist} mutateTimeEntries={mutateTimeEntries} mutateDependencies={mutateDependencies} mutateBlockers={mutateBlockers} />
                  </>
      )}
    </div>
  );
}

function TaskExecutionPanel({ taskId, allTasks, checklist, timeEntries, dependencies, blockers, mutateChecklist, mutateTimeEntries, mutateDependencies, mutateBlockers }: { taskId: string; allTasks: TaskData[]; checklist: { id: string; title: string; done: boolean; position: number }[]; timeEntries: { id: string; startedAt: string; endedAt: string | null; durationMinutes: number; note: string }[]; dependencies: TaskDependencyData[]; blockers: TaskBlockerData[]; mutateChecklist: () => Promise<unknown>; mutateTimeEntries: () => Promise<unknown>; mutateDependencies: () => Promise<unknown>; mutateBlockers: () => Promise<unknown> }) {
  const [newItem, setNewItem] = useState("");
  const [dependencyTaskId, setDependencyTaskId] = useState("");
  const [newBlocker, setNewBlocker] = useState("");
  const [timerBusy, setTimerBusy] = useState(false);
  const active = timeEntries.find((entry) => !entry.endedAt);
  const totalMinutes = timeEntries.reduce((sum, entry) => sum + entry.durationMinutes, 0);

  const saveItems = async (items: { id?: string; title: string; done: boolean }[]) => { await api.saveChecklist(taskId, items); await mutateChecklist(); };
  const toggleItem = async (itemId: string) => saveItems(checklist.map((item) => ({ id: item.id, title: item.title, done: item.id === itemId ? !item.done : item.done })));
  const addItem = async () => { if (!newItem.trim()) return; await saveItems([...checklist.map((item) => ({ id: item.id, title: item.title, done: item.done })), { title: newItem.trim(), done: false }]); setNewItem(""); };
  const toggleTimer = async () => { setTimerBusy(true); try { if (active) await api.stopTimer(taskId); else await api.startTimer(taskId); await mutateTimeEntries(); } finally { setTimerBusy(false); } };
  const availableDependencies = allTasks.filter((candidate) => candidate.id !== taskId && !dependencies.some((dependency) => dependency.dependsOnTaskId === candidate.id));
  const addDependency = async () => { if (!dependencyTaskId) return; await api.addDependency(taskId, dependencyTaskId); setDependencyTaskId(""); await mutateDependencies(); };
  const removeDependency = async (dependsOnTaskId: string) => { await api.removeDependency(taskId, dependsOnTaskId); await mutateDependencies(); };
  const addBlocker = async () => { if (!newBlocker.trim()) return; await api.createBlocker(taskId, { title: newBlocker.trim() }); setNewBlocker(""); await mutateBlockers(); };
  const toggleBlocker = async (blocker: TaskBlockerData) => { await api.updateBlocker(taskId, blocker.id, { status: blocker.status === "resolved" ? "open" : "resolved" }); await mutateBlockers(); };

  return <div className="grid gap-4 md:grid-cols-2">
    <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><ListChecks className="h-4 w-4" />子任务清单</CardTitle></CardHeader><CardContent className="space-y-2">
      {checklist.length === 0 && <p className="text-xs text-muted-foreground">还没有子任务。</p>}
      {checklist.map((item) => <label key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={item.done} onChange={() => void toggleItem(item.id)} /> <span className={item.done ? "line-through text-muted-foreground" : ""}>{item.title}</span></label>)}
      <div className="flex gap-2"><Input aria-label="新建子任务" value={newItem} onChange={(event) => setNewItem(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void addItem(); }} placeholder="添加子任务…" className="h-8 text-xs" /><Button size="icon" className="h-8 w-8" aria-label="添加子任务" onClick={() => void addItem()}><Plus className="h-3.5 w-3.5" /></Button></div>
    </CardContent></Card>
    <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Timer className="h-4 w-4" />专注计时</CardTitle></CardHeader><CardContent className="space-y-2">
      <p className="text-xs text-muted-foreground">已记录 {Math.floor(totalMinutes / 60)} 小时 {totalMinutes % 60} 分钟</p>
      <Button size="sm" variant={active ? "destructive" : "default"} disabled={timerBusy} onClick={() => void toggleTimer()}>{active ? <><Square className="mr-1 h-3.5 w-3.5" />停止计时</> : <><Timer className="mr-1 h-3.5 w-3.5" />开始计时</>}</Button>
      {active && <span className="ml-2 text-[10px] text-emerald-400">计时中 · {new Date(active.startedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })} 开始</span>}
    </CardContent></Card>
    <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Link2 className="h-4 w-4" />前置依赖</CardTitle></CardHeader><CardContent className="space-y-2">
      {dependencies.length === 0 && <p className="text-xs text-muted-foreground">暂无前置依赖。</p>}
      {dependencies.map((dependency) => <div key={dependency.dependsOnTaskId} className="flex items-center gap-2 rounded border border-border/60 px-2 py-1.5 text-xs"><span className="min-w-0 flex-1 truncate">{dependency.dependsOnTitle}<span className="ml-1 text-[10px] text-muted-foreground">({dependency.dependsOnStatus})</span></span><Button variant="ghost" size="icon" className="h-6 w-6" aria-label={`移除依赖 ${dependency.dependsOnTitle}`} onClick={() => void removeDependency(dependency.dependsOnTaskId)}><X className="h-3 w-3" /></Button></div>)}
      <div className="flex gap-2"><Select value={dependencyTaskId || "__none__"} onValueChange={(value) => setDependencyTaskId(value === "__none__" ? "" : value ?? "")}><SelectTrigger className="h-8 flex-1 text-xs"><SelectValue placeholder="选择前置任务" /></SelectTrigger><SelectContent><SelectItem value="__none__">选择前置任务</SelectItem>{availableDependencies.map((candidate) => <SelectItem key={candidate.id} value={candidate.id}>{candidate.title}</SelectItem>)}</SelectContent></Select><Button size="sm" className="h-8" disabled={!dependencyTaskId} onClick={() => void addDependency()}><Plus className="mr-1 h-3 w-3" />添加</Button></div>
    </CardContent></Card>
    <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><AlertTriangle className="h-4 w-4" />阻塞项</CardTitle></CardHeader><CardContent className="space-y-2">
      {blockers.length === 0 && <p className="text-xs text-muted-foreground">暂无阻塞项。</p>}
      {blockers.map((blocker) => <div key={blocker.id} className="flex items-center gap-2 rounded border border-border/60 px-2 py-1.5 text-xs"><button aria-label={`${blocker.status === "resolved" ? "重新打开" : "解决"}阻塞项 ${blocker.title}`} onClick={() => void toggleBlocker(blocker)} className={`h-4 w-4 shrink-0 rounded-full border-2 ${blocker.status === "resolved" ? "border-emerald-500 bg-emerald-500" : "border-amber-400"}`} /><span className={`min-w-0 flex-1 truncate ${blocker.status === "resolved" ? "text-muted-foreground line-through" : ""}`}>{blocker.title}</span></div>)}
      <div className="flex gap-2"><Input aria-label="新的阻塞项" value={newBlocker} onChange={(event) => setNewBlocker(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void addBlocker(); }} placeholder="记录当前阻塞…" className="h-8 text-xs" /><Button size="icon" className="h-8 w-8" aria-label="添加阻塞项" onClick={() => void addBlocker()}><Plus className="h-3.5 w-3.5" /></Button></div>
    </CardContent></Card>
  </div>;
}

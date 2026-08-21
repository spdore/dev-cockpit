"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { Lightbulb, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, type ProjectData } from "@/lib/api-client";
import { parseCaptureInput } from "@/lib/task-parser";

interface QuickCaptureProps { onCapture?: (data: TaskFormData) => void | Promise<void>; }
export interface TaskFormData { title: string; content: string; projectId: string; priority: string; status: string; startDate: string; dueDate: string; tags: string; }

/** Global quick capture drawer. Ctrl/Cmd+Shift+N and the command palette open it. */
export function QuickCapture({ onCapture }: QuickCaptureProps) {
  const { data: projects = [], mutate } = useSWR<ProjectData[]>("projects", api.getProjects);
  const [show, setShow] = useState(false);
  const [raw, setRaw] = useState("");
  const [projectId, setProjectId] = useState("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const open = () => setShow(true);
    window.addEventListener("devcockpit:quick-capture", open);
    return () => window.removeEventListener("devcockpit:quick-capture", open);
  }, []);

  useEffect(() => { if (show) setTimeout(() => inputRef.current?.focus(), 0); }, [show]);

  const parsed = useMemo(() => parseCaptureInput(raw), [raw]);
  const matchedProject = parsed.project ? projects.find((project) => project.name.toLowerCase().includes(parsed.project!.toLowerCase())) : undefined;

  const submit = async () => {
    if (!parsed.text.trim() || saving) return;
    setSaving(true);
    const data: TaskFormData = { title: parsed.text, content: "", projectId: projectId || matchedProject?.id || "", priority: parsed.priority === "紧急" ? "urgent" : parsed.priority === "高" ? "high" : parsed.priority === "低" ? "low" : "medium", status: "inbox", startDate: "", dueDate: "", tags: parsed.tags.join(",") };
    try { if (onCapture) await onCapture(data); else await api.createTask({ title: data.title, projectId: data.projectId || null, priority: data.priority, status: data.status, tags: parsed.tags }); await mutate(); setRaw(""); setProjectId(""); setShow(false); } finally { setSaving(false); }
  };

  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/30 p-4 pt-[18vh]" role="dialog" aria-modal="true" aria-label="快速捕获">
      <div className="w-full max-w-xl rounded-xl border border-border bg-background p-4 shadow-2xl">
        <div className="mb-3 flex items-center gap-2"><Lightbulb className="h-4 w-4 text-amber-400" /><h2 className="text-sm font-semibold">快速捕获</h2><Button variant="ghost" size="icon" className="ml-auto h-7 w-7" aria-label="关闭快速捕获" onClick={() => setShow(false)}><X className="h-4 w-4" /></Button></div>
        <Input ref={inputRef} value={raw} onChange={(event) => setRaw(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void submit(); if (event.key === "Escape") setShow(false); }} placeholder="修复登录页 #bug @项目 !高" className="h-11" />
        <div className="mt-3 flex items-center gap-2">
          <Select value={projectId} onValueChange={(value) => { if (value) setProjectId(value); }}><SelectTrigger className="h-8 flex-1 text-xs"><SelectValue placeholder={matchedProject ? `匹配：${matchedProject.name}` : "归属项目（可选）"} /></SelectTrigger><SelectContent>{projects.map((project) => <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>)}</SelectContent></Select>
          <Button size="sm" onClick={() => void submit()} disabled={!parsed.text.trim() || saving}>{saving ? "保存中…" : "放入收件箱"}</Button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">支持 #标签、@项目、!紧急/!高/!中/!低；未指定项目的任务进入收件箱。</p>
      </div>
    </div>
  );
}

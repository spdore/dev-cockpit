"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { ArrowLeft, Save } from "lucide-react";
import { api, type WeeklyReviewData } from "@/lib/api-client";
import { getWeekStart, toLocalDateString, formatWeekRange } from "@/shared/date-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

const monday = getWeekStart();
const weekStart = toLocalDateString(monday);
const EMPTY_REVIEW: WeeklyReviewData = { id: "", weekStart, goals: "", wins: "", blockers: "", nextFocus: "" };

export default function WeeklyReviewPage() {
  const { data, mutate, isLoading } = useSWR<WeeklyReviewData | null>(`weekly-review-${weekStart}`, () => api.getWeeklyReview(weekStart));
  const [draft, setDraft] = useState<WeeklyReviewData | null>(null);
  const [saved, setSaved] = useState(false);
  const form = draft ?? data ?? EMPTY_REVIEW;
  const setField = (field: keyof Pick<WeeklyReviewData, "goals" | "wins" | "blockers" | "nextFocus">, value: string) => {
    setSaved(false);
    setDraft({ ...form, [field]: value });
  };
  const save = async () => {
    const payload = { weekStart: form.weekStart, goals: form.goals, wins: form.wins, blockers: form.blockers, nextFocus: form.nextFocus };
    await api.saveWeeklyReview(payload);
    await mutate();
    setDraft(null);
    setSaved(true);
  };

  return <div className="max-w-3xl space-y-6 p-4 md:p-6">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3"><Link href="/dashboard" aria-label="返回仪表盘"><ArrowLeft className="h-5 w-5 text-muted-foreground" /></Link><div><h1 className="text-xl font-semibold">周复盘</h1><p className="text-sm text-muted-foreground">本周 · {formatWeekRange(monday)} · 从记录中提炼下一步</p></div></div>
      <Button size="sm" onClick={() => void save()} disabled={isLoading}><Save className="mr-1 h-4 w-4" />保存</Button>
    </div>
    {saved && <p className="text-xs text-emerald-400">已保存本周复盘。</p>}
    <div className="grid gap-4 md:grid-cols-2">
      <ReviewCard title="本周目标" value={form.goals} placeholder="本周最重要的 1–3 个目标…" onChange={(value) => setField("goals", value)} />
      <ReviewCard title="本周成果" value={form.wins} placeholder="完成了什么？哪些做法值得保留？" onChange={(value) => setField("wins", value)} />
      <ReviewCard title="阻塞与偏差" value={form.blockers} placeholder="哪些事情没有按计划推进？原因是什么？" onChange={(value) => setField("blockers", value)} />
      <ReviewCard title="下周聚焦" value={form.nextFocus} placeholder="下周的第一步和明确产出是什么？" onChange={(value) => setField("nextFocus", value)} />
    </div>
  </div>;
}

function ReviewCard({ title, value, placeholder, onChange }: { title: string; value: string; placeholder: string; onChange: (value: string) => void }) {
  return <Card><CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader><CardContent><Textarea value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="min-h-32 text-sm" /></CardContent></Card>;
}

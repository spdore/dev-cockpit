"use client";

import Link from "next/link";
import useSWR from "swr";
import { ArrowLeft, History } from "lucide-react";
import { api, type AuditLogData } from "@/lib/api-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ACTION_LABELS: Record<string, string> = { create: "创建", update: "更新", toggle: "切换状态", delete: "删除", archive: "归档", restore: "恢复", clear_focus: "取消聚焦", upsert: "保存" };

export default function AuditPage() {
  const { data: logs = [], isLoading } = useSWR<AuditLogData[]>("audit-logs", api.getAuditLogs);
  return <div className="max-w-5xl space-y-6 p-4 md:p-6">
    <div className="flex items-center gap-3"><Link href="/settings" aria-label="返回设置"><ArrowLeft className="h-5 w-5 text-muted-foreground" /></Link><div><h1 className="flex items-center gap-2 text-xl font-semibold"><History className="h-5 w-5" />操作记录</h1><p className="text-sm text-muted-foreground">记录关键数据变更，帮助定位误操作和 AI 执行动作。</p></div></div>
    <Card><CardHeader className="pb-2"><CardTitle className="text-sm">最近 100 条</CardTitle></CardHeader><CardContent>{isLoading ? <p className="text-xs text-muted-foreground">加载中…</p> : logs.length === 0 ? <p className="text-xs text-muted-foreground">暂无操作记录。</p> : <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-xs"><thead className="text-muted-foreground"><tr><th className="pb-2 font-normal">时间</th><th className="pb-2 font-normal">动作</th><th className="pb-2 font-normal">对象</th><th className="pb-2 font-normal">来源</th><th className="pb-2 font-normal">变更摘要</th></tr></thead><tbody>{logs.map((log) => <tr key={log.id} className="border-t border-border/50"><td className="py-2 whitespace-nowrap text-muted-foreground">{new Date(log.createdAt).toLocaleString("zh-CN")}</td><td className="py-2">{ACTION_LABELS[log.action] ?? log.action}</td><td className="py-2">{log.entityType} {log.entityId ? `· ${log.entityId}` : ""}</td><td className="py-2 text-muted-foreground">{log.source}</td><td className="max-w-[280px] truncate text-muted-foreground">{log.after ? JSON.stringify(log.after) : "—"}</td></tr>)}</tbody></table></div>}</CardContent></Card>
  </div>;
}

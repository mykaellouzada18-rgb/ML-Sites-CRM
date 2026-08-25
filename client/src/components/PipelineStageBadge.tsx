import { Badge } from "@/components/ui/badge";
import { stageLabel } from "@/lib/crm-format";
import type { PipelineStage } from "@shared/crm";

const tones: Record<string, string> = {
  novo: "border-zinc-700 bg-zinc-800 text-zinc-200",
  contato_inicial: "border-sky-900/70 bg-sky-950/60 text-sky-300",
  aguardando_resposta: "border-amber-900/70 bg-amber-950/50 text-amber-300",
  interessado: "border-violet-900/70 bg-violet-950/50 text-violet-300",
  qualificado: "border-indigo-900/70 bg-indigo-950/50 text-indigo-300",
  negociacao: "border-orange-900/70 bg-orange-950/50 text-orange-300",
  proposta_enviada: "border-cyan-900/70 bg-cyan-950/50 text-cyan-300",
  ganho: "border-emerald-900/70 bg-emerald-950/50 text-emerald-300",
  perdido: "border-rose-900/70 bg-rose-950/50 text-rose-300",
};

export default function PipelineStageBadge({ stage, compact = false }: { stage: PipelineStage; compact?: boolean }) {
  return <Badge variant="outline" className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${tones[stage]} ${compact ? "px-2 py-0.5 text-[9px]" : ""}`}>{stageLabel(stage)}</Badge>;
}

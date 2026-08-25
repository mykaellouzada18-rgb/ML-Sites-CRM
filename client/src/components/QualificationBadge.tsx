import { QUALIFICATION_LEVEL_META, type QualificationLevel } from "@shared/crm";
import type { QualificationFactor } from "@shared/crm-rules";

type QualificationSummary = { score: number; classification: QualificationLevel; factors: QualificationFactor[] };

const toneClasses: Record<QualificationLevel, string> = {
  baixa: "border-stone-600/50 bg-stone-500/10 text-stone-300",
  media: "border-amber-700/40 bg-amber-500/10 text-amber-200",
  alta: "border-[#d4af6a]/45 bg-[#d4af6a]/10 text-[#f4d998]",
  prioridade_maxima: "border-emerald-700/40 bg-emerald-500/10 text-emerald-200",
};

export function QualificationBadge({ qualification, compact = false }: { qualification: QualificationSummary; compact?: boolean }) {
  const label = QUALIFICATION_LEVEL_META[qualification.classification].label;
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.09em] ${toneClasses[qualification.classification]}`} title={`${label}: ${qualification.score} pontos`}>
    <span className="font-serif text-sm leading-none">{qualification.score}</span>
    {!compact && <span>{label}</span>}
  </span>;
}

export function QualificationFactors({ factors, limit = 2, emptyLabel = "Sem critérios ativos" }: { factors: QualificationFactor[]; limit?: number; emptyLabel?: string }) {
  const visibleFactors = factors.slice(0, limit);
  if (!visibleFactors.length) return <span className="text-xs text-stone-600">{emptyLabel}</span>;
  return <div className="flex flex-wrap gap-1.5">{visibleFactors.map(factor => <span key={factor.key} className="rounded-md border border-white/8 bg-white/[.035] px-2 py-1 text-[10px] text-stone-400">+{factor.points} {factor.label}</span>)}{factors.length > visibleFactors.length && <span className="rounded-md border border-white/8 bg-white/[.035] px-2 py-1 text-[10px] text-stone-500">+{factors.length - visibleFactors.length} critério{factors.length - visibleFactors.length === 1 ? "" : "s"}</span>}</div>;
}

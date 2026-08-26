import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { buildProspectingWhatsAppUrl } from "@shared/prospecting-whatsapp";
import { ExternalLink, Instagram, Loader2, MapPin, MessageCircle, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type ProspectingResult = {
  id: number;
  name: string;
  segment?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  instagram?: string | null;
  rating?: string | number | null;
  reviewCount?: number | null;
  importedAt?: Date | null;
};

function instagramUrl(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const raw = value.trim();
  return raw.startsWith("http") ? raw : `https://instagram.com/${raw.replace(/^@/, "")}`;
}

export default function Prospecting() {
  const utils = trpc.useUtils();
  const [segment, setSegment] = useState("");
  const [city, setCity] = useState("");
  const [searchData, setSearchData] = useState<any>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [importedIds, setImportedIds] = useState<number[]>([]);

  const search = trpc.crm.prospecting.search.useMutation({
    onSuccess: data => {
      setSearchData(data);
      setSelectedIds(data?.results?.map((result: ProspectingResult) => result.id) ?? []);
      setImportedIds([]);
    },
    onError: error => toast.error(error.message),
  });
  const importResults = trpc.crm.prospecting.import.useMutation({
    onSuccess: data => {
      toast.success(data.imported ? `${data.imported} lead${data.imported === 1 ? " salvo" : "s salvos"} no CRM.` : "Nenhum lead novo foi salvo.");
      setImportedIds(current => [...current, ...selectedIds]);
      setSelectedIds([]);
      void utils.crm.companies.list.invalidate();
      void utils.crm.leads.list.invalidate();
      void utils.crm.pipeline.list.invalidate();
      void utils.crm.dashboard.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  const results = (searchData?.results ?? []) as ProspectingResult[];
  const activeResults = useMemo(() => results.filter(result => !importedIds.includes(result.id) && !result.importedAt), [results, importedIds]);
  const selectedReady = selectedIds.filter(id => activeResults.some(result => result.id === id));
  const runSearch = () => {
    if (segment.trim().length < 2 || city.trim().length < 2) {
      toast.error("Informe o segmento e a cidade para buscar empresas.");
      return;
    }
    search.mutate({ segment: segment.trim(), city: city.trim() });
  };
  const toggleResult = (id: number) => setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const toggleAll = () => setSelectedIds(selectedReady.length === activeResults.length ? [] : activeResults.map(result => result.id));

  return <div className="mx-auto max-w-6xl space-y-7 pb-10">
    <header className="rounded-3xl border border-[#d4af6a]/20 bg-[radial-gradient(circle_at_top_right,_rgba(212,175,106,.16),transparent_46%),#181613] px-6 py-7 sm:px-8">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-[#d4af6a]">Central de Prospecção</p>
      <h1 className="mt-3 font-serif text-3xl text-[#f7e8bf] sm:text-4xl">Buscar empresas</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-stone-400">Encontre empresas por segmento e cidade, inicie um contato manual e salve os leads que fizerem sentido.</p>
      <form onSubmit={event => { event.preventDefault(); runSearch(); }} className="mt-6 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="space-y-1.5"><Label className="sr-only" htmlFor="prospecting-segment">Segmento</Label><Input id="prospecting-segment" value={segment} onChange={event => setSegment(event.target.value)} placeholder="O que? Ex: restaurantes, dentistas, mercados" className="h-12 border-white/10 bg-black/15 text-stone-100 placeholder:text-stone-500" /></div>
        <div className="space-y-1.5"><Label className="sr-only" htmlFor="prospecting-city">Cidade</Label><Input id="prospecting-city" value={city} onChange={event => setCity(event.target.value)} placeholder="Onde? Ex: Curitiba, Londres" className="h-12 border-white/10 bg-black/15 text-stone-100 placeholder:text-stone-500" /></div>
        <Button type="submit" disabled={search.isPending} className="h-12 bg-[#d4af6a] px-7 text-[#17130d] hover:bg-[#ebc883]"><Search className="mr-2 h-4 w-4" />{search.isPending ? "Buscando..." : "Buscar"}</Button>
      </form>
    </header>

    {search.isPending ? <LoadingResults /> : !searchData ? <EmptyState /> : <section className="overflow-hidden rounded-3xl border border-white/[.08] bg-[#181613]/90">
      <div className="flex flex-col gap-4 border-b border-white/[.08] px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div><h2 className="font-serif text-2xl text-stone-100">{results.length} resultado{results.length === 1 ? "" : "s"}</h2><p className="mt-1 text-sm text-stone-500">{segment} em {city}</p></div>
        <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={toggleAll} className="text-sm font-medium text-[#e4bf76] hover:text-[#f5d89a]">{selectedReady.length === activeResults.length && activeResults.length ? "Desmarcar todos" : "Selecionar todos"}</button><span className="text-sm text-stone-400">{selectedReady.length} de {activeResults.length} selecionada{activeResults.length === 1 ? "" : "s"}</span><Button disabled={!selectedReady.length || importResults.isPending} onClick={() => importResults.mutate({ resultIds: selectedReady })} className="bg-[#d4af6a] text-[#17130d] hover:bg-[#ebc883]">{importResults.isPending ? "Salvando..." : `Salvar ${selectedReady.length} lead${selectedReady.length === 1 ? "" : "s"}`}</Button></div>
      </div>
      {results.length ? <div className="grid gap-4 p-5 sm:p-6 lg:grid-cols-2">{results.map(result => <ProspectingCard key={result.id} result={result} selected={selectedReady.includes(result.id)} imported={importedIds.includes(result.id) || Boolean(result.importedAt)} onToggle={() => toggleResult(result.id)} />)}</div> : <div className="p-10 text-center"><p className="font-medium text-stone-200">Nenhuma empresa encontrada.</p><p className="mt-2 text-sm text-stone-500">Tente um segmento ou cidade diferente.</p></div>}
    </section>}
  </div>;
}

function ProspectingCard({ result, selected, imported, onToggle }: { result: ProspectingResult; selected: boolean; imported: boolean; onToggle: () => void }) {
  const instagram = instagramUrl(result.instagram);
  const whatsapp = buildProspectingWhatsAppUrl(result.whatsapp || result.phone);
  const rating = result.rating === null || result.rating === undefined ? null : Number(result.rating);
  return <article className={`rounded-2xl border p-5 transition ${selected && !imported ? "border-[#d4af6a]/45 bg-[#d4af6a]/[.055]" : "border-white/[.08] bg-white/[.018]"}`}>
    <div className="flex items-start gap-3"><input type="checkbox" aria-label={`Selecionar ${result.name}`} checked={selected} disabled={imported} onChange={onToggle} className="mt-1 h-4 w-4 shrink-0 accent-[#d4af6a] disabled:opacity-50" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-base font-semibold leading-6 text-stone-100">{result.name}</h3><p className="mt-1 text-sm text-stone-400">{result.segment || "Segmento não informado"}{rating !== null ? <span className="ml-2 text-[#e8c477]">★ {rating.toFixed(1)}{result.reviewCount ? ` (${result.reviewCount})` : ""}</span> : null}</p></div>{imported && <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-emerald-200">Salvo no CRM</span>}</div>
      <div className="mt-5 space-y-3 text-sm"><div className="flex gap-2 text-stone-400"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#d4af6a]" /><span>{result.address || [result.city, result.state].filter(Boolean).join(", ") || "Endereço não informado"}</span></div><p className="text-stone-300">{result.phone || "Telefone não informado"}</p><div>{instagram ? <a href={instagram} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-pink-200 hover:text-pink-100"><Instagram className="h-4 w-4" />Instagram<ExternalLink className="h-3.5 w-3.5" /></a> : <span className="text-xs text-stone-500">Instagram indisponível</span>}</div></div>
      <div className="mt-5">{whatsapp ? <Button asChild className="w-full bg-emerald-500 text-emerald-950 hover:bg-emerald-400"><a href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle className="mr-2 h-4 w-4" />WhatsApp</a></Button> : <p className="text-xs text-stone-500">WhatsApp indisponível</p>}</div>
    </div></div>
  </article>;
}

function LoadingResults() { return <section className="grid min-h-80 place-items-center rounded-3xl border border-white/[.08] bg-[#181613]/90 p-8 text-center"><div><Loader2 className="mx-auto h-7 w-7 animate-spin text-[#d4af6a]" /><p className="mt-4 font-medium text-stone-200">Buscando empresas...</p><p className="mt-1 text-sm text-stone-500">Consultando resultados para a cidade informada.</p></div></section>; }
function EmptyState() { return <section className="grid min-h-80 place-items-center rounded-3xl border border-dashed border-white/[.12] bg-[#181613]/60 p-8 text-center"><div><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-[#d4af6a]/20 bg-[#d4af6a]/8 text-[#d4af6a]"><Search className="h-5 w-5" /></span><p className="mt-4 font-medium text-stone-200">Pronto para buscar empresas</p><p className="mt-2 max-w-sm text-sm leading-6 text-stone-500">Digite o segmento e a cidade para começar uma prospecção nacional ou internacional.</p></div></section>; }

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function NewLeadDialog({ trigger }: { trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("modal") === "new-opportunity");
  const [form, setForm] = useState({ companyName: "", segment: "", city: "", state: "", phone: "", whatsapp: "", instagram: "", website: "", googleMapsUrl: "", linkedinUrl: "", sourceId: "", potentialValue: "", notes: "" });
  const utils = trpc.useUtils();
  const { data: sources = [] } = trpc.crm.sources.list.useQuery(undefined, { enabled: open });
  const createLead = trpc.crm.leads.create.useMutation({
    onSuccess: () => {
      toast.success("Empresa e oportunidade criadas.");
      setOpen(false);
      setForm({ companyName: "", segment: "", city: "", state: "", phone: "", whatsapp: "", instagram: "", website: "", googleMapsUrl: "", linkedinUrl: "", sourceId: "", potentialValue: "", notes: "" });
      void utils.crm.leads.list.invalidate();
      void utils.crm.pipeline.list.invalidate();
      void utils.crm.dashboard.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.sourceId) return toast.error("Selecione a fonte de prospecção.");
    createLead.mutate({
      companyName: form.companyName, segment: form.segment || undefined, city: form.city || undefined, state: form.state.toUpperCase() || undefined,
      phone: form.phone || undefined, whatsapp: form.whatsapp || undefined, instagram: form.instagram || undefined, website: form.website || undefined, googleMapsUrl: form.googleMapsUrl || undefined, linkedinUrl: form.linkedinUrl || undefined,
      sourceId: Number(form.sourceId), potentialValue: form.potentialValue ? Number(form.potentialValue.replace(",", ".")) : undefined, notes: form.notes || undefined,
    });
  };
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>{trigger ?? <Button className="h-10 rounded-xl bg-[#d4af6a] px-4 text-sm font-semibold text-[#16130d] hover:bg-[#ebc883]"><Plus className="mr-2 h-4 w-4" />Nova oportunidade</Button>}</DialogTrigger>
    <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-[#171512] text-stone-100 sm:max-w-[620px]">
      <DialogHeader><DialogTitle className="font-serif text-2xl text-[#f4e5bd]">Nova oportunidade</DialogTitle><DialogDescription className="text-stone-400">Registre uma empresa e inicie o acompanhamento comercial.</DialogDescription></DialogHeader>
      <form className="space-y-5" onSubmit={submit}>
        <div className="space-y-6">
          <section className="space-y-3"><FormGroupTitle>Dados da empresa</FormGroupTitle><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2 sm:col-span-2"><Label>Nome da empresa</Label><Input value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })} placeholder="Ex.: Studio Horizonte" required className="border-white/10 bg-white/5" /></div><div className="space-y-2"><Label>Segmento</Label><Input value={form.segment} onChange={e => setForm({ ...form, segment: e.target.value })} placeholder="Ex.: Arquitetura" className="border-white/10 bg-white/5" /></div><div className="space-y-2"><Label>Cidade</Label><Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="São Paulo" className="border-white/10 bg-white/5" /></div><div className="space-y-2"><Label>UF</Label><Input value={form.state} onChange={e => setForm({ ...form, state: e.target.value.slice(0, 2) })} placeholder="SP" className="border-white/10 bg-white/5" /></div></div></section>
          <section className="space-y-3"><FormGroupTitle>Contatos e presença digital</FormGroupTitle><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label>Telefone</Label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="(11) 99999-9999" className="border-white/10 bg-white/5" /></div><div className="space-y-2"><Label>WhatsApp</Label><Input value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value })} placeholder="(11) 99999-9999" className="border-white/10 bg-white/5" /></div><div className="space-y-2"><Label>Instagram</Label><Input value={form.instagram} onChange={e => setForm({ ...form, instagram: e.target.value })} placeholder="@empresa" className="border-white/10 bg-white/5" /></div><div className="space-y-2"><Label>Site</Label><Input value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} placeholder="empresa.com.br" className="border-white/10 bg-white/5" /></div><div className="space-y-2"><Label>Google Maps</Label><Input value={form.googleMapsUrl} onChange={e => setForm({ ...form, googleMapsUrl: e.target.value })} placeholder="Link da empresa no Maps" className="border-white/10 bg-white/5" /></div><div className="space-y-2"><Label>LinkedIn</Label><Input value={form.linkedinUrl} onChange={e => setForm({ ...form, linkedinUrl: e.target.value })} placeholder="linkedin.com/company/..." className="border-white/10 bg-white/5" /></div></div></section>
          <section className="space-y-3"><FormGroupTitle>Comercial</FormGroupTitle><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label>Fonte da prospecção</Label><Select value={form.sourceId} onValueChange={value => setForm({ ...form, sourceId: value })}><SelectTrigger className="border-white/10 bg-white/5"><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent>{sources.filter(source => source.isActive).map(source => <SelectItem value={String(source.id)} key={source.id}>{source.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Valor potencial</Label><Input inputMode="decimal" value={form.potentialValue} onChange={e => setForm({ ...form, potentialValue: e.target.value })} placeholder="0,00" className="border-white/10 bg-white/5" /></div></div></section>
          <section className="space-y-3"><FormGroupTitle>Observações</FormGroupTitle><div className="space-y-2"><Label>Observações iniciais</Label><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Contexto, necessidade e ponto de partida da conversa." className="min-h-24 border-white/10 bg-white/5" /></div></section>
        </div>
        <DialogFooter><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button disabled={createLead.isPending} className="bg-[#d4af6a] text-[#16130d] hover:bg-[#ebc883]">{createLead.isPending ? "Salvando..." : "Criar oportunidade"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

function FormGroupTitle({ children }: { children: React.ReactNode }) {
  return <p className="border-b border-white/8 pb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#d4af6a]">{children}</p>;
}

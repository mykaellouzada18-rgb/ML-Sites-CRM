import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { startLogin } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import { Activity, Bell, Building2, LayoutDashboard, LogOut, PanelLeft, Search, Settings2, Workflow } from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { Button } from "./ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { trpc } from "@/lib/trpc";
import { formatDate } from "@/lib/crm-format";

const menuItems = [
  { icon: LayoutDashboard, label: "Visão geral", path: "/dashboard" },
  { icon: Search, label: "Prospecção", path: "/prospeccao" },
  { icon: Building2, label: "Empresas", path: "/leads" },
  { icon: Workflow, label: "Pipeline", path: "/pipeline" },
  { icon: Activity, label: "Atividades", path: "/atividades" },
  { icon: Settings2, label: "Configurações", path: "/configuracoes" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 280;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user } = useAuth();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#11100e] p-6">
        <div className="flex w-full max-w-md flex-col items-center gap-8 rounded-3xl border border-white/10 bg-[#1a1713] p-8 text-center shadow-2xl shadow-black/40">
          <div className="flex flex-col items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#d4af6a] font-serif text-xl font-bold text-[#17130d]">ML</span><h1 className="font-serif text-3xl text-[#f7e8bf]">ML Sites CRM</h1><p className="text-sm leading-6 text-stone-400">Acesse sua central de prospecção, pipeline e acompanhamento comercial.</p></div>
          <Button
            onClick={() => startLogin()}
            size="lg"
            className="w-full bg-[#d4af6a] text-[#17130d] shadow-lg hover:bg-[#ebc883]"
          >
            Entrar no CRM
          </Button>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
}: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeMenuItem = menuItems.find(item => item.path === location);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
          <Sidebar
          collapsible="icon"
          className="border-r border-white/[.07] bg-[#151310] text-stone-200"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-20 justify-center border-b border-white/[.07]">
            <div className="flex items-center gap-3 px-2 transition-all w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-muted-foreground" />
              </button>
              {!isCollapsed ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-serif text-lg tracking-tight text-[#f3dfab]">ML Sites</span>
                </div>
              ) : null}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0 pt-4">
            <p className="px-5 pb-2 text-[10px] font-bold uppercase tracking-[.17em] text-stone-600 group-data-[collapsible=icon]:hidden">Operação comercial</p>
            <SidebarMenu className="space-y-1 px-2 py-1">
              {menuItems.map(item => {
                const isActive = location === item.path;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className={`h-10 rounded-xl transition-all font-medium ${isActive ? "bg-[#d4af6a]/10 text-[#f2cf8a]" : "text-stone-500 hover:bg-white/[.035] hover:text-stone-200"}`}
                    >
                      <item.icon
                        className={`h-4 w-4 ${isActive ? "text-[#d4af6a]" : ""}`}
                      />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-accent/50 transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar className="h-9 w-9 border border-[#d4af6a]/25 shrink-0">
                    <AvatarFallback className="bg-[#d4af6a]/10 text-xs font-medium text-[#e8c477]">
                      {user?.name?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                    <p className="text-sm font-medium truncate leading-none">
                      {user?.name || "-"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-1.5">
                      {user?.email || "-"}
                    </p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sair</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset className="bg-[#11100e]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/[.06] bg-[#11100e]/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="hidden sm:block"><p className="text-xs text-stone-600">CRM comercial</p><p className="font-serif text-lg text-stone-200">{activeMenuItem?.label ?? "Visão geral"}</p></div>
          <div className="ml-auto flex items-center gap-2"><NotificationPopover /><span className="hidden h-7 w-px bg-white/10 sm:block" /><p className="hidden text-xs text-stone-500 sm:block">Operação em foco</p></div>
        </header>
        {isMobile && (
          <div className="flex border-b border-white/[.06] h-14 items-center justify-between bg-[#11100e]/95 px-2 backdrop-blur sticky top-0 z-40">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />
              <div className="flex items-center gap-3">
                <div className="flex flex-col gap-1">
                  <span className="tracking-tight text-foreground">
                    {activeMenuItem?.label ?? "Menu"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </SidebarInset>
    </>
  );
}

function NotificationPopover() {
  const utils = trpc.useUtils();
  const { data: notifications = [] } = trpc.crm.notifications.list.useQuery();
  const markRead = trpc.crm.notifications.markRead.useMutation({ onSuccess: () => { void utils.crm.notifications.list.invalidate(); void utils.crm.dashboard.invalidate(); } });
  const unread = notifications.filter(notification => !notification.readAt).length;
  return <Popover><PopoverTrigger asChild><button aria-label="Abrir notificações" className="relative grid h-9 w-9 place-items-center rounded-xl border border-white/[.08] bg-white/[.025] text-stone-400 transition hover:border-[#d4af6a]/30 hover:text-[#e6c076]"><Bell className="h-4 w-4" />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#d4af6a] px-1 text-[9px] font-bold text-[#17130d]">{unread}</span>}</button></PopoverTrigger><PopoverContent align="end" className="w-80 border-white/10 bg-[#1a1713] p-0 text-stone-100"><div className="border-b border-white/[.08] px-4 py-3"><p className="font-serif text-lg text-[#f1ddac]">Notificações</p></div><div className="max-h-80 overflow-y-auto">{notifications.length ? notifications.slice(0, 6).map(notification => <button onClick={() => !notification.readAt && markRead.mutate({ id: notification.id })} className="w-full border-b border-white/[.06] px-4 py-3 text-left hover:bg-white/[.03]" key={notification.id}><p className="text-sm font-medium text-stone-200">{notification.title}</p><p className="mt-1 text-xs leading-5 text-stone-500">{notification.body}</p><p className="mt-1 text-[10px] text-stone-600">{formatDate(notification.createdAt, true)}</p></button>) : <p className="p-6 text-center text-sm text-stone-500">Nenhuma notificação.</p>}</div></PopoverContent></Popover>;
}

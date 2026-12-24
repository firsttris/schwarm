import { PlusIcon, SearchIcon } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { openAddDialog } from "@/lib/add-dialog";
import { openQuickSearch } from "@/lib/quick-search";
import { m } from "@/paraglide/messages.js";
import { ConnectionBadge } from "./connection";
import { SpeedMenu } from "./speed-menu";

/**
 * The header of a page: on the desktop the bar with sidebar toggle, breadcrumb, speeds and
 * "Hinzufügen" (docs/mockup/Main.dc.html); on the phone a large title with the speeds, which open the speed menu
 * (PhoneListe.dc.html). `phoneExtra` goes below the phone title (e.g. the status tabs).
 */
export function PageHeader({ crumbs, title, phoneExtra }: { crumbs: string[]; title: string; phoneExtra?: ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-10 hidden h-[52px] shrink-0 items-center gap-2 rounded-t-xl border-b bg-background px-4 md:flex">
        <SidebarTrigger className="-ml-1" aria-label={m.toggle_sidebar()} />
        <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-4" />
        <Breadcrumb>
          <BreadcrumbList>
            {crumbs.map((crumb, i) => (
              <Fragment key={crumb}>
                {i > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {i === crumbs.length - 1 ? <BreadcrumbPage>{crumb}</BreadcrumbPage> : <span>{crumb}</span>}
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="font-normal text-muted-foreground"
            onClick={openQuickSearch}
            aria-label={m.quick_search()}
          >
            <SearchIcon />
            <span className="hidden lg:inline">{m.quick_search()}</span>
            <Kbd>/</Kbd>
          </Button>
          <SpeedMenu />
          <Button size="sm" onClick={() => openAddDialog()}>
            <PlusIcon />
            {m.add()}
          </Button>
        </div>
      </header>
      <header className="flex flex-col gap-3.5 px-4 pt-5 pb-3 md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="font-semibold text-[22px] tracking-tight">{title}</h1>
            <SpeedMenu phone />
          </div>
          <div className="flex items-center gap-2">
            <ConnectionBadge />
            <Button size="icon" className="size-11" aria-label={m.add_torrent()} onClick={() => openAddDialog()}>
              <PlusIcon />
            </Button>
          </div>
        </div>
        {phoneExtra}
      </header>
    </>
  );
}

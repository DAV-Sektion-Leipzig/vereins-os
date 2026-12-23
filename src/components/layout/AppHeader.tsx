import { LogOutIcon } from 'lucide-react'
import { Link, useMatches, useNavigate } from 'react-router-dom'
import logoUrl from '@/assets/brand/DAVLogo-lg_Leipzig-1378_RGB.svg'
import { Button } from '@/components/ui/button'
import { personName } from '@/lib/format'
import { layoutWidthClass, useWideLayout } from '@/components/layout/layoutWidth'
import { cn } from '@/lib/utils'
import type { Me, ModuleCode } from '@/lib/rights'
import { supabase } from '@/lib/supabase'
import { BUILD, modulversion, umgebung } from '@/lib/version'

export type RouteHandle = {
  moduleName?: string
  moduleCode?: ModuleCode
  /** Seite mit großer Tabelle: Kopfzeile und Inhalt über die ganze Bildschirmbreite statt 64rem. */
  wide?: boolean
}

function useModule(): RouteHandle {
  const matches = useMatches()
  for (let i = matches.length - 1; i >= 0; i--) {
    const handle = matches[i].handle as RouteHandle | undefined
    if (handle?.moduleName) return handle
  }
  return {}
}

export function AppHeader({ me }: { me: Me | null }) {
  const navigate = useNavigate()
  const { moduleName, moduleCode } = useModule()
  const wide = useWideLayout()
  const version = moduleCode ? modulversion(moduleCode) : undefined
  const produktiv = umgebung() === 'produktiv'

  async function signOut() {
    await supabase.auth.signOut()
    navigate('/login', { replace: true })
  }

  return (
    <header className="border-t-3 border-b border-t-brand-band bg-background">
      {/* Schutzzone des Logos (docs/marke.md, DESIGN.md): Höhe des Edelweiß, bei 38 px Logo 24 px zu Band, Unterkante, Rand und Trennlinie */}
      <div className={cn('mx-auto flex items-center gap-3 p-6', layoutWidthClass(wide))}>
        <div className="flex min-w-0 flex-1 items-center">
          <Link
            to="/"
            className="flex shrink-0 items-center rounded-md outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring focus-visible:outline-solid"
          >
            <img src={logoUrl} alt="DAV Sektion Leipzig" className="h-9.5 w-auto" />
            <span className="ml-6 h-7 w-px bg-border" aria-hidden="true" />
            {/* Mobil verdrängt der Modulname den Produktnamen, damit nichts abgeschnitten wird */}
            <span className={cn('ml-3 font-semibold', moduleName && 'hidden sm:inline')}>Vereins OS</span>
          </Link>
          {moduleName && (
            <span className="ml-3 truncate font-semibold sm:ml-2 sm:text-sm sm:font-normal sm:text-muted-foreground">
              <span className="hidden sm:inline">· </span>
              {moduleName}
              {version && (
                <Link
                  to="/ueber"
                  title="Versionen und Umgebung"
                  className="ml-2 hidden rounded-sm text-xs font-normal text-muted-foreground tabular-nums sm:inline underline-offset-4 outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
                >
                  {version}
                </Link>
              )}
            </span>
          )}
          {/* Produktiv: ruhiges Kennzeichen statt Band; im Testsystem steht das Band über dem Header */}
          {produktiv && (
            <Link
              to="/ueber"
              title={BUILD.release ? `Vereins OS ${BUILD.release.version}` : 'Versionen und Umgebung'}
              className="ml-3 hidden shrink-0 rounded-md border border-status-active/30 bg-status-active-bg px-2 py-0.5 text-xs font-medium text-status-active outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid sm:inline"
            >
              Produktiv
            </Link>
          )}
        </div>
        {/* Mobil Name über „Abmelden“, damit keine zweite Zeile in die Schutzzone rückt */}
        <div className="flex min-w-0 shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-3">
          {me && (
            <span className="max-w-36 truncate text-sm text-muted-foreground sm:max-w-48">
              {personName(me)}
            </span>
          )}
          {/* Text bündig mit dem Namen darüber; die Fläche der Schaltfläche ragt in den Innenabstand */}
          <Button variant="ghost" className="-mr-2.5" onClick={signOut}>
            <LogOutIcon data-icon="inline-start" />
            Abmelden
          </Button>
        </div>
      </div>
    </header>
  )
}

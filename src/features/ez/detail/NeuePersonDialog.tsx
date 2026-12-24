import { PRIVACY_NOTICE_VERSION } from '@/features/ez/config'
import type { Attendance } from '@/features/ez/detail/data'
import { EZ_MESSAGES } from '@/features/ez/errors'
import { ezRpc, type EzResult } from '@/features/ez/shared/rpc'
import type { SimilarPerson } from '@/features/shared/DublettenDialog'
import { PersonAnlegenDialog } from '@/features/shared/PersonAnlegenDialog'

type Props = {
  eventId: string
  attendances: Attendance[]
  onClose: () => void
  /** Vorhandene aktive Person als Helfer:in eintragen. */
  onAddExisting: (personId: string) => Promise<EzResult<unknown>>
  onDone: () => void
}

// T030 (US-EZ-11, R29, R31): Neue Person beim Arbeitseinsatz mit Pflicht-Häkchen „Person informiert“ →
// Dublettenprüfung (ad_find_similar_persons) → „Diese Person eintragen“ (aktiv: Anwesenheit; ruhend, ausgeschieden,
// ohne Status: Rückfrage, dann ez_reactivate_helper) / „Trotzdem anlegen“ (ez_create_helper) / „Abbrechen“.
export function NeuePersonDialog({ eventId, attendances, onClose, onAddExisting, onDone }: Props) {
  async function thenDone(call: Promise<EzResult<unknown>>) {
    const res = await call
    if (!res.error) onDone()
    return res
  }

  return (
    <PersonAnlegenDialog
      idPrefix="ez-np"
      description="Die Person wird als Aktive:r mit der Funktion Helfer:in angelegt und als anwesend eingetragen."
      presentIds={attendances.map((a) => a.person_id)}
      privacyMessage={EZ_MESSAGES.privacyNotConfirmed}
      onSearch={(v) => ezRpc<SimilarPerson[]>('ad_find_similar_persons', { p_first: v.first, p_last: v.last, p_email: v.email })}
      onCreate={(v) =>
        thenDone(
          ezRpc('ez_create_helper', {
            p_event: eventId,
            p_first: v.first,
            p_last: v.last,
            p_preferred: v.preferred,
            p_email: v.email,
            p_privacy_confirmed: true,
            p_notice_version: PRIVACY_NOTICE_VERSION,
          }),
        )
      }
      onTake={(hit) => thenDone(onAddExisting(hit.person_id))}
      onReactivate={(hit) => thenDone(ezRpc('ez_reactivate_helper', { p_event: eventId, p_person: hit.person_id }))}
      onClose={onClose}
    />
  )
}

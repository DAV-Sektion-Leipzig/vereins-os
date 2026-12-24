import { PRIVACY_NOTICE_VERSION } from '@/features/ez/config'
import type { SimilarPerson } from '@/features/shared/DublettenDialog'
import { PersonAnlegenDialog } from '@/features/shared/PersonAnlegenDialog'
import { TK_MESSAGES } from '@/features/tk/errors'
import { tkRpc } from '@/features/tk/rpc'
import { personName } from '@/lib/format'

type Props = {
  planId: string
  presentIds: string[]
  onClose: () => void
  /** Person in die Leitung übernehmen (Name für die Anzeige). */
  onAdd: (personId: string, name: string) => void
}

// T020 (US-TK-03 AK9, AK10; R23): externe Leitende aus der Planung anlegen. Vorhandene aktive Personen kommen ohne Aufruf
// in die Leitung, andere über tk_reactivate_leader; neue über tk_create_leader (Funktion Helfer:in im Referat der Planung).
export function NeueLeitungDialog({ planId, presentIds, onClose, onAdd }: Props) {
  return (
    <PersonAnlegenDialog
      idPrefix="tk-np"
      description="Die Person wird als Aktive:r mit der Funktion Helfer:in im Referat der Planung angelegt. Den Trainersatz gibt es, sobald die Geschäftsstelle eine Lizenz im Ehrenamtsmanagement einträgt."
      presentIds={presentIds}
      privacyMessage={TK_MESSAGES.privacyNotConfirmed}
      onSearch={(v) => tkRpc<SimilarPerson[]>('ad_find_similar_persons', { p_first: v.first, p_last: v.last, p_email: v.email })}
      onCreate={async (v) => {
        const res = await tkRpc<string>('tk_create_leader', {
          p_plan_id: planId,
          p_first: v.first,
          p_last: v.last,
          p_preferred: v.preferred,
          p_email: v.email,
          p_privacy_confirmed: true,
          p_notice_version: PRIVACY_NOTICE_VERSION,
        })
        if (!res.error) onAdd(res.data, `${v.preferred ?? v.first} ${v.last}`)
        return res
      }}
      onTake={async (hit) => {
        onAdd(hit.person_id, personName(hit))
        return { data: null, error: null }
      }}
      onReactivate={async (hit) => {
        const res = await tkRpc('tk_reactivate_leader', { p_plan_id: planId, p_person: hit.person_id })
        if (!res.error) onAdd(hit.person_id, personName(hit))
        return res
      }}
      onClose={onClose}
    />
  )
}

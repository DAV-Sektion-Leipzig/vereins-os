import { useLoaderData, useLocation } from 'react-router-dom'
import { AccessStatusBadge } from '@/components/AccessStatusBadge'
import { BackLink } from '@/components/BackLink'
import { FormError } from '@/components/Meldungen'
import { Section } from '@/components/Section'
import { useAdAccess } from '@/features/ad/access'
import { EigenschaftenAbschnitt } from '@/features/ad/personen/EigenschaftenAbschnitt'
import { RechtevorlagenAbschnitt } from '@/features/ad/personen/RechtevorlagenAbschnitt'
import { StammdatenAbschnitt } from '@/features/ad/personen/StammdatenAbschnitt'
import { ZugangAbschnitt } from '@/features/ad/personen/ZugangAbschnitt'
import type { DetailResult } from '@/features/ad/personen/data'
import { MESSAGES } from '@/lib/errors'
import { personName } from '@/lib/format'

// T075 (US-AD-24; Gerüst für US-AD-08, 09, 11, 13): Personendetail mit den Abschnitten aus spec.md Abschnitt 6.
export function PersonDetail() {
  const { person, properties, assignments, access, lockedByName, failed } = useLoaderData() as DetailResult
  const { canEdit } = useAdAccess()
  const location = useLocation()
  const handedError = (location.state as { error?: string } | null)?.error ?? null

  if (failed || !person) {
    return (
      <section className="flex flex-col gap-4">
        <BackLink to="/ad">Personen</BackLink>
        <FormError text={MESSAGES.unexpected} />
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <BackLink to="/ad">Personen</BackLink>
        <h1 className="flex flex-wrap items-center gap-3 text-xl font-semibold">
          {personName(person)}
          <AccessStatusBadge status={person.access_status} />
        </h1>
        <FormError text={handedError} />
      </div>

      <StammdatenAbschnitt person={person} canEdit={canEdit} />

      <ZugangAbschnitt
        person={person}
        access={access}
        lockedByName={lockedByName}
        hasTemplate={(assignments?.assignments.length ?? 0) > 0}
        canEdit={canEdit}
      />

      {assignments ? (
        <RechtevorlagenAbschnitt personId={person.person_id} data={assignments} canEdit={canEdit} />
      ) : (
        <Section id="rechtevorlagen" title="Rechtevorlagen">
          <FormError text={MESSAGES.unexpected} />
        </Section>
      )}

      {properties ? (
        <EigenschaftenAbschnitt personId={person.person_id} data={properties} canEdit={canEdit} />
      ) : (
        <Section id="eigenschaften" title="Eigenschaften">
          <FormError text={MESSAGES.unexpected} />
        </Section>
      )}
    </section>
  )
}

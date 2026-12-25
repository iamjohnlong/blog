import { DrawerClose, DrawerTitle } from '@/components/ui/drawer'
import { children, exactAge, family, initials, lifespan, lineTo, person as getPerson, tree } from '@/lib/family-tree/family'
import type { Person } from '@/lib/family-tree/family'
import { evidenceText } from '@/lib/family-tree/evidence'
import { yearsLived } from '@/lib/family-tree/time'

const place = (date?: string, where?: string) => [date, where].filter(Boolean).join(', ')

type Props = {
  person: Person
  onSelect: (id: string | undefined) => void
  /** Flies from the couple out to this person, one generation at a time. */
  onWalk: (line: string[]) => void
}

/** What the drawer says about a person. */
export function PersonPanel({ person, onSelect, onWalk }: Props) {
  const node = tree.get(person.id)
  const union = family.unions.find((u) => u.partners.includes(person.id))
  const spouseId = union?.partners.find((id) => id !== person.id)
  const line = lineTo(person.id).reverse()
  const born = place(person.born, person.bornPlace)
  const died = place(person.died, person.diedPlace)
  const age = person.living ? undefined : exactAge(person)
  const lived = age ?? yearsLived(person)
  const evidence = evidenceText[person.evidence]

  return (
    <div className="panel-scroll">
      <DrawerClose className="close" aria-label="Close">×</DrawerClose>
      <div className="hero">
        <span className="avatar" aria-hidden>{initials(person.name)}</span>
        <p className="relation">{node?.label}</p>
        <DrawerTitle>{person.name}</DrawerTitle>
        <p className="hero-years">
          {lifespan(person) || (person.living ? 'Living' : 'Dates unknown')}
          {lived !== undefined && <span className="muted"> · lived {age === undefined && 'about '}{lived} years</span>}
        </p>
        <div className="hero-actions">
          <span className="badge" data-evidence={person.evidence} title={evidence.help}>
            <span aria-hidden>{evidence.icon}</span> {evidence.label}
          </span>
          {line.length > 1 && (
            <button type="button" className="walk" onClick={() => onWalk(line)}>
              ▶ Walk this line
            </button>
          )}
        </div>
      </div>
      {person.summary && <p className="summary">{person.summary}</p>}
      {person.story.length > 0 && <div className="story">{person.story.map((t) => <p key={t}>{t}</p>)}</div>}

      <dl>
        {born && <><dt>Born</dt><dd>{born}</dd></>}
        {died && <><dt>Died</dt><dd>{died}</dd></>}
        {person.burial && <><dt>Buried</dt><dd>{person.burial}</dd></>}
        {person.occupation && <><dt>Work</dt><dd>{person.occupation}</dd></>}
        {spouseId && (
          <>
            <dt>Married</dt>
            <dd>
              <PersonLink id={spouseId} onSelect={onSelect} />
              {(union?.date || union?.place) && <span className="muted">{place(union.date, union.place)}</span>}
            </dd>
          </>
        )}
        {node?.generation === 0 && children.length > 0 && (
          <>
            <dt>Children</dt>
            <dd>{children.map(({ id }) => <PersonLink key={id} id={id} onSelect={onSelect} />)}</dd>
          </>
        )}
        {person.parents.length > 0 && (
          <>
            <dt>{person.evidence !== 'theory' && person.parents.some((id) => getPerson(id).evidence === 'theory') ? 'Parents (theory)' : 'Parents'}</dt>
            <dd>{person.parents.map((id) => <PersonLink key={id} id={id} onSelect={onSelect} />)}</dd>
          </>
        )}
      </dl>

      {person.events.length > 0 && (
        <>
          <h3>Life events</h3>
          <ol className="events">
            {person.events.map((e) => (
              <li key={`${e.date} ${e.text}`}>
                <span className="muted">{place(e.date, e.place)}</span>
                {e.text}
              </li>
            ))}
          </ol>
        </>
      )}

      {person.note && <><h3>Note</h3><p>{person.note}</p></>}
      {person.next && <><h3>Next step</h3><p>{person.next}</p></>}
      {union && union.children.length > 0 && (
        <><h3>Other children</h3><ul>{union.children.map((c) => <li key={c}>{c}</li>)}</ul></>
      )}
      {person.sources.length > 0 && (
        <>
          <h3>Sources</h3>
          <ul>
            {person.sources.map((s) => (
              <li key={s.title}>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> : s.title}</li>
            ))}
          </ul>
        </>
      )}

      {node?.side && line.length > 1 && (
        <>
          <h3>Line from {node.side.rootName}</h3>
          <ol className="line">
            {line.map((id) => (
              <li key={id} data-branch={getPerson(id).branch} aria-current={id === person.id || undefined}>
                <PersonLink id={id} onSelect={onSelect} />
              </li>
            ))}
          </ol>
        </>
      )}
      {person.fsId && (
        <a className="fs" href={`https://www.familysearch.org/en/tree/person/details/${person.fsId}`} target="_blank" rel="noreferrer">
          Open in FamilySearch ({person.fsId})
        </a>
      )}
    </div>
  )
}

function PersonLink({ id, onSelect }: { id: string; onSelect: (id: string) => void }) {
  return <button type="button" className="link" onClick={() => onSelect(id)}>{getPerson(id).name}</button>
}

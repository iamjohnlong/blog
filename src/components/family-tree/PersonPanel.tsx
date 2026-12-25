import { For } from 'solid-js'
import { children, exactAge, family, initials, lifespan, lineTo, person as getPerson, tree } from '@/lib/family-tree/family'
import type { Person } from '@/lib/family-tree/family'
import { evidenceText } from '@/lib/family-tree/evidence'
import { yearsLived } from '@/lib/family-tree/time'

const place = (date?: string, where?: string) => [date, where].filter(Boolean).join(', ')

type Props = {
  person: Person
  /** The id for the heading with the person's name, which names the panel. */
  titleId: string
  onSelect: (id: string | undefined) => void
  /** Flies from the couple out to this person, one generation at a time. */
  onWalk: (line: string[]) => void
}

/** What the panel says about a person. Another person gets a new one, so nothing here needs to update. */
export function PersonPanel({ person, titleId, onSelect, onWalk }: Props) {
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
    <div class="panel-scroll">
      <button type="button" class="close" aria-label="Close" onClick={() => onSelect(undefined)}>×</button>
      <div class="hero">
        <span class="avatar" aria-hidden="true">{initials(person.name)}</span>
        <p class="relation">{node?.label}</p>
        <h2 id={titleId}>{person.name}</h2>
        <p class="hero-years">
          {lifespan(person) || (person.living ? 'Living' : 'Dates unknown')}
          {lived !== undefined && <span class="muted"> · lived {age === undefined && 'about '}{lived} years</span>}
        </p>
        <div class="hero-actions">
          <span class="badge" data-evidence={person.evidence} title={evidence.help}>
            <span aria-hidden="true">{evidence.icon}</span> {evidence.label}
          </span>
          {line.length > 1 && (
            <button type="button" class="walk" onClick={() => onWalk(line)}>
              ▶ Walk this line
            </button>
          )}
        </div>
      </div>
      {person.summary && <p class="summary">{person.summary}</p>}
      {person.story.length > 0 && <div class="story"><For each={person.story}>{(t) => <p>{t}</p>}</For></div>}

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
              {(union?.date || union?.place) && <span class="muted">{place(union.date, union.place)}</span>}
            </dd>
          </>
        )}
        {node?.generation === 0 && children.length > 0 && (
          <>
            <dt>Children</dt>
            <dd><For each={children}>{({ id }) => <PersonLink id={id} onSelect={onSelect} />}</For></dd>
          </>
        )}
        {person.parents.length > 0 && (
          <>
            <dt>{person.evidence !== 'theory' && person.parents.some((id) => getPerson(id).evidence === 'theory') ? 'Parents (theory)' : 'Parents'}</dt>
            <dd><For each={person.parents}>{(id) => <PersonLink id={id} onSelect={onSelect} />}</For></dd>
          </>
        )}
      </dl>

      {person.events.length > 0 && (
        <>
          <h3>Life events</h3>
          <ol class="events">
            <For each={person.events}>
              {(e) => (
                <li>
                  <span class="muted">{place(e.date, e.place)}</span>
                  {e.text}
                </li>
              )}
            </For>
          </ol>
        </>
      )}

      {person.note && <><h3>Note</h3><p>{person.note}</p></>}
      {person.next && <><h3>Next step</h3><p>{person.next}</p></>}
      {union && union.children.length > 0 && (
        <><h3>Other children</h3><ul><For each={union.children}>{(c) => <li>{c}</li>}</For></ul></>
      )}
      {person.sources.length > 0 && (
        <>
          <h3>Sources</h3>
          <ul>
            <For each={person.sources}>
              {(s) => <li>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> : s.title}</li>}
            </For>
          </ul>
        </>
      )}

      {node?.side && line.length > 1 && (
        <>
          <h3>Line from {node.side.name}</h3>
          <ol class="line">
            <For each={line}>
              {(id) => (
                <li data-branch={getPerson(id).branch} aria-current={id === person.id ? 'true' : undefined}>
                  <PersonLink id={id} onSelect={onSelect} />
                </li>
              )}
            </For>
          </ol>
        </>
      )}
      {person.fsId && (
        <a class="fs" href={`https://www.familysearch.org/en/tree/person/details/${person.fsId}`} target="_blank" rel="noreferrer">
          Open in FamilySearch ({person.fsId})
        </a>
      )}
    </div>
  )
}

function PersonLink(props: { id: string; onSelect: (id: string) => void }) {
  return <button type="button" class="link" onClick={() => props.onSelect(props.id)}>{getPerson(props.id).name}</button>
}

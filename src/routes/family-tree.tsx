import { createFileRoute } from '@tanstack/react-router'
import { FamilyTree } from '@/components/family-tree/FamilyTree'
import { evidenceLevels, type Evidence } from '@/lib/family-tree/evidence'

// Reached by its URL only: nothing links here, and search engines are asked not to list it.
// Only the component may import the family data. It is split into its own chunk, while the options
// here ship with every page.
export const Route = createFileRoute('/family-tree')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { person?: string; evidence?: Evidence } => ({
    person: typeof search.person === 'string' ? search.person : undefined,
    evidence: evidenceLevels.find((level) => level === search.evidence),
  }),
  head: () => ({
    meta: [{ title: 'The Long & Hubbert Family Tree' }, { name: 'robots', content: 'noindex, nofollow' }],
  }),
  component: FamilyTree,
})

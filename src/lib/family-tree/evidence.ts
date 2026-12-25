/** Kept apart from family.ts so that the route can check its search params without loading the family data. */
export const evidenceLevels = ['records', 'shared-tree', 'theory', 'family', 'unknown'] as const
export type Evidence = (typeof evidenceLevels)[number]

export const evidenceText: Record<Evidence, { label: string; help: string; icon: string }> = {
  records: { label: 'Found in records', help: 'Named in an indexed census, marriage, birth or death record', icon: '✓' },
  'shared-tree': { label: 'Shared tree only', help: 'Added by other FamilySearch users and not checked yet', icon: '≈' },
  theory: { label: 'Theory', help: 'Fits the evidence but is not proven', icon: '?' },
  family: { label: 'Family knowledge', help: 'Told by family, with no record found yet', icon: '❝' },
  unknown: { label: 'Missing', help: 'Not identified yet', icon: '∅' },
}

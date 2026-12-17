import { notFound } from '@tanstack/react-router'
import { graphql, type ResumeQuery } from './tessera.gen'
import { tessera } from './tessera'

const RESUME = graphql(`query Resume {
  resume {
    name headline stack location email summary aiDevelopment
    skills { label items }
    experience { company title location startDate endDate summary highlights }
    earlierExperience { company title location startDate endDate summary highlights }
  }
}`)

export interface ResumeRole {
  company: string
  title: string
  location: string | null
  /** "Sep 2021 – Jun 2024", or "… – Present" for the current role. */
  period: string
  current: boolean
  summary: string | null
  highlights: string[]
}

export interface Resume {
  name: string
  headline: string
  stack: string[]
  location: string | null
  email: string | null
  summary: string | null
  skills: Array<{ label: string; items: string[] }>
  aiDevelopment: string[]
  experience: ResumeRole[]
  earlierExperience: ResumeRole[]
}

type RoleFields = NonNullable<NonNullable<ResumeQuery['resume']>['experience']>[number]

const monthYear = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const month = (date: string) => monthYear.format(new Date(`${date}T00:00:00Z`))

function toRole(role: RoleFields): ResumeRole {
  const start = role.startDate ? month(role.startDate) : ''
  return {
    company: role.company ?? '',
    title: role.title ?? '',
    location: role.location,
    period: `${start} – ${role.endDate ? month(role.endDate) : 'Present'}`,
    current: !role.endDate,
    summary: role.summary,
    highlights: role.highlights ?? [],
  }
}

/** The published `Resume` singleton from Tessera; throws notFound() while there is none. */
export async function getResume(): Promise<Resume> {
  const { resume } = await tessera().request(RESUME)
  if (!resume) throw notFound()
  return {
    name: resume.name ?? '',
    headline: resume.headline ?? '',
    stack: resume.stack ?? [],
    location: resume.location,
    email: resume.email,
    summary: resume.summary,
    skills: (resume.skills ?? []).map((group) => ({ label: group.label ?? '', items: group.items ?? [] })),
    aiDevelopment: resume.aiDevelopment ?? [],
    experience: (resume.experience ?? []).map(toRole),
    earlierExperience: (resume.earlierExperience ?? []).map(toRole),
  }
}

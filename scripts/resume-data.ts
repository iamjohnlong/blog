/**
 * John Long's résumé as the Tessera `Resume` singleton holds it: the seed that
 * scripts/tessera-resume.ts writes. Dates are the first of the month (YYYY-MM-01); a role
 * without `endDate` is current.
 */
export interface ResumeRoleSeed {
  company: string
  title: string
  location?: string
  startDate: string
  endDate?: string
  summary?: string
  highlights?: string[]
}

export interface ResumeSeed {
  name: string
  headline: string
  stack: string[]
  location: string
  email: string
  summary: string
  skills: Array<{ label: string; items: string[] }>
  aiDevelopment: string[]
  experience: ResumeRoleSeed[]
  earlierExperience: ResumeRoleSeed[]
}

export const resumeSeed: ResumeSeed = {
  name: 'John Long',
  headline: 'Senior Front-End Engineer',
  stack: ['React', 'Next.js', 'TypeScript', 'Node.js'],
  location: 'Remote (Felt, Idaho)',
  email: 'nakaroka@gmail.com',
  summary:
    'Front-end engineer with 14+ years building e-commerce sites, analytics dashboards, and product UIs in React, Next.js, and TypeScript. Led client-side architecture at Ten Spot and a headless CMS migration at CityPASS. Since 2024, has founded and run a wholesale farm and built its operations software with an AI-first, agent-driven workflow. Fully remote.',
  skills: [
    { label: 'Languages', items: ['TypeScript', 'JavaScript', 'Node.js', 'GraphQL', 'Perl', 'Go', 'Python'] },
    {
      label: 'Front end',
      items: ['React', 'Next.js', 'TanStack Start', 'React Query', 'Zustand', 'Redux', 'Vue/Vuex', 'Tailwind CSS', 'shadcn/ui'],
    },
    {
      label: 'Data and APIs',
      items: ['REST and OpenAPI', 'GraphQL', 'Hygraph (headless CMS)', 'SQLite with Drizzle', 'Twilio'],
    },
    { label: 'Tooling', items: ['Webpack', 'ESLint', 'Plop.js code generation', 'Electron', 'Google Apps Script'] },
  ],
  aiDevelopment: [
    'Use Claude and Claude Code daily for planning, implementation, refactoring, and code review.',
    'Run agentic coding workflows in oh-my-pi (omp), an open-source terminal agent with language-server and debugger integration, subagents, and multi-model routing.',
    'Connect agents to real tools through MCP, from email and calendars to design software.',
    'Write specs and project context files that let agents build features end to end, then review and harden the output.',
  ],
  experience: [
    {
      company: 'Organarchy',
      title: 'Founder and Operator',
      location: 'Felt, Idaho',
      startDate: '2024-06-01',
      highlights: [
        'Run a mushroom and microgreens farm supplying about 39 restaurant and hospitality accounts across Jackson, Teton Village, and Driggs, with staff and twice-weekly deliveries.',
        'Built ordering, inventory, and customer-preference tools in Google Sheets and Apps Script, covering 39 accounts and 14 microgreen varieties.',
        'Designing a farm management web app for orders, inventory, and invoicing (TanStack Start, SQLite/Drizzle, shadcn/ui), with SMS and email ordering through Twilio.',
        'Planning seed-to-package lot traceability for food safety.',
      ],
    },
    {
      company: 'CityPASS',
      title: 'Senior Software Developer',
      startDate: '2021-09-01',
      endDate: '2024-06-01',
      highlights: [
        'Led the migration of site content from static JSON files to Hygraph, a headless CMS, restructuring how content flowed through the Next.js site and cutting update overhead.',
        'Designed and built new product-page experiences to raise engagement and conversion.',
        'Rebuilt the email templating system in Perl for easier maintenance.',
        'Maintained and extended the e-commerce site built on Next.js, TypeScript, Tailwind CSS, and Zustand.',
      ],
    },
    {
      company: 'Ten Spot',
      title: 'Senior Software Engineer',
      startDate: '2020-07-01',
      endDate: '2021-09-01',
      highlights: [
        'Served as engineering lead for the architecture of all client-side applications.',
        'Ported the product from a legacy React app to a new TypeScript React app while keeping the legacy app running.',
        'Built code generation from the OpenAPI spec that produced TypeScript types, services, and type-safe React Query hooks, speeding development and enabling automated testing.',
        'Maintained the OpenAPI reference documentation with every engineering team.',
      ],
    },
    {
      company: 'CityPASS',
      title: 'Software Developer',
      startDate: '2019-08-01',
      endDate: '2020-06-01',
      highlights: [
        'Built a new checkout experience in Vue and Vuex.',
        'Modernized the codebase with ESLint and a refactored Webpack build.',
        'Rebuilt the city guide section in Tailwind CSS as a proof of concept for the main site.',
        'Redesigned messaging across all product pages in response to COVID-19.',
      ],
    },
    {
      company: 'Rakuten Marketing',
      title: 'Senior Software Developer',
      startDate: '2014-06-01',
      endDate: '2019-04-01',
      highlights: [
        'Built web interfaces and supported the JavaScript framework that served Rakuten display ads.',
        'Wrote a mobile ad tracking and rendering library for in-app ads, plus an Electron desktop app the creative team used to build and validate ads.',
        'Built a React analytics dashboard for impressions and engagement reporting.',
        'Mentored engineers and led front-end stack decisions.',
      ],
    },
  ],
  earlierExperience: [
    {
      company: 'Send Out Cards',
      title: 'Lead Front-End Developer',
      startDate: '2013-03-01',
      endDate: '2014-06-01',
      summary:
        'Led a developer and a designer. Shipped a gift shopping cart in two months ahead of the annual convention, and rebuilt the corporate site and distributor dashboards in AngularJS.',
    },
    {
      company: 'Orca Health',
      title: 'Software Developer',
      startDate: '2012-09-01',
      endDate: '2013-03-01',
      summary: "Built a doctor-search web app in Backbone.js and Ruby on Rails, plus the company's corporate sites.",
    },
  ],
}

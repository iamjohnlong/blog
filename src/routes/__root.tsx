import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { TuningContext, useTuningState } from '@/lib/parallax-tuning'
import { DevTuner } from '@/components/DevTuner'

import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'My Blog',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  component: RootComponent,
})

function RootComponent() {
  const tuning = useTuningState()
  return (
    <TuningContext.Provider value={tuning}>
      <header className="bg-slate-800 border-b border-slate-700">
        <nav className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="text-xl font-bold text-white hover:text-cyan-400 transition-colors">
            My Blog
          </Link>
          <div className="flex gap-6">
            <Link
              to="/"
              className="text-gray-300 hover:text-white transition-colors"
              activeProps={{ className: 'text-cyan-400' }}
            >
              Home
            </Link>
            <Link
              to="/blog"
              className="text-gray-300 hover:text-white transition-colors"
              activeProps={{ className: 'text-cyan-400' }}
            >
              Blog
            </Link>
          </div>
        </nav>
      </header>
      <Outlet />
      {import.meta.env.DEV && <DevTuner />}
    </TuningContext.Provider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="bg-slate-900">
        {children}
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}

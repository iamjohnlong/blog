import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <div className="min-h-screen bg-slate-900 py-16 px-6">
      <div className="max-w-3xl mx-auto text-center">
        <h1 className="text-5xl font-bold text-white mb-6">My Blog</h1>
        <p className="text-xl text-gray-400 mb-8">
          A static blog built with TanStack Start and Markdown
        </p>
        <Link
          to="/blog"
          className="inline-block px-8 py-3 bg-cyan-500 hover:bg-cyan-600 text-white font-semibold rounded-lg transition-colors"
        >
          Read the Blog
        </Link>
      </div>
    </div>
  )
}

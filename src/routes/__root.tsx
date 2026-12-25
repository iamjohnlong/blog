import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useMatch,
} from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { TanStackDevtools } from "@tanstack/react-devtools";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "My Blog",
      },
    ],
    links: [
      // The cowboy emoji from Noto Emoji; the .ico is the same drawing for browsers without SVG icons.
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400..500&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  component: RootComponent,
});

function RootComponent() {
  // The family tree fills the screen by itself, without the blog's header and footer.
  const familyTree = useMatch({ from: "/family-tree", shouldThrow: false });
  if (familyTree) return <Outlet />;
  return (
    <>
      <header className="sticky top-0 z-[1000] bg-background/80 backdrop-blur-md print:hidden">
        <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6 text-sm">
          <Link to="/" className="font-mono text-foreground transition-colors hover:text-primary">
            <span className="text-muted-foreground">~/</span>my-blog
          </Link>
          <div className="flex items-center gap-6">
            <NavLink to="/">home</NavLink>
            <NavLink to="/blog">blog</NavLink>
            <NavLink to="/resume">resume</NavLink>
          </div>
        </nav>
      </header>
      <Outlet />
      <footer className="print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-2 border-t border-border px-6 py-8 font-mono text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} my-blog</span>
          <span>
            published via <span className="text-foreground/80">zelto</span>
          </span>
        </div>
      </footer>
    </>
  );
}

function NavLink({
  to,
  children,
}: {
  to: "/" | "/blog" | "/resume";
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to === "/" }}
      className="text-muted-foreground transition-colors hover:text-foreground"
      activeProps={{ className: "!text-foreground underline decoration-primary decoration-2 underline-offset-[6px]" }}
    >
      {children}
    </Link>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}

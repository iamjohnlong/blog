import { Show, type ParentProps } from "solid-js";
import type { JSX } from "@solidjs/web";
import {
  ClientOnly,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useMatch,
} from "@tanstack/solid-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/solid-router-devtools";
import { TanStackDevtools } from "@tanstack/solid-devtools";

import "../styles.css";

export const Route = createRootRoute({
  head: () => ({
    meta: [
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
    ],
  }),
  shellComponent: RootDocument,
  component: RootComponent,
});

function RootComponent() {
  // The family tree fills the screen by itself, without the blog's header and footer.
  const familyTree = useMatch({ from: "/family-tree", shouldThrow: false });
  return (
    <>
      <Show when={!familyTree()}>
        <header class="sticky top-0 z-[1000] bg-background/80 backdrop-blur-md print:hidden">
          <nav class="mx-auto flex h-14 max-w-5xl items-center justify-between px-6 text-sm">
            <Link to="/" class="font-mono text-foreground transition-colors hover:text-primary">
              <span class="text-muted-foreground">~/</span>my-blog
            </Link>
            <div class="flex items-center gap-6">
              <NavLink to="/">home</NavLink>
              <NavLink to="/blog">blog</NavLink>
              <NavLink to="/resume">resume</NavLink>
            </div>
          </nav>
        </header>
      </Show>
      <Outlet />
      <Show when={!familyTree()}>
        <footer class="print:hidden">
          <div class="mx-auto flex max-w-5xl flex-wrap justify-between gap-2 border-t border-border px-6 py-8 font-mono text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} my-blog</span>
            <span>
              published via <span class="text-foreground/80">zelto</span>
            </span>
          </div>
        </footer>
      </Show>
    </>
  );
}

function NavLink(props: ParentProps<{ to: "/" | "/blog" | "/resume" }>) {
  return (
    <Link
      to={props.to}
      activeOptions={{ exact: props.to === "/" }}
      class="text-muted-foreground transition-colors hover:text-foreground"
      activeProps={{ class: "!text-foreground underline decoration-primary decoration-2 underline-offset-[6px]" }}
    >
      {props.children}
    </Link>
  );
}

function RootDocument(props: { children: JSX.Element }) {
  return (
    <html lang="en" class="dark">
      <head>
        <meta charset="utf-8" />
        <HeadContent />
      </head>
      <body>
        {props.children}
        <ClientOnly>
          <TanStackDevtools
            config={{
              position: "bottom-right",
            }}
            plugins={[
              {
                name: "Tanstack Router",
                render: () => <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
        </ClientOnly>
        <Scripts />
      </body>
    </html>
  );
}

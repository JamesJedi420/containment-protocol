import type { PropsWithChildren } from 'react'
import { BrowserRouter, HashRouter } from 'react-router'

export function AppRouter({ children }: PropsWithChildren) {
  // Keep URL replacements observable before a subsequent browser Back or Forward.
  // A deferred router update can be superseded before the shell records its entry key.
  // Pages cannot rewrite deep paths to index.html; keep routes in the fragment.
  return import.meta.env.MODE === 'pages' ? (
    <HashRouter useTransitions={false}>{children}</HashRouter>
  ) : (
    <BrowserRouter useTransitions={false}>{children}</BrowserRouter>
  )
}

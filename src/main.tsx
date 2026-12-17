import { createRoot } from "react-dom/client";
import { lazy, Suspense, useState, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Routes,
  Route,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import {
  Bell,
  LayoutGrid,
  Code2,
  ChartNoAxesCombined,
  Network,
  Database,
  ListTree,
  Workflow,
  Target,
  Gauge,
  Search,
  PanelLeft,
  Menu,
  X,
} from "lucide-react";
import { useSocket } from "./data";
import Dashboard from "./Dashboard";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./layout.css";
const routes = [
  ["/", LayoutGrid, "Dashboard", Dashboard],
  ["/events", ListTree, "Event trace", lazy(() => import("./Events"))],
  [
    "/repos",
    Code2,
    "Repositories",
    lazy(() => import("./Explore").then((m) => ({ default: m.Repos }))),
  ],
  [
    "/insights",
    ChartNoAxesCombined,
    "Insights",
    lazy(() =>
      import("./Analytics").then((m) => ({ default: m.InsightsPage })),
    ),
  ],
  [
    "/alerts",
    Bell,
    "Alerts",
    lazy(() => import("./Explore").then((m) => ({ default: m.Alerts }))),
  ],
  [
    "/map",
    Network,
    "Similarity map",
    lazy(() => import("./Explore").then((m) => ({ default: m.MapPage }))),
  ],
  [
    "/accuracy",
    Target,
    "Accuracy lab",
    lazy(() => import("./Analytics").then((m) => ({ default: m.Accuracy }))),
  ],
  ["/stress-test", Gauge, "Stress test", lazy(() => import("./StressTest"))],
  [
    "/collections",
    Database,
    "Collections",
    lazy(() => import("./Analytics").then((m) => ({ default: m.Collections }))),
  ],
  [
    "/pipeline",
    Workflow,
    "Pipeline",
    lazy(() =>
      import("./Analytics").then((m) => ({ default: m.PipelinePage })),
    ),
  ],
] as const;
const Detail = lazy(() =>
  import("./Explore").then((m) => ({ default: m.DetailPage })),
);
const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10000 } },
});
function App() {
  const [open, toggle] = useState(false),
    search = useRef<HTMLInputElement>(null),
    go = useNavigate(),
    loc = useLocation();
  const { connected, notice } = useSocket();
  useEffect(() => {
    toggle(false);
    window.scrollTo(0, 0);
    document.title =
      (routes.find(([p]) => loc.pathname === p)?.[2] || "Repository") +
      " · StarStorm";
  }, [loc.pathname]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === "Escape") toggle(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <a className="skip" href="#main">
        Skip navigation
      </a>
      {open && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <nav id="nav" aria-label="Main navigation" className={open ? "open" : ""}>
        <Link to="/" aria-label="Home">
          <img src="/star.svg" width="46" alt="" />
        </Link>
        {routes.map(([p, Icon, label]) => (
          <NavLink
            key={p}
            to={p}
            title={label}
            aria-label={label}
            onClick={() => toggle(false)}
          >
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
        <button
          aria-label="Toggle sidebar"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <PanelLeft />}
          <span>Collapse</span>
        </button>
      </nav>
      <main id="main">
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="nav"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <Link to="/" className="brand">
            StarStorm<small>GitHub Trend Radar</small>
          </Link>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              go(
                "/repos?q=" + encodeURIComponent(search.current!.value.trim()),
              );
              search.current!.value = "";
            }}
          >
            <label htmlFor="site-search" className="searchlabel">
              <Search size={19} />
              Search
            </label>
            <input
              id="site-search"
              aria-label="Search repositories"
              maxLength={100}
              ref={search}
              placeholder="Repository name"
            />
            <kbd>Ctrl K</kbd>
          </form>
          <Link className="bell" aria-label="Alert feed" to="/alerts">
            <Bell />
            {notice && <i />}
          </Link>
          <div className="user">
            <b>OM</b>
            <span>
              Omar<small>Workspace</small>
            </span>
          </div>
        </header>
        {notice && (
          <Link
            role="status"
            className="toast"
            to={"/alerts?id=" + encodeURIComponent(notice._id)}
          >
            New spike · {notice.repo}
          </Link>
        )}
        <Suspense fallback={<p>Loading…</p>}>
          <Routes>
            {routes.map(([p, , , Page]) => (
              <Route
                key={p}
                path={p}
                element={<Page connected={connected} />}
              />
            ))}
            <Route path="/repos/:owner/:name" element={<Detail />} />
            <Route path="*" element={<Link to="/">Return to dashboard</Link>} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </MotionConfig>,
);

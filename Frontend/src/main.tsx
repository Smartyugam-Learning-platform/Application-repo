import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { AuthProvider } from "./contexts/AuthContext";
import { Provider, useSession } from "./store/local";
import { pages } from "./data/catalog";
import { homeFor } from "./services/auth";
import { Landing } from "./features/Landing";
import { Onboarding } from "./features/Public";
import { ProfilePage } from "./features/ProfilePage";
import { SyllabiBrowser } from "./features/SyllabiBrowser";
import { AdminSyllabi } from "./features/AdminSyllabi";
import { AdminDocuments } from "./features/AdminDocuments";
import { RequireAdmin, RequireAuth } from "./components/RouteGuards";
import { studentRoutes } from "./features/students/routes";
import { Shell } from "./components/Shell";
import "./styles/base.css";
import "./styles/public.css";
import "./styles/workspace.css";
import "./styles/themes.css";
import "./styles/dashboards.css";
import "./styles/landing.css";

function Workspace() {
  const { classId, page = "home" } = useParams();
  const { search, hash } = useLocation();
  const { profile } = useSession();
  if (!profile) return <Navigate to="/signin" replace />;
  const entry = studentRoutes.find((r) => r.config.grade === profile.grade);
  if (!entry) return <Navigate to="/signin" replace />;
  if (
    !Object.hasOwn(entry.pages, page) ||
    (classId && classId !== entry.config.id)
  )
    return <Navigate to={homeFor(profile)} replace />;
  if (!classId)
    return (
      <Navigate
        replace
        to={"/explorers/" + entry.config.id + "/" + page + search + hash}
      />
    );
  const Page = entry.pages[page];
  return (
    <Shell key={profile.id} w={profile.world} p={page}>
      <Page />
    </Shell>
  );
}

function App() {
  const { profile, values } = useSession();
  const { pathname, hash } = useLocation();
  const home = profile ? homeFor(profile) : "/";
  useEffect(() => {
    const page = pathname.split("/").at(-1) || "";
    let title = "Sign up";
    if (pathname === "/") title = "LearnPlay AI";
    else if (page === "signin") title = "Sign in";
    else if (Object.hasOwn(pages.explorers, page))
      title = pages.explorers[page];
    document.title = title + " · Little Explorers";
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
    window.speechSynthesis?.cancel();
  }, [pathname, hash]);
  return (
    <MotionConfig reducedMotion={values.reducedMotion ? "always" : "user"}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Routes>
        <Route
          path="/"
          element={profile ? <Navigate to={home} replace /> : <Landing />}
        />
        <Route path="/signin" element={<Onboarding sign />} />
        <Route path="/register" element={<Onboarding />} />
        <Route path="/onboarding/:step" element={<Onboarding />} />
        <Route path="/login" element={<Navigate to="/signin" replace />} />
        <Route path="/signup" element={<Navigate to="/register" replace />} />
        <Route path="/profile-setup" element={<ProfilePage setup />} />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="/syllabi"
          element={
            <RequireAuth>
              <SyllabiBrowser />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/syllabi"
          element={
            <RequireAdmin>
              <AdminSyllabi />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/documents"
          element={
            <RequireAdmin>
              <AdminDocuments />
            </RequireAdmin>
          }
        />
        <Route path="/explorers/:classId/:page" element={<Workspace />} />
        <Route path="/explorers/:page" element={<Workspace />} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <AuthProvider>
      <Provider>
        <App />
      </Provider>
    </AuthProvider>
  </BrowserRouter>,
);

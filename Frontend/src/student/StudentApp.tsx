import { BookOpen, ChartNoAxesColumn, ClipboardCheck, House, MessageCircleQuestion, NotebookPen, CalendarCheck, FlaskConical, UserRound } from "lucide-react";
import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { joinResults } from "../labs/results";
import { api } from "../lib/api";
import { SYLLABUS } from "../lib/format";
import type { StudyState } from "../lib/types";
import { Shell, type NavItem } from "../ui/Shell";
import { Skeleton } from "../ui/ui";
import { CatalogProvider } from "./catalog";
import { TutorCorner, TutorProvider, TutorTab } from "./chat";

const Home = lazy(() => import("./Home"));
const Subjects = lazy(() => import("./Subjects"));
const Explore = lazy(() => import("./Explore"));
const LabPage = lazy(() => import("./Explore").then((file) => ({ default: file.LabPage })));
const Lesson = lazy(() => import("./Lesson"));
const TutorPage = lazy(() => import("./TutorPage"));
const Practice = lazy(() => import("./Practice"));
const Test = lazy(() => import("./Test"));
const Results = lazy(() => import("./Results"));
const Planner = lazy(() => import("./Planner"));
const Progress = lazy(() => import("./Progress"));
const Notes = lazy(() => import("./Notes"));
const ProfilePage = lazy(() => import("./Profile"));

const items: NavItem[] = [
  { to: "/home", label: "Home", icon: House, phone: true },
  { to: "/explore", label: "Explore", icon: FlaskConical, phone: true },
  { to: "/subjects", label: "Subjects", icon: BookOpen, phone: true, also: ["/lesson"] },
  { to: "/tutor", label: "Tutor", icon: MessageCircleQuestion },
  { to: "/practice", label: "Practice", icon: ClipboardCheck, phone: true, also: ["/results"] },
  { to: "/planner", label: "Planner", icon: CalendarCheck },
  { to: "/progress", label: "Progress", icon: ChartNoAxesColumn },
  { to: "/notes", label: "Notes", icon: NotebookPen },
];

const page = (element: React.ReactNode) => <Suspense fallback={<Skeleton rows={4} />}>{element}</Suspense>;

export default function StudentApp() {
  const { profile } = useAuth();
  useEffect(() => {
    void api<StudyState>("/learning/scholar/state").then((state) => joinResults(state.labs)).catch(() => undefined);
  }, []);
  return (
    <CatalogProvider>
      <TutorProvider>
      <Routes>
        <Route path="/test/:id" element={page(<Test />)} />
        <Route
          element={
            <Shell
              items={items}
              home="/home"
              name={profile?.nickname ?? "Student"}
              detail={SYLLABUS}
              footer={<Link to="/profile" title="Profile"><UserRound size={20} aria-hidden /><span>Profile</span></Link>}
              extra={<TutorCorner />}
              dock={<TutorTab />}
            />
          }
        >
          <Route path="/home" element={page(<Home />)} />
          <Route path="/subjects/:subject?" element={page(<Subjects />)} />
          <Route path="/explore" element={page(<Explore />)} />
          <Route path="/explore/:lab" element={page(<LabPage />)} />
          <Route path="/lesson/:chapter" element={page(<Lesson />)} />
          <Route path="/tutor" element={page(<TutorPage />)} />
          <Route path="/practice" element={page(<Practice />)} />
          <Route path="/results/:id" element={page(<Results />)} />
          <Route path="/planner" element={page(<Planner />)} />
          <Route path="/progress" element={page(<Progress />)} />
          <Route path="/notes" element={page(<Notes />)} />
          <Route path="/profile" element={page(<ProfilePage />)} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Route>
      </Routes>
      </TutorProvider>
    </CatalogProvider>
  );
}

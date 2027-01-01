import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/lexend/latin-500.css";
import "@fontsource/lexend/latin-600.css";
import "@fontsource/noto-sans-tamil/tamil-400.css";
import "@fontsource/noto-sans-tamil/tamil-600.css";
import "./styles.css";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { Blocked, Setup, VerifyEmail } from "./auth/Gates";
import { SignIn } from "./auth/SignIn";
import { Mark } from "./ui/Brand";

const Landing = lazy(() => import("./Landing"));
const StudentApp = lazy(() => import("./student/StudentApp"));
const AdminApp = lazy(() => import("./admin/AdminApp"));

const Wait = () => <div className="center" role="status" aria-label="Loading"><Mark size={84} draw /></div>;

function Root() {
  const { status, account, profile, error } = useAuth();
  if (status === "loading") return <Wait />;
  if (status === "error") return <Blocked title="We could not open your account" text={error} retry={() => location.reload()} />;
  if (status === "signed-out") {
    // Any other address asks for sign-in and then opens, so shared links still work.
    return (
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/signup" element={<SignIn key="up" mode="up" />} />
        <Route path="/reset" element={<SignIn key="reset" mode="reset" />} />
        <Route path="*" element={<SignIn key="in" mode="in" />} />
      </Routes>
    );
  }
  if (status === "unverified") return <VerifyEmail />;
  if (account?.role === "admin") {
    return <Routes><Route path="/admin/*" element={<AdminApp />} /><Route path="*" element={<Navigate to="/admin/overview" replace />} /></Routes>;
  }
  if (!profile?.grade_code) return <Setup />;
  if (profile.grade_code !== "class-09") {
    return <Blocked title="Only Class 9 is open now" text="Your account is set to another class, so there is nothing to open here yet." />;
  }
  return <StudentApp />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider><Suspense fallback={<Wait />}><Root /></Suspense></AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

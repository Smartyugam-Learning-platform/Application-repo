import { ChartNoAxesColumn, FileCheck2, History, LibraryBig, UsersRound } from "lucide-react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { Shell, type NavItem } from "../ui/Shell";
import Audit from "./Audit";
import Content from "./Content";
import Overview from "./Overview";
import Review from "./Review";
import Students from "./Students";

const items: NavItem[] = [
  { to: "/admin/overview", label: "Overview", icon: ChartNoAxesColumn, phone: true },
  { to: "/admin/students", label: "Students", icon: UsersRound, phone: true },
  { to: "/admin/content", label: "Content", icon: LibraryBig, phone: true },
  { to: "/admin/review", label: "Review", icon: FileCheck2, phone: true },
  { to: "/admin/audit", label: "Audit log", icon: History, phone: true },
];

export default function AdminApp() {
  const { account } = useAuth();
  return (
    <Routes>
      <Route element={<Shell items={items} home="/admin/overview" name="Admin" detail={account?.email} />}>
        <Route path="overview" element={<Overview />} />
        <Route path="students" element={<Students />} />
        <Route path="content" element={<Content />} />
        <Route path="review/:chapter?" element={<Review />} />
        <Route path="audit" element={<Audit />} />
        <Route path="*" element={<Navigate to="/admin/overview" replace />} />
      </Route>
    </Routes>
  );
}

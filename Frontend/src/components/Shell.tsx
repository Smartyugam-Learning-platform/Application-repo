import {
  createContext,
  startTransition,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { worlds, pages, gradeName, type World } from "../data/catalog";
import { useStore, useLocal } from "../store/local";
import { useAuth } from "../contexts/AuthContext";
import { guide, sections } from "../data/guidance";
import { Brand, I, Modal, Toggle } from "./ui";
import { useParams } from "react-router-dom";

export const OpenToolsContext = createContext<() => void>(() => {});

export const symbols: Record<string, string> = {
  home: "house",
  subjects: "collection",
  map: "map",
  lesson: "journal-text",
  tutor: "stars",
  voice: "mic",
  storybook: "book",
  visual: "sun",
  quiz: "puzzle",
  results: "bar-chart",
  rewards: "bricks",
  progress: "graph-up",
};
const navs = { explorers: ["home", "subjects", "tutor", "rewards"] };
export function Shell({
  w,
  p,
  features,
  children,
}: {
  w: World;
  p: string;
  features?: string[];
  children: ReactNode;
}) {
  const { profile, values, set, logout } = useStore(),
    { isAdmin, clearAuth } = useAuth(),
    [news, N] = useState(false),
    [read, Read] = useLocal<string[]>("notificationsRead." + profile.id, []),
    [menu, M] = useState(false),
    [demo, D] = useState(false),
    [search, Q] = useState(""),
    go = useNavigate(),
    loc = useLocation(),
    { classId } = useParams();
  const base = "/" + w + "/" + (classId ? classId + "/" : "");
  useEffect(() => {
    M(false);
    Q("");
  }, [loc.pathname]);
  function openTools() {
    M(true);
  }
  function leaveWorkspace(destination: "/" | "/signin") {
    // Apply the route change and the signed-out state together.
    startTransition(() => {
      clearAuth();
      logout();
      go(destination, { replace: true });
    });
  }
  function closeMenu() {
    M(false);
    Q("");
  }
  const navigation = sections[w].map(([label, tools, count]) => ({
    label,
    tools: features ? tools.filter((key) => features.includes(key)) : tools,
    count,
  }));
  const groups = navigation
    .map(({ label, tools }) => ({
      label,
      tools: tools.filter((k) =>
        [label, pages[w][k], guide[w][k]]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      ),
    }))
    .filter((group) => group.tools.length);
  const nav = (items: [string, string][], described = false) =>
    items.map(([k, title]) => (
      <Link
        aria-current={k === p ? "page" : undefined}
        className={k === p ? "current" : ""}
        key={k}
        to={base + k}
        title={described ? undefined : title}
        aria-label={title}
        aria-describedby={described ? "guide-" + k : undefined}
        onClick={described ? closeMenu : undefined}
      >
        <I n={symbols[k] || "circle"} />
        <span>
          {title}
          {described && <small id={"guide-" + k}>{guide[w][k]}</small>}
        </span>
      </Link>
    ));

  const updates = [
    { id: "intro", text: "Your Little Explorers demo is ready.", path: "home" },
    { id: "lesson", text: "Continue your current lesson.", path: "lesson" },
  ];
  return (
    <div className="shell explorers">
      <div className="workspace">
        <header className="appbar">
          <div className="row">
            <button
              className="icon"
              aria-label="Open navigation"
              onClick={openTools}
            >
              <I n="list" />
            </button>
            <Brand />
          </div>
          <div className="row">
            <button
              className="icon notice-control"
              aria-label="Notifications"
              onClick={() => N(true)}
            >
              <I n="bell" />
              {updates.some((x) => !read.includes(x.id)) && <b />}
            </button>
            <button
              className="profile-button"
              style={{
                background:
                  "linear-gradient(135deg, #fff7ed 0%, #fef3c7 50%, #e0f2fe 100%)",
                border: "1.5px solid rgba(245, 158, 11, 0.35)",
                borderRadius: "14px",
                padding: "0.45rem 0.85rem",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.65rem",
                boxShadow: "0 2px 8px rgba(245, 158, 11, 0.12)",
              }}
              onClick={() => D(true)}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "28px",
                  height: "28px",
                  borderRadius: "9px",
                  background: "linear-gradient(135deg, #f59e0b, #ec4899)",
                  color: "#fff",
                  fontSize: "0.9rem",
                  flexShrink: 0,
                }}
              >
                <I n="stars" />
              </span>
              <span style={{ textAlign: "left" }}>
                <strong style={{ display: "block", lineHeight: 1.15 }}>
                  {profile.name}
                </strong>
                <small style={{ color: "#92400e", fontWeight: 600 }}>
                  {gradeName(profile.grade) || worlds[w]}
                </small>
              </span>
              <I n="gear" />
            </button>
          </div>
        </header>
        <main id="main" className="workspace-main" key={profile.id + w + p}>
          {p !== "home" && (
            <div className="page-guide">
              <div className="crumb">
                <Link to={base + "home"}>{worlds[w]}</Link>
                <I n="chevron-right" />
                {pages[w][p]}
              </div>
              <p>{guide[w][p]}</p>
            </div>
          )}
          <OpenToolsContext.Provider value={openTools}>
            {children}
          </OpenToolsContext.Provider>
        </main>
      </div>
      {navs[w].length > 0 && (
        <nav aria-label="Mobile navigation" className="bottom-nav">
          {nav(
            navs[w].map((k) => [
              k,
              (
                {
                  home: "Home",
                  subjects: "Subjects",
                  tutor: "AI Tutor",
                  rewards: "Castle",
                } as Record<string, string>
              )[k] || pages[w][k],
            ]),
          )}
          <button onClick={openTools}>
            <I n="grid" />
            <span>More</span>
          </button>
        </nav>
      )}
      {news && (
        <Modal title="Notifications" close={() => N(false)}>
          {updates.map((n) => (
            <button
              className="record"
              key={n.id}
              onClick={() => {
                Read([...new Set([...read, n.id])]);
                N(false);
                go(base + n.path);
              }}
            >
              <span>{n.text}</span>
              <small>{read.includes(n.id) ? "Read" : "Unread"}</small>
            </button>
          ))}
          <button
            className="text-button"
            onClick={() => Read(updates.map((n) => n.id))}
          >
            Mark all as read
          </button>
        </Modal>
      )}
      {menu && (
        <Modal close={closeMenu} title="What can I do?">
          <div className="tool-guide">
            <label>
              Find an activity
              <input
                autoFocus
                type="search"
                value={search}
                onChange={(e) => Q(e.target.value)}
                placeholder={"Try story or castle"}
              />
            </label>
            <nav aria-label="All tools">
              <section>
                <h3>Curriculum & Library</h3>
                <div className="drawer-links">
                  <Link className="drawer-link" to="/profile" onClick={closeMenu}>
                    <I n="person" />
                    <span>
                      <strong>Student Profile</strong>
                      <small>Edit nickname, standard, and syllabus</small>
                    </span>
                  </Link>
                  <Link className="drawer-link" to="/syllabi" onClick={closeMenu}>
                    <I n="book" />
                    <span>
                      <strong>Published Syllabi</strong>
                      <small>Browse subjects, chapters, and topics</small>
                    </span>
                  </Link>
                  {isAdmin && (
                    <>
                      <Link className="drawer-link" to="/admin/syllabi" onClick={closeMenu}>
                        <I n="pencil" />
                        <span>
                          <strong>Manage Syllabi (Admin)</strong>
                          <small>Create, edit, publish, or delete syllabi</small>
                        </span>
                      </Link>
                      <Link className="drawer-link" to="/admin/documents" onClick={closeMenu}>
                        <I n="file-earmark-pdf" />
                        <span>
                          <strong>Documents & PDFs (Admin)</strong>
                          <small>Upload PDFs, check ingestion status, preview pages</small>
                        </span>
                      </Link>
                    </>
                  )}
                </div>
              </section>
              {groups.map(({ label, tools }) => (
                <section key={label}>
                  <h3>{label}</h3>
                  <div className="drawer-links">
                    {nav(
                      tools.map((k) => [k, pages[w][k]]),
                      true,
                    )}
                  </div>
                </section>
              ))}
            </nav>
            {!groups.length && (
              <p role="status">
                No matches.{" "}
                <button className="text-button" onClick={() => Q("")}>
                  Show all tools
                </button>
              </p>
            )}
          </div>
        </Modal>
      )}

      {demo && (
        <Modal title="Student profile" close={() => D(false)}>
          <p>
            {profile.name} · {gradeName(profile.grade)} · {profile.board}
          </p>
          <Toggle
            label="Reduced motion"
            checked={!!values.reducedMotion}
            change={(v) => set("reducedMotion", v)}
          />
          <div className="actions">
            <Link
              className="btn secondary"
              to="/profile"
              onClick={() => D(false)}
            >
              Edit profile
            </Link>
            <button className="btn" onClick={() => leaveWorkspace("/")}>
              Sign out
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

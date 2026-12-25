import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  apiClient,
  ApiError,
  isApiConfigured,
  type SyllabusItem,
} from "../api/client";
import { Brand, I } from "../components/ui";
import { useAuth } from "../contexts/AuthContext";
import { homeFor } from "../services/auth";
import { useSession } from "../store/local";

export function SyllabiBrowser() {
  const { profile } = useSession();
  const { isAdmin, role } = useAuth();
  const [syllabi, setSyllabi] = useState<SyllabusItem[]>([]);
  const [selected, setSelected] = useState<SyllabusItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isApiConfigured()) {
        setError("Backend API URL (VITE_API_BASE_URL) is not configured yet.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const items = await apiClient.listSyllabi(true);
        if (active) setSyllabi(items);
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : "Failed to load syllabi.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function openSyllabus(item: SyllabusItem) {
    if (item.subjects && item.subjects.length > 0) {
      setSelected(item);
      return;
    }
    setDetailLoading(true);
    setError(null);
    try {
      const full = await apiClient.getSyllabus(item.id);
      setSelected(full);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load syllabus details.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div className="wrap" style={{ padding: "2rem 0" }}>
      <header className="nav-wrap" style={{ marginBottom: "1.5rem" }}>
        <Brand />
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
          <span className="chip">Role: {role}</span>
          {profile && (
            <Link className="btn secondary" to={homeFor(profile)}>
              <I n="house" /> Workspace
            </Link>
          )}
          {isAdmin && (
            <>
              <Link className="btn secondary" to="/admin/syllabi">
                Manage Syllabi
              </Link>
              <Link className="btn secondary" to="/admin/documents">
                Documents
              </Link>
            </>
          )}
        </div>
      </header>

      <main id="main">
        <h1>Published Syllabi</h1>
        <p style={{ marginBottom: "1.25rem" }}>
          Browse published syllabi, subjects, chapters, and topics.
        </p>

        {error && (
          <div className="panel" role="alert" style={{ marginBottom: "1rem" }}>
            {error}
          </div>
        )}

        {loading ? (
          <p role="status">Loading syllabi…</p>
        ) : syllabi.length === 0 ? (
          <div className="panel">
            <p>No published syllabi are available yet.</p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(260px, 1fr) minmax(300px, 2fr)",
              gap: "1.25rem",
              alignItems: "start",
            }}
          >
            <div style={{ display: "grid", gap: "0.75rem" }}>
              {syllabi.map((item) => {
                const isActive = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`panel choice ${isActive ? "selected" : ""}`}
                    style={{ textAlign: "left", width: "100%" }}
                    onClick={() => void openSyllabus(item)}
                  >
                    <div>
                      <strong>{item.title}</strong>
                      <div style={{ fontSize: "0.875rem", opacity: 0.8 }}>
                        {[item.board, item.grade].filter(Boolean).join(" · ") ||
                          "General"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="panel">
              {detailLoading ? (
                <p role="status">Loading subjects and chapters…</p>
              ) : !selected ? (
                <p>Select a syllabus to view its subjects, chapters, and topics.</p>
              ) : (
                <div>
                  <h2>{selected.title}</h2>
                  {selected.description && <p>{selected.description}</p>}
                  {!selected.subjects || selected.subjects.length === 0 ? (
                    <p style={{ opacity: 0.8 }}>
                      No subjects have been added to this syllabus yet.
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: "1rem", marginTop: "1rem" }}>
                      {selected.subjects.map((subject) => (
                        <section
                          key={subject.id}
                          style={{
                            borderTop: "1px solid rgba(0,0,0,0.1)",
                            paddingTop: "0.75rem",
                          }}
                        >
                          <h3>{subject.name}</h3>
                          {subject.description && <p>{subject.description}</p>}
                          {subject.chapters && subject.chapters.length > 0 ? (
                            <ul style={{ marginLeft: "1.25rem", marginTop: "0.5rem" }}>
                              {subject.chapters.map((chapter) => (
                                <li key={chapter.id} style={{ marginBottom: "0.5rem" }}>
                                  <strong>{chapter.title}</strong>
                                  {chapter.topics && chapter.topics.length > 0 && (
                                    <ul style={{ marginLeft: "1.25rem", marginTop: "0.25rem" }}>
                                      {chapter.topics.map((topic) => (
                                        <li key={topic.id}>{topic.title}</li>
                                      ))}
                                    </ul>
                                  )}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p style={{ fontSize: "0.9rem", opacity: 0.75 }}>
                              No chapters yet.
                            </p>
                          )}
                        </section>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

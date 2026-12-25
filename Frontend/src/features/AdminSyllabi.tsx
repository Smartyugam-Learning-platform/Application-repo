import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  apiClient,
  ApiError,
  isApiConfigured,
  type SyllabusItem,
  type SyllabusPayload,
} from "../api/client";
import { Brand, I } from "../components/ui";
import { boardNames } from "../data/catalog";

const emptyForm: SyllabusPayload = {
  title: "",
  description: "",
  board: boardNames[0],
  grade: "",
  is_published: false,
};

export function AdminSyllabi() {
  const [syllabi, setSyllabi] = useState<SyllabusItem[]>([]);
  const [form, setForm] = useState<SyllabusPayload>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadSyllabi = useCallback(async () => {
    if (!isApiConfigured()) {
      setError("Backend API URL (VITE_API_BASE_URL) is not configured yet.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const items = await apiClient.listSyllabi(false);
      setSyllabi(items);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load syllabi.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSyllabi();
  }, [loadSyllabi]);

  function startEdit(item: SyllabusItem) {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description || "",
      board: item.board || boardNames[0],
      grade: item.grade || "",
      is_published: Boolean(item.is_published),
    });
    setStatusMessage(null);
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("Syllabus title is required.");
      return;
    }
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      if (editingId) {
        await apiClient.updateSyllabus(editingId, form);
        setStatusMessage("Syllabus updated.");
      } else {
        await apiClient.createSyllabus(form);
        setStatusMessage("Syllabus created.");
      }
      resetForm();
      await loadSyllabi();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to save syllabus.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: SyllabusItem) {
    if (!window.confirm(`Delete syllabus "${item.title}"?`)) return;
    setError(null);
    setStatusMessage(null);
    try {
      await apiClient.deleteSyllabus(item.id);
      if (editingId === item.id) resetForm();
      setStatusMessage("Syllabus deleted.");
      await loadSyllabi();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to delete syllabus.",
      );
    }
  }

  return (
    <div className="wrap" style={{ padding: "2rem 0" }}>
      <header className="nav-wrap" style={{ marginBottom: "1.5rem" }}>
        <Brand />
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <Link className="btn secondary" to="/syllabi">
            <I n="book" /> Published Syllabi
          </Link>
          <Link className="btn secondary" to="/admin/documents">
            <I n="file-earmark-pdf" /> Documents
          </Link>
        </div>
      </header>

      <main id="main">
        <h1>Manage Syllabi (Admin)</h1>
        {error && (
          <div className="panel" role="alert" style={{ marginBottom: "1rem" }}>
            {error}
          </div>
        )}
        {statusMessage && (
          <div className="panel" role="status" style={{ marginBottom: "1rem" }}>
            {statusMessage}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(280px, 1fr) minmax(320px, 1.5fr)",
            gap: "1.5rem",
            alignItems: "start",
          }}
        >
          <form className="panel" onSubmit={handleSubmit}>
            <h2>{editingId ? "Edit Syllabus" : "Create Syllabus"}</h2>
            <label>
              Title
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Class 4 Science"
              />
            </label>
            <label>
              Board
              <input
                value={form.board || ""}
                onChange={(e) => setForm({ ...form, board: e.target.value })}
                placeholder="CBSE"
              />
            </label>
            <label>
              Grade
              <input
                value={form.grade || ""}
                onChange={(e) => setForm({ ...form, grade: e.target.value })}
                placeholder="e.g. Class 4"
              />
            </label>
            <label>
              Description
              <textarea
                rows={3}
                value={form.description || ""}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Short overview of this syllabus"
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input
                type="checkbox"
                checked={Boolean(form.is_published)}
                onChange={(e) =>
                  setForm({ ...form, is_published: e.target.checked })
                }
              />
              Published (visible to students)
            </label>
            <div className="actions" style={{ marginTop: "1rem" }}>
              {editingId && (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={resetForm}
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="btn" disabled={saving}>
                {saving
                  ? "Saving…"
                  : editingId
                    ? "Save changes"
                    : "Create syllabus"}
              </button>
            </div>
          </form>

          <div className="panel">
            <h2>All Syllabi</h2>
            {loading ? (
              <p role="status">Loading syllabi…</p>
            ) : syllabi.length === 0 ? (
              <p>No syllabi created yet.</p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem", marginTop: "0.75rem" }}>
                {syllabi.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "1rem",
                      padding: "0.75rem",
                      border: "1px solid rgba(0,0,0,0.1)",
                      borderRadius: "0.75rem",
                    }}
                  >
                    <div>
                      <strong>{item.title}</strong>
                      <div style={{ fontSize: "0.875rem", opacity: 0.8 }}>
                        {[item.board, item.grade].filter(Boolean).join(" · ") ||
                          "General"}{" "}
                        · {item.is_published ? "Published" : "Draft"}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        type="button"
                        className="chip"
                        onClick={() => startEdit(item)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="chip"
                        onClick={() => void handleDelete(item)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

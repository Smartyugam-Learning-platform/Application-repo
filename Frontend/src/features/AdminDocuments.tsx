import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  apiClient,
  ApiError,
  isApiConfigured,
  type DocumentItem,
  type DocumentPageItem,
  type SyllabusItem,
} from "../api/client";
import { Brand, I } from "../components/ui";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function statusLabel(doc: DocumentItem): string {
  return doc.ingestion_status || doc.status || "pending";
}

function formatBytes(bytes?: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminDocuments() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [syllabi, setSyllabi] = useState<SyllabusItem[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [syllabusId, setSyllabusId] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [pages, setPages] = useState<DocumentPageItem[]>([]);
  const [pagesLoading, setPagesLoading] = useState(false);

  const loadAll = useCallback(async () => {
    if (!isApiConfigured()) {
      setError("Backend API URL (VITE_API_BASE_URL) is not configured yet.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [docs, syl] = await Promise.all([
        apiClient.listDocuments(),
        apiClient.listSyllabi(false).catch(() => []),
      ]);
      setDocuments(docs);
      setSyllabi(syl);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load documents.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleUpload(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setStatusMessage(null);
    if (!file) {
      setError("Select a PDF file to upload.");
      return;
    }
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Only PDF files are supported.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("PDF file must be 10 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      await apiClient.uploadDocument(file, title, syllabusId);
      setFile(null);
      setTitle("");
      setStatusMessage("PDF uploaded and queued for ingestion.");
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to upload PDF.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function handlePreviewPages(doc: DocumentItem) {
    setPreviewDoc(doc);
    setPages([]);
    setPagesLoading(true);
    setError(null);
    try {
      const result = await apiClient.getDocumentPages(doc.id);
      setPages(result);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load document pages.",
      );
    } finally {
      setPagesLoading(false);
    }
  }

  async function handleDelete(doc: DocumentItem) {
    if (!window.confirm(`Delete document "${doc.title || doc.filename}"?`))
      return;
    setError(null);
    setStatusMessage(null);
    try {
      await apiClient.deleteDocument(doc.id);
      if (previewDoc?.id === doc.id) {
        setPreviewDoc(null);
        setPages([]);
      }
      setStatusMessage("Document deleted.");
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to delete document.",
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
          <Link className="btn secondary" to="/admin/syllabi">
            <I n="pencil" /> Manage Syllabi
          </Link>
        </div>
      </header>

      <main id="main">
        <h1>Documents & PDF Ingestion (Admin)</h1>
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
          <form className="panel" onSubmit={handleUpload}>
            <h2>Upload PDF (max 10 MB)</h2>
            <label>
              PDF File
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
            <label>
              Title (optional)
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 1 Notes"
              />
            </label>
            {syllabi.length > 0 && (
              <label>
                Syllabus (optional)
                <select
                  value={syllabusId}
                  onChange={(e) => setSyllabusId(e.target.value)}
                >
                  <option value="">None</option>
                  {syllabi.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="actions" style={{ marginTop: "1rem" }}>
              <button type="submit" className="btn" disabled={uploading}>
                {uploading ? "Uploading…" : "Upload PDF"}
              </button>
            </div>
          </form>

          <div className="panel">
            <h2>Uploaded Documents</h2>
            {loading ? (
              <p role="status">Loading documents…</p>
            ) : documents.length === 0 ? (
              <p>No documents uploaded yet.</p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem", marginTop: "0.75rem" }}>
                {documents.map((doc) => {
                  const status = statusLabel(doc);
                  return (
                    <div
                      key={doc.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "1rem",
                        padding: "0.75rem",
                        border: "1px solid rgba(0,0,0,0.1)",
                        borderRadius: "0.75rem",
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <strong>{doc.title || doc.filename}</strong>
                        <div style={{ fontSize: "0.875rem", opacity: 0.8 }}>
                          {doc.filename}
                          {doc.file_size_bytes
                            ? ` · ${formatBytes(doc.file_size_bytes)}`
                            : ""}
                          {typeof doc.page_count === "number"
                            ? ` · ${doc.page_count} pages`
                            : ""}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <span className="chip">{status}</span>
                        <button
                          type="button"
                          className="chip"
                          onClick={() => void handlePreviewPages(doc)}
                        >
                          Preview pages
                        </button>
                        <button
                          type="button"
                          className="chip"
                          onClick={() => void handleDelete(doc)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {previewDoc && (
          <section className="panel" style={{ marginTop: "1.5rem" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "0.75rem",
              }}
            >
              <h2>
                Page Preview: {previewDoc.title || previewDoc.filename}
              </h2>
              <button
                type="button"
                className="chip"
                onClick={() => {
                  setPreviewDoc(null);
                  setPages([]);
                }}
              >
                Close
              </button>
            </div>
            {pagesLoading ? (
              <p role="status">Loading extracted pages…</p>
            ) : pages.length === 0 ? (
              <p>No extracted pages available yet.</p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {pages.map((page) => (
                  <article
                    key={page.id || page.page_number}
                    style={{
                      padding: "0.75rem",
                      border: "1px solid rgba(0,0,0,0.1)",
                      borderRadius: "0.5rem",
                    }}
                  >
                    <strong>Page {page.page_number}</strong>
                    <pre
                      style={{
                        whiteSpace: "pre-wrap",
                        fontFamily: "inherit",
                        marginTop: "0.35rem",
                      }}
                    >
                      {page.cleaned_text || page.text || page.content || "(empty page)"}
                    </pre>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

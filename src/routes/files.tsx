import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, FileText, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Panel, StatTile, Tag } from "@/components/nexa/primitives";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "documents";
const FOLDERS = ["projects", "internships"] as const;
type Folder = (typeof FOLDERS)[number];

type StoredFile = {
  name: string;
  path: string;
  folder: Folder;
  size: number;
  updatedAt: string | null;
};

export const Route = createFileRoute("/files")({
  head: () => ({
    meta: [
      { title: "Files — Nexa" },
      {
        name: "description",
        content:
          "Upload and manage project files and internship documents like resumes and offer letters in your private Nexa vault.",
      },
      { property: "og:title", content: "Files — Nexa" },
      {
        property: "og:description",
        content: "A private vault for project files and internship documents.",
      },
    ],
  }),
  component: FilesPage,
});

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function FilesPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [uploading, setUploading] = useState<Folder | null>(null);

  const load = useCallback(async (uid: string) => {
    const results = await Promise.all(
      FOLDERS.map(async (folder) => {
        const { data, error } = await supabase.storage
          .from(BUCKET)
          .list(`${uid}/${folder}`, { sortBy: { column: "created_at", order: "desc" } });
        if (error) throw error;
        return (data ?? [])
          .filter((item) => item.id)
          .map<StoredFile>((item) => ({
            name: item.name,
            path: `${uid}/${folder}/${item.name}`,
            folder,
            size: (item.metadata as { size?: number } | null)?.size ?? 0,
            updatedAt: item.updated_at ?? null,
          }));
      }),
    );
    setFiles(results.flat());
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data }) => {
      if (!active) return;
      const uid = data.user?.id ?? null;
      setUserId(uid);
      if (uid) {
        try {
          await load(uid);
        } catch (err) {
          setStatus(err instanceof Error ? err.message : "Could not load files.");
        }
      }
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [load]);

  async function upload(folder: Folder, file: File) {
    if (!userId) return;
    setUploading(folder);
    setStatus(null);
    const safeName = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `${userId}/${folder}/${Date.now()}-${safeName}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
    if (error) setStatus(error.message);
    else {
      setStatus(`Uploaded ${file.name}`);
      await load(userId);
    }
    setUploading(null);
  }

  async function download(path: string) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60);
    if (error || !data) {
      setStatus(error?.message ?? "Could not create download link.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener");
  }

  async function remove(path: string) {
    if (!userId) return;
    const { error } = await supabase.storage.from(BUCKET).remove([path]);
    if (error) setStatus(error.message);
    else await load(userId);
  }

  if (!ready) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Files" title="Your document vault" description="Loading…" />
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Files"
          title="Your document vault"
          description="Project files and internship documents, private to your account."
        />
        <Panel title="Sign in to upload" hint="Files are stored privately per account">
          <p className="text-sm text-muted-foreground">
            Sign in to upload project files, resumes, offer letters and other internship documents.
          </p>
          <Link
            to="/auth"
            className="mt-4 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Sign in to Nexa
          </Link>
        </Panel>
      </div>
    );
  }

  const total = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Files"
        title="Your document vault"
        description="Upload project assets and internship documents. Only you can open them."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={FileText} label="Files" value={`${files.length}`} />
        <StatTile
          icon={Upload}
          label="Project files"
          value={`${files.filter((f) => f.folder === "projects").length}`}
        />
        <StatTile icon={Download} label="Storage used" value={formatSize(total)} />
      </div>

      {status ? <p className="text-xs text-muted-foreground">{status}</p> : null}

      <div className="grid gap-4 xl:grid-cols-2">
        {FOLDERS.map((folder) => (
          <FolderPanel
            key={folder}
            folder={folder}
            files={files.filter((f) => f.folder === folder)}
            uploading={uploading === folder}
            onUpload={(file) => upload(folder, file)}
            onDownload={download}
            onRemove={remove}
          />
        ))}
      </div>
    </div>
  );
}

function FolderPanel({
  folder,
  files,
  uploading,
  onUpload,
  onDownload,
  onRemove,
}: {
  folder: Folder;
  files: StoredFile[];
  uploading: boolean;
  onUpload: (file: File) => void;
  onDownload: (path: string) => void;
  onRemove: (path: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Panel
      title={folder === "projects" ? "Project files" : "Internship documents"}
      hint={folder === "projects" ? "Specs, assets, reports" : "Resumes, offer letters, tasks"}
      action={
        <Button
          size="sm"
          variant="outline"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="shrink-0"
        >
          <Upload className="mr-1.5 size-3.5" />
          {uploading ? "Uploading…" : "Upload"}
        </Button>
      }
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUpload(file);
          e.target.value = "";
        }}
      />
      {files.length === 0 ? (
        <p className="text-sm text-muted-foreground">No files yet. Upload your first one.</p>
      ) : (
        <ul className="grid gap-2">
          {files.map((file) => (
            <li
              key={file.path}
              className="flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 px-3 py-2"
            >
              <FileText className="size-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.name.replace(/^\d+-/, "")}</p>
                <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>
              </div>
              <Tag>{folder}</Tag>
              <button
                type="button"
                aria-label={`Download ${file.name}`}
                onClick={() => onDownload(file.path)}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                <Download className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${file.name}`}
                onClick={() => onRemove(file.path)}
                className="text-muted-foreground transition-colors hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

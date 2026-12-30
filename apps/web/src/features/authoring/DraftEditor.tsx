import type { DraftView, JarvisFeature, JarvisStatusView, TemplateInput } from "@asaa/contracts";
import { Bot, Plus, Save, Send, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { EmptyState, ErrorState, Field, LoadingState, PageHeader, StatusBadge } from "@/components/common";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useResource } from "@/lib/hooks";
import { useUnsavedWarning } from "@/lib/unsaved";

type Manifest = {
  title?: string;
  description?: string;
  category?: string;
  version?: string;
  license?: { spdx?: string };
  technologies?: { name: string; version: string }[];
  inputs?: TemplateInput[];
};

const INPUT_TYPES = [
  { value: "string", label: "Short text" },
  { value: "text", label: "Long text" },
  { value: "boolean", label: "Yes or no" },
  { value: "select", label: "Choice from a list" },
] as const;

type Section = "settings" | "file" | "manifest";
const SECTION_LABELS: Record<Section, string> = {
  settings: "Settings",
  file: "Source files",
  manifest: "Manifest (JSON)",
};

/** Everything the settings form edits; the form restarts only when the saved draft changes one of these. */
const settingsOf = (manifest: Manifest) =>
  JSON.stringify([
    manifest.title,
    manifest.description,
    manifest.category,
    manifest.version,
    manifest.license?.spdx,
    manifest.technologies,
    manifest.inputs,
  ]);

function UnsavedBadge({ show }: { show: boolean }) {
  return show ? <Badge tone="warning">Unsaved changes</Badge> : null;
}

/** Draft editor: visual configuration, source files and the raw manifest all edit the same validated draft (D3.2, D3.3). */
export function DraftEditor() {
  const { draftId = "" } = useParams();
  const navigate = useNavigate();
  const loaded = useResource<{ draft: DraftView }>(`/templates/authoring/drafts/${draftId}`);
  const [draft, setDraft] = useState<DraftView | null>(null);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState<Record<Section, boolean>>({ settings: false, file: false, manifest: false });
  const [discarded, setDiscarded] = useState(false);
  // Bumped after a successful save so that section restarts from what the server stored.
  const [rounds, setRounds] = useState({ settings: 0, manifest: 0 });
  const unsaved = (Object.keys(SECTION_LABELS) as Section[]).filter((section) => dirty[section]);
  useUnsavedWarning(unsaved.length > 0);
  const markSettings = useCallback((value: boolean) => setDirty((now) => ({ ...now, settings: value })), []);
  const markFile = useCallback((value: boolean) => setDirty((now) => ({ ...now, file: value })), []);
  const markManifest = useCallback((value: boolean) => setDirty((now) => ({ ...now, manifest: value })), []);

  useEffect(() => {
    if (loaded.state === "ready") setDraft(loaded.data.draft);
  }, [loaded.state, loaded.data]);

  const run = useCallback(async <T,>(action: () => Promise<T>, done?: string): Promise<T | undefined> => {
    setBusy(true);
    setError("");
    setFieldErrors({});
    setNotice("");
    try {
      const result = await action();
      if (done) setNotice(done);
      return result;
    } catch (cause) {
      if (cause instanceof ApiError) {
        setError(cause.message);
        setFieldErrors(cause.fields);
      } else setError("Action failed.");
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  // Leave only once the unsaved flags are cleared, so discarding does not ask a second question.
  useEffect(() => {
    if (!discarded) return;
    if (unsaved.length > 0) setDirty({ settings: false, file: false, manifest: false });
    else void navigate("/template-authoring");
  }, [discarded, unsaved.length, navigate]);

  if (loaded.state === "loading" || !draft) {
    return loaded.state === "error" ? (
      loaded.error.status === 404 ? (
        <EmptyState title="Draft not found" description="It may have been discarded or belongs to another author." />
      ) : (
        <ErrorState error={loaded.error} onRetry={loaded.reload} />
      )
    ) : (
      <LoadingState label="Loading draft" />
    );
  }

  const manifest = (draft.manifest ?? {}) as Manifest;
  const locked = draft.status === "SUBMITTED";
  const base = `/templates/authoring/drafts/${draft.id}`;
  const apply = (next: DraftView | undefined) => {
    if (next) setDraft(next);
    return next !== undefined;
  };
  /** Settings, files and the manifest share one saved draft: ask before a save replaces other unsaved edits. */
  const mayReplace = (section: "settings" | "manifest") =>
    !dirty[section] ||
    window.confirm(`Saving this replaces your unsaved changes in “${SECTION_LABELS[section]}”. Continue?`);

  return (
    <>
      <PageHeader
        title={draft.title}
        description={`${draft.templateId} · version ${draft.version} · saved ${draft.revision} ${draft.revision === 1 ? "time" : "times"}`}
        breadcrumbs={[
          { label: "Dashboard", to: "/" },
          { label: "Template authoring", to: "/template-authoring" },
          { label: draft.templateId },
        ]}
        actions={<StatusBadge value={locked ? "UNDER_REVIEW" : "DRAFT"} />}
      />
      {error && (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" className="mb-4">
          {notice}
        </Alert>
      )}
      {draft.aiGenerated && (
        <Alert tone="warning" className="mb-4">
          <Bot aria-hidden="true" className="mr-1 inline size-4" /> This draft contains AI-generated content (
          {draft.aiFiles.length} file{draft.aiFiles.length === 1 ? "" : "s"}). A person must read every file before it
          can be submitted, and a reviewer will see this flag.
        </Alert>
      )}
      {locked && (
        <Alert tone="info" className="mb-4">
          Submitted for review{draft.submissionId ? ` (${draft.submissionId})` : ""}. It becomes a library template only
          after an authorized reviewer approves it.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <MetadataForm
            key={`${draft.id}-${settingsOf(manifest)}-${rounds.settings}`}
            manifest={manifest}
            onDirty={markSettings}
            disabled={locked || busy}
            errors={fieldErrors}
            onSave={async (changes) => {
              if (!mayReplace("manifest")) return;
              const saved = apply(
                (
                  await run(
                    () =>
                      api<{ draft: DraftView }>(`${base}/metadata`, {
                        method: "PATCH",
                        body: { ...changes, expectedRevision: draft.revision },
                      }),
                    "Settings saved.",
                  )
                )?.draft,
              );
              if (saved) setRounds((now) => ({ settings: now.settings + 1, manifest: now.manifest + 1 }));
            }}
          />
          <SourceEditor
            draft={draft}
            disabled={locked || busy}
            onDirty={markFile}
            onSave={async (filePath, content) => {
              const adds = !draft.files.some((file) => file.path === filePath);
              if (adds && !mayReplace("manifest")) return false;
              return apply(
                (
                  await run(
                    () =>
                      api<{ draft: DraftView }>(`${base}/file`, {
                        method: "PUT",
                        body: { path: filePath, content, expectedRevision: draft.revision },
                      }),
                    `Saved ${filePath}.`,
                  )
                )?.draft,
              );
            }}
            onDelete={async (filePath) => {
              if (!window.confirm(`Remove ${filePath} from this draft? This cannot be undone.`)) return false;
              if (!mayReplace("manifest")) return false;
              return apply(
                (
                  await run(
                    () =>
                      api<{ draft: DraftView }>(`${base}/file/delete`, {
                        method: "POST",
                        body: { path: filePath, expectedRevision: draft.revision },
                      }),
                    `Removed ${filePath}.`,
                  )
                )?.draft,
              );
            }}
          />
          <ManifestEditor
            key={`m-${draft.id}-${JSON.stringify(draft.manifest)}-${rounds.manifest}`}
            manifest={draft.manifest}
            unsaved={dirty.manifest}
            error={fieldErrors.manifest}
            onDirty={markManifest}
            disabled={locked || busy}
            onSave={async (value) => {
              if (!mayReplace("settings")) return;
              const saved = apply(
                (
                  await run(
                    () =>
                      api<{ draft: DraftView }>(`${base}/manifest`, {
                        method: "PUT",
                        body: { manifest: value, expectedRevision: draft.revision },
                      }),
                    "Manifest saved.",
                  )
                )?.draft,
              );
              if (saved) setRounds((now) => ({ settings: now.settings + 1, manifest: now.manifest + 1 }));
            }}
            onInvalid={(message) => setError(message)}
          />
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Checks</CardTitle>
            </CardHeader>
            <CardContent>
              {draft.problems.length === 0 ? (
                <p className="text-sm text-success">No problems found in the saved draft.</p>
              ) : (
                <ul className="list-disc space-y-1 pl-5 text-sm text-destructive" aria-label="Validation problems">
                  {draft.problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <JarvisAssist manifest={draft.manifest} />
          {!locked && (
            <SubmitCard
              draft={draft}
              busy={busy}
              unsaved={unsaved.map((section) => SECTION_LABELS[section])}
              onSubmit={async (confirmations) => {
                const result = await run(
                  () =>
                    api<{ draft: DraftView }>(`${base}/submit`, {
                      method: "POST",
                      body: { ...confirmations, expectedRevision: draft.revision },
                    }),
                  "Submitted for review.",
                );
                apply(result?.draft);
              }}
              onDiscard={async () => {
                if (!window.confirm("Discard this draft? This cannot be undone.")) return;
                const done = await run(() => api(base, { method: "DELETE" }).then(() => true));
                if (done) setDiscarded(true);
              }}
            />
          )}
        </div>
      </div>
    </>
  );
}

function MetadataForm({
  manifest,
  disabled,
  errors,
  onSave,
  onDirty,
}: {
  manifest: Manifest;
  disabled: boolean;
  onDirty: (dirty: boolean) => void;
  errors: Record<string, string>;
  onSave: (changes: Record<string, unknown>) => Promise<void>;
}) {
  const [title, setTitle] = useState(manifest.title ?? "");
  const [description, setDescription] = useState(manifest.description ?? "");
  const [category, setCategory] = useState(manifest.category ?? "");
  const [version, setVersion] = useState(manifest.version ?? "");
  const [license, setLicense] = useState(manifest.license?.spdx ?? "");
  const [technologies, setTechnologies] = useState(
    (manifest.technologies ?? []).map((tech) => `${tech.name} ${tech.version}`).join("\n"),
  );
  const [inputs, setInputs] = useState<TemplateInput[]>(manifest.inputs ?? []);

  const current = JSON.stringify([title, description, category, version, license, technologies, inputs]);
  const [initial] = useState(current);
  const dirty = current !== initial;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const updateInput = (index: number, patch: Record<string, unknown>) =>
    setInputs((current) =>
      current.map((input, i) => (i === index ? ({ ...input, ...patch } as TemplateInput) : input)),
    );

  function save() {
    const techs = technologies
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const at = line.lastIndexOf(" ");
        return at > 0
          ? { name: line.slice(0, at).trim(), version: line.slice(at + 1).trim() }
          : { name: line, version: "1" };
      });
    void onSave({ title, description, category, version, license, technologies: techs, inputs });
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>Settings</CardTitle>
        <UnsavedBadge show={dirty} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" error={errors.title}>
            <Input value={title} disabled={disabled} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field label="Category" error={errors.category}>
            <Input value={category} disabled={disabled} onChange={(event) => setCategory(event.target.value)} />
          </Field>
          <Field label="Version" error={errors.version} hint="Three numbers, for example 1.0.0.">
            <Input value={version} disabled={disabled} onChange={(event) => setVersion(event.target.value)} />
          </Field>
          <Field label="License" error={errors.license} hint="A short code such as MIT, or UNLICENSED.">
            <Input value={license} disabled={disabled} onChange={(event) => setLicense(event.target.value)} />
          </Field>
        </div>
        <Field label="Description" error={errors.description}>
          <Textarea value={description} disabled={disabled} onChange={(event) => setDescription(event.target.value)} />
        </Field>
        <Field
          label="Technologies"
          error={errors.technologies}
          hint="One per line: name and version, for example “React 19”."
        >
          <Textarea
            value={technologies}
            disabled={disabled}
            onChange={(event) => setTechnologies(event.target.value)}
          />
        </Field>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">Questions for the person using this template</legend>
          <p className="text-xs text-muted-foreground">
            Each answer can be placed in the files, for example a business name or a colour.
          </p>
          {errors.inputs && <p className="text-xs text-destructive">{errors.inputs}</p>}
          {inputs.map((input, index) => (
            <div
              key={index}
              role="group"
              aria-label={`Question ${index + 1}`}
              className="grid items-end gap-3 rounded-md border p-3 sm:grid-cols-[1fr_1fr_10rem_auto]"
            >
              <Field label="Question">
                <Input
                  placeholder="Site name"
                  value={input.label}
                  disabled={disabled}
                  onChange={(event) => updateInput(index, { label: event.target.value })}
                />
              </Field>
              <Field label="Name used in files">
                <Input
                  placeholder="siteName"
                  value={input.id}
                  disabled={disabled}
                  onChange={(event) => updateInput(index, { id: event.target.value })}
                />
              </Field>
              <Field label="Answer type">
                <Select
                  value={input.type}
                  disabled={disabled}
                  onChange={(event) => {
                    const type = event.target.value as TemplateInput["type"];
                    const common = { id: input.id, label: input.label, required: input.required };
                    setInputs((current) =>
                      current.map((entry, i) =>
                        i !== index
                          ? entry
                          : type === "select"
                            ? ({ ...common, type, options: [{ value: "option1", label: "Option 1" }] } as TemplateInput)
                            : type === "boolean"
                              ? ({ ...common, type } as TemplateInput)
                              : type === "text"
                                ? ({ ...common, type, maxLength: 500 } as TemplateInput)
                                : ({ ...common, type, format: "text", maxLength: 80 } as TemplateInput),
                      ),
                    );
                  }}
                >
                  {INPUT_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove question ${index + 1}`}
                disabled={disabled}
                onClick={() => setInputs((current) => current.filter((_, i) => i !== index))}
              >
                <Trash2 aria-hidden="true" />
              </Button>
              <label className="flex items-center gap-2 text-sm sm:col-span-4">
                <input
                  type="checkbox"
                  checked={input.required}
                  disabled={disabled}
                  onChange={(event) => updateInput(index, { required: event.target.checked })}
                />
                An answer is required
              </label>
              {input.type === "select" && (
                <div className="sm:col-span-4">
                  <Field label="Choices" hint="Separate with commas. Use value:Label, for example small:Small shop.">
                    <Input
                      disabled={disabled}
                      defaultValue={input.options.map((option) => `${option.value}:${option.label}`).join(", ")}
                      onBlur={(event) =>
                        updateInput(index, {
                          options: event.target.value
                            .split(",")
                            .map((part) => part.trim())
                            .filter(Boolean)
                            .map((part) => {
                              const [value = "", ...label] = part.split(":");
                              return { value: value.trim(), label: label.join(":").trim() || value.trim() };
                            }),
                        })
                      }
                    />
                  </Field>
                </div>
              )}
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            disabled={disabled || inputs.length >= 30}
            onClick={() =>
              setInputs((current) => [
                ...current,
                { id: "", label: "", type: "string", required: false, format: "text", maxLength: 80 } as TemplateInput,
              ])
            }
          >
            <Plus aria-hidden="true" /> Add question
          </Button>
        </fieldset>
        <Button disabled={disabled} onClick={save}>
          <Save aria-hidden="true" /> Save settings
        </Button>
      </CardContent>
    </Card>
  );
}

function SourceEditor({
  draft,
  disabled,
  onSave,
  onDelete,
  onDirty,
}: {
  draft: DraftView;
  disabled: boolean;
  onSave: (path: string, content: string) => Promise<boolean>;
  onDelete: (path: string) => Promise<boolean>;
  onDirty: (dirty: boolean) => void;
}) {
  const [selected, setSelected] = useState("");
  const [content, setContent] = useState("");
  const [newPath, setNewPath] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  // What the server holds for the open file; null for a new file that was never saved.
  const [stored, setStored] = useState<string | null>("");
  // Only the latest opened file may fill the editor when several requests overlap.
  const openRequest = useRef(0);
  const aiFiles = new Set(draft.aiFiles);
  const dirty = selected !== "" && !loading && !loadError && content !== stored;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const mayLeaveFile = () => !dirty || window.confirm(`Discard your unsaved changes to ${selected}?`);

  async function open(filePath: string) {
    if (filePath === selected && !loadError) return;
    if (!mayLeaveFile()) return;
    const request = ++openRequest.current;
    setSelected(filePath);
    setContent("");
    setStored("");
    setLoadError("");
    setLoading(true);
    try {
      const { file } = await api<{ file: { content: string } }>(
        `/templates/authoring/drafts/${draft.id}/file?path=${encodeURIComponent(filePath)}`,
      );
      if (request !== openRequest.current) return;
      setContent(file.content);
      setStored(file.content);
    } catch (cause) {
      if (request !== openRequest.current) return;
      setLoadError(cause instanceof ApiError ? cause.message : "Could not open the file.");
    } finally {
      if (request === openRequest.current) setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>Source files</CardTitle>
        <UnsavedBadge show={dirty} />
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-[14rem_1fr]">
        <div className="space-y-2">
          <ul className="max-h-72 space-y-1 overflow-auto text-sm" aria-label="Draft files">
            {draft.files.map((file) => (
              <li key={file.path}>
                <button
                  type="button"
                  aria-current={selected === file.path ? "true" : undefined}
                  className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left hover:bg-accent ${selected === file.path ? "border-primary bg-accent font-medium" : "border-border"}`}
                  onClick={() => void open(file.path)}
                >
                  <span className="truncate">{file.path}</span>
                  {aiFiles.has(file.path) && <Badge tone="warning">AI</Badge>}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Input
              aria-label="New file path"
              placeholder="src/new-file.txt"
              value={newPath}
              disabled={disabled}
              onChange={(event) => setNewPath(event.target.value)}
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Add file"
              disabled={disabled || !newPath.trim()}
              onClick={() => {
                const next = newPath.trim();
                if (draft.files.some((file) => file.path === next)) {
                  void open(next);
                } else if (mayLeaveFile()) {
                  openRequest.current += 1;
                  setSelected(next);
                  setContent("");
                  setStored(null);
                  setLoadError("");
                  setLoading(false);
                } else return;
                setNewPath("");
              }}
            >
              <Plus aria-hidden="true" />
            </Button>
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          {selected ? (
            <>
              <p className="truncate text-sm font-medium">{selected}</p>
              {loadError && <Alert tone="danger">{loadError}</Alert>}
              <Textarea
                aria-label={`Content of ${selected}`}
                className="min-h-64 font-mono text-xs"
                value={content}
                spellCheck={false}
                disabled={disabled || loading || loadError !== ""}
                onChange={(event) => setContent(event.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={disabled || loading || loadError !== ""}
                  onClick={() => void onSave(selected, content).then((saved) => saved && setStored(content))}
                >
                  <Save aria-hidden="true" /> Save file
                </Button>
                {draft.files.some((file) => file.path === selected) && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={disabled}
                    onClick={() => void onDelete(selected).then((removed) => removed && setSelected(""))}
                  >
                    <Trash2 aria-hidden="true" /> Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Use {"{{projectName}}"}, {"{{projectKey}}"}, {"{{projectSlug}}"}, {"{{projectPurpose}}"} or your own
                inputs as placeholders.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Choose a file to edit, or add a new one.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ManifestEditor({
  manifest,
  disabled,
  unsaved,
  error,
  onSave,
  onDirty,
  onInvalid,
}: {
  manifest: unknown;
  disabled: boolean;
  unsaved: boolean;
  error?: string;
  onDirty: (dirty: boolean) => void;
  onSave: (value: unknown) => Promise<void>;
  onInvalid: (message: string) => void;
}) {
  const [initial] = useState(() => JSON.stringify(manifest, null, 2));
  const [text, setText] = useState(initial);
  const dirty = text !== initial;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>Advanced: manifest (JSON)</CardTitle>
        <UnsavedBadge show={unsaved} />
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">
          The same settings as text, for people who prefer it. Most templates never need this.
        </p>
        {error && <Alert tone="danger">{error}</Alert>}
        <Textarea
          aria-label="Manifest JSON"
          className="min-h-64 font-mono text-xs"
          value={text}
          spellCheck={false}
          disabled={disabled}
          onChange={(event) => setText(event.target.value)}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            try {
              void onSave(JSON.parse(text));
            } catch {
              onInvalid("The manifest is not valid JSON.");
            }
          }}
        >
          <Save aria-hidden="true" /> Save manifest
        </Button>
      </CardContent>
    </Card>
  );
}

const JARVIS_LABELS: Record<JarvisFeature, string> = {
  "summarize-template": "Summarize",
  "classify-template": "Suggest classification",
  "review-assist": "Review checklist",
};

/** Optional JARVIS mini-features; the card hides itself when JARVIS is disabled (D3.5). */
function JarvisAssist({ manifest }: { manifest: unknown }) {
  const status = useResource<{ status: JarvisStatusView }>("/jarvis/status");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (status.state !== "ready" || !status.data.status.enabled) return null;

  async function invoke(feature: JarvisFeature) {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ output: string }>("/jarvis/invoke", {
        method: "POST",
        body: { feature, content: JSON.stringify(manifest).slice(0, 12_000) },
      });
      setOutput(result.output);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "JARVIS did not answer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>JARVIS assist</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {status.data.status.features.map((feature) => (
            <Button key={feature} size="sm" variant="outline" disabled={busy} onClick={() => void invoke(feature)}>
              {JARVIS_LABELS[feature]}
            </Button>
          ))}
        </div>
        {status.data.status.reachable === false && <Alert tone="warning">JARVIS is not reachable right now.</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        {output && (
          <div>
            <Badge tone="warning">AI-generated, advisory</Badge>
            <p className="mt-2 whitespace-pre-wrap text-sm">{output}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SubmitCard({
  draft,
  busy,
  unsaved,
  onSubmit,
  onDiscard,
}: {
  draft: DraftView;
  busy: boolean;
  unsaved: string[];
  onSubmit: (confirmations: Record<string, boolean>) => Promise<void>;
  onDiscard: () => Promise<void>;
}) {
  const [customerPermission, setCustomerPermission] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [secretsChecked, setSecretsChecked] = useState(false);
  const [aiReviewed, setAiReviewed] = useState(false);
  const confirmed = customerPermission && rightsConfirmed && secretsChecked && (!draft.aiGenerated || aiReviewed);
  const ready = confirmed && draft.problems.length === 0 && unsaved.length === 0;
  const waiting =
    unsaved.length > 0
      ? `Save or undo your changes first: ${unsaved.join(", ")}.`
      : draft.problems.length > 0
        ? "Fix the problems listed under Checks first."
        : !confirmed
          ? "Tick every box to submit."
          : "";
  const box = (label: string, checked: boolean, set: (value: boolean) => void) => (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={checked} onChange={(event) => set(event.target.checked)} />
      {label}
    </label>
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>Submit for review</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {box(
          "No customer-owned material is included, or I have the customer's permission.",
          customerPermission,
          setCustomerPermission,
        )}
        {box("I have the rights to contribute this work.", rightsConfirmed, setRightsConfirmed)}
        {box("I checked the files for secrets and private data.", secretsChecked, setSecretsChecked)}
        {draft.aiGenerated &&
          box(
            "A person (me) has read every AI-generated file and takes responsibility for it.",
            aiReviewed,
            setAiReviewed,
          )}
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            disabled={!ready || busy}
            onClick={() => void onSubmit({ customerPermission, rightsConfirmed, secretsChecked, aiReviewed })}
          >
            <Send aria-hidden="true" /> Submit
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => void onDiscard()}>
            Discard draft
          </Button>
        </div>
        {waiting && <p className="text-sm font-medium">{waiting}</p>}
        <p className="text-xs text-muted-foreground">
          The template stays a draft until an authorized reviewer publishes it.
        </p>
      </CardContent>
    </Card>
  );
}

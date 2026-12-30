import { Search } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
} from "@/components/ui";
import { PageHeader } from "@/components/common";
import { api } from "@/lib/api";
import { humanize } from "@/lib/utils";

type SearchType = "PROJECT" | "REQUIREMENT" | "CATALOG";
type ProjectStatus = "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED";
type RequirementStatus = "DRAFT" | "READY" | "IN_DEVELOPMENT" | "DEVELOPED" | "BUILT" | "TESTED" | "RELEASED";

interface SearchResult {
  id: string;
  type: SearchType;
  title: string;
  subtitle: string;
  href: string;
}

interface SearchFilters {
  types: SearchType[];
  projectStatus?: ProjectStatus;
  requirementStatus?: RequirementStatus;
  catalogCategory?: string;
  sortBy: "updatedAt" | "title";
  sortOrder: "asc" | "desc";
  pageSize: number;
}

interface SearchResponse {
  query: string;
  filters: SearchFilters;
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  truncated: boolean;
  facets: {
    types: { value: SearchType; count: number }[];
    statuses: string[];
    categories: string[];
  };
  results: SearchResult[];
}

interface SavedSearch {
  id: string;
  name: string;
  query: string;
  filters: SearchFilters;
}

const TYPE_OPTIONS: { value: "ALL" | SearchType; label: string }[] = [
  { value: "ALL", label: "Everything" },
  { value: "PROJECT", label: "Projects" },
  { value: "REQUIREMENT", label: "Requirements" },
  { value: "CATALOG", label: "Catalog" },
];

const TYPE_NAMES: Record<SearchType, string> = {
  PROJECT: "Project",
  REQUIREMENT: "Requirement",
  CATALOG: "Template",
};

function toFilters(params: URLSearchParams): SearchFilters {
  const rawType = params.get("types");
  const types = rawType
    ? rawType.split(",").filter((value): value is SearchType => ["PROJECT", "REQUIREMENT", "CATALOG"].includes(value))
    : (["PROJECT", "REQUIREMENT", "CATALOG"] as SearchType[]);

  return {
    types,
    ...(params.get("projectStatus") ? { projectStatus: params.get("projectStatus") as ProjectStatus } : {}),
    ...(params.get("requirementStatus")
      ? { requirementStatus: params.get("requirementStatus") as RequirementStatus }
      : {}),
    ...(params.get("catalogCategory") ? { catalogCategory: params.get("catalogCategory")! } : {}),
    sortBy: params.get("sortBy") === "title" ? "title" : "updatedAt",
    sortOrder: params.get("sortOrder") === "asc" ? "asc" : "desc",
    pageSize: Number(params.get("pageSize") ?? 10),
  };
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const initialFilters = useMemo(() => toFilters(new URLSearchParams(paramsKey)), [paramsKey]);
  const [query, setQuery] = useState(new URLSearchParams(paramsKey).get("q") ?? "");
  const [type, setType] = useState<"ALL" | SearchType>(
    initialFilters.types.length === 1 ? initialFilters.types[0]! : "ALL",
  );
  const [projectStatus, setProjectStatus] = useState<string>(initialFilters.projectStatus ?? "");
  const [requirementStatus, setRequirementStatus] = useState<string>(initialFilters.requirementStatus ?? "");
  const [catalogCategory, setCatalogCategory] = useState(initialFilters.catalogCategory ?? "");
  const [sortBy, setSortBy] = useState<SearchFilters["sortBy"]>(initialFilters.sortBy);
  const [sortOrder, setSortOrder] = useState<SearchFilters["sortOrder"]>(initialFilters.sortOrder);
  const [pageSize, setPageSize] = useState(String(initialFilters.pageSize));
  const [data, setData] = useState<SearchResponse | null>(null);
  const [saved, setSaved] = useState<SavedSearch[]>([]);
  const [saveName, setSaveName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [savedError, setSavedError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ searches: SavedSearch[] }>("/search/saved")
      .then((response) => setSaved(response.searches))
      .catch(() => setSavedError("Saved searches could not be loaded."));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(paramsKey);
    const term = params.get("q")?.trim() ?? "";
    const filters = toFilters(params);
    setQuery(term);
    setType(filters.types.length === 1 ? filters.types[0]! : "ALL");
    setProjectStatus(filters.projectStatus ?? "");
    setRequirementStatus(filters.requirementStatus ?? "");
    setCatalogCategory(filters.catalogCategory ?? "");
    setSortBy(filters.sortBy);
    setSortOrder(filters.sortOrder);
    setPageSize(String(filters.pageSize));
    if (term.length < 2) {
      setData(null);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<SearchResponse>("/search?" + params.toString(), { signal: controller.signal })
      .then((response) => setData(response))
      .catch((reason: unknown) => {
        if ((reason as Error).name !== "AbortError") {
          setData(null);
          setError((reason as Error).message || "Search could not be completed.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [paramsKey]);

  const activeFilters = [
    initialFilters.projectStatus,
    initialFilters.requirementStatus,
    initialFilters.catalogCategory,
  ].filter(Boolean).length;
  const [filtersOpen, setFiltersOpen] = useState(activeFilters > 0);

  function clearFilters() {
    setProjectStatus("");
    setRequirementStatus("");
    setCatalogCategory("");
    const params = new URLSearchParams(paramsKey);
    for (const key of ["projectStatus", "requirementStatus", "catalogCategory", "page"]) params.delete(key);
    setSearchParams(params);
  }

  function makeParams(nextPage = 1) {
    const params = new URLSearchParams();
    params.set("q", query.trim());
    if (type !== "ALL") params.set("types", type);
    if (projectStatus && (type === "ALL" || type === "PROJECT")) {
      params.set("projectStatus", projectStatus);
    }
    if (requirementStatus && (type === "ALL" || type === "REQUIREMENT")) {
      params.set("requirementStatus", requirementStatus);
    }
    if (catalogCategory.trim() && (type === "ALL" || type === "CATALOG")) {
      params.set("catalogCategory", catalogCategory.trim());
    }
    params.set("sortBy", sortBy);
    params.set("sortOrder", sortOrder);
    params.set("page", String(nextPage));
    params.set("pageSize", pageSize);
    return params;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) {
      setError("Enter at least two characters to search.");
      return;
    }
    setSearchParams(makeParams());
  }

  function applySaved(item: SavedSearch) {
    setQuery(item.query);
    setType(item.filters.types.length === 1 ? item.filters.types[0]! : "ALL");
    setProjectStatus(item.filters.projectStatus ?? "");
    setRequirementStatus(item.filters.requirementStatus ?? "");
    setCatalogCategory(item.filters.catalogCategory ?? "");
    setSortBy(item.filters.sortBy);
    setSortOrder(item.filters.sortOrder);
    setPageSize(String(item.filters.pageSize));

    const params = new URLSearchParams();
    params.set("q", item.query);
    if (item.filters.types.length !== 3) params.set("types", item.filters.types.join(","));
    if (item.filters.projectStatus) params.set("projectStatus", item.filters.projectStatus);
    if (item.filters.requirementStatus) params.set("requirementStatus", item.filters.requirementStatus);
    if (item.filters.catalogCategory) params.set("catalogCategory", item.filters.catalogCategory);
    params.set("sortBy", item.filters.sortBy);
    params.set("sortOrder", item.filters.sortOrder);
    params.set("pageSize", String(item.filters.pageSize));
    setSearchParams(params);
  }

  async function saveCurrentSearch() {
    if (!data || !saveName.trim()) return;
    setSaving(true);
    setSavedError("");
    const filters: SearchFilters = {
      types: type === "ALL" ? ["PROJECT", "REQUIREMENT", "CATALOG"] : [type],
      ...(projectStatus ? { projectStatus: projectStatus as ProjectStatus } : {}),
      ...(requirementStatus ? { requirementStatus: requirementStatus as RequirementStatus } : {}),
      ...(catalogCategory.trim() ? { catalogCategory: catalogCategory.trim() } : {}),
      sortBy,
      sortOrder,
      pageSize: Number(pageSize),
    };

    try {
      const response = await api<{ search: SavedSearch }>("/search/saved", {
        method: "POST",
        body: { name: saveName.trim(), query: data.query, filters },
      });
      setSaved((current) => [response.search, ...current]);
      setSaveName("");
    } catch (reason) {
      setSavedError((reason as Error).message || "Saved search could not be created.");
    } finally {
      setSaving(false);
    }
  }

  async function renameSaved(item: SavedSearch) {
    const nextName = window.prompt("Rename saved search", item.name)?.trim();
    if (!nextName || nextName === item.name) return;

    try {
      const response = await api<{ search: SavedSearch }>("/search/saved/" + item.id, {
        method: "PATCH",
        body: { name: nextName, query: item.query, filters: item.filters },
      });
      setSaved((current) => current.map((entry) => (entry.id === item.id ? response.search : entry)));
      setSavedError("");
    } catch (reason) {
      setSavedError((reason as Error).message || "Saved search could not be renamed.");
    }
  }

  async function deleteSaved(item: SavedSearch) {
    if (!window.confirm(`Delete saved search "${item.name}"?`)) return;

    try {
      await api<void>("/search/saved/" + item.id, { method: "DELETE" });
      setSaved((current) => current.filter((entry) => entry.id !== item.id));
      setSavedError("");
    } catch (reason) {
      setSavedError((reason as Error).message || "Saved search could not be deleted.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Advanced search"
        description="Find projects, requirements and templates you have access to."
        breadcrumbs={[{ label: "Dashboard", to: "/" }, { label: "Advanced search" }]}
      />

      <Card>
        <CardContent className="pt-5">
          <form className="space-y-4" onSubmit={submit}>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end">
              <div className="space-y-2">
                <Label htmlFor="advanced-query">Search terms</Label>
                <Input
                  id="advanced-query"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  minLength={2}
                  maxLength={80}
                  placeholder="Search projects, requirements or templates"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="search-type">Search in</Label>
                <Select
                  id="search-type"
                  value={type}
                  onChange={(event) => setType(event.target.value as "ALL" | SearchType)}
                >
                  {TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit" disabled={loading}>
                <Search aria-hidden="true" /> Search
              </Button>
            </div>
            <details open={filtersOpen} onToggle={(event) => setFiltersOpen(event.currentTarget.open)}>
              <summary className="w-fit cursor-pointer text-sm font-medium text-primary">
                Filters and sorting{activeFilters > 0 ? ` (${activeFilters} active)` : ""}
              </summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="project-status">Project status</Label>
                  <Select
                    id="project-status"
                    value={projectStatus}
                    onChange={(event) => setProjectStatus(event.target.value)}
                  >
                    <option value="">Any status</option>
                    <option value="PLANNING">Planning</option>
                    <option value="ACTIVE">Active</option>
                    <option value="ON_HOLD">On hold</option>
                    <option value="COMPLETED">Completed</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="requirement-status">Requirement status</Label>
                  <Select
                    id="requirement-status"
                    value={requirementStatus}
                    onChange={(event) => setRequirementStatus(event.target.value)}
                  >
                    <option value="">Any status</option>
                    {["DRAFT", "READY", "IN_DEVELOPMENT", "DEVELOPED", "BUILT", "TESTED", "RELEASED"].map((value) => (
                      <option key={value} value={value}>
                        {humanize(value)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="catalog-category">Catalog category</Label>
                  <Input
                    id="catalog-category"
                    value={catalogCategory}
                    onChange={(event) => setCatalogCategory(event.target.value)}
                    maxLength={80}
                    placeholder="e.g. Website"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sort-by">Sort by</Label>
                  <Select
                    id="sort-by"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as SearchFilters["sortBy"])}
                  >
                    <option value="updatedAt">Last updated</option>
                    <option value="title">Title</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sort-order">Order</Label>
                  <Select
                    id="sort-order"
                    value={sortOrder}
                    onChange={(event) => setSortOrder(event.target.value as SearchFilters["sortOrder"])}
                  >
                    <option value="desc">{sortBy === "title" ? "Z to A" : "Newest first"}</option>
                    <option value="asc">{sortBy === "title" ? "A to Z" : "Oldest first"}</option>
                  </Select>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Label htmlFor="page-size">Results per page</Label>
                <Select
                  id="page-size"
                  className="w-24"
                  value={pageSize}
                  onChange={(event) => setPageSize(event.target.value)}
                >
                  {[10, 20, 50].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </Select>
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              </div>
            </details>
          </form>
        </CardContent>
      </Card>

      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          Searching…
        </p>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      {data && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Results</CardTitle>
                <CardDescription>
                  {data.total} {data.total === 1 ? "match" : "matches"} for “{data.query}”
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {data.facets.types.map((facet) => (
                  <Badge key={facet.value}>
                    {facet.value === "PROJECT"
                      ? "projects"
                      : facet.value === "REQUIREMENT"
                        ? "requirements"
                        : "catalog"}
                    : {facet.count}
                  </Badge>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.truncated && (
              <Alert tone="warning">There are more matches than can be shown. Add a filter to narrow them down.</Alert>
            )}
            {data.results.length === 0 ? (
              <div className="space-y-3 py-6 text-sm">
                <p className="text-muted-foreground">
                  Nothing matches. Check the spelling, use fewer words
                  {activeFilters > 0 ? ", or clear the filters" : ""}.
                </p>
                {activeFilters > 0 && (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                )}
              </div>
            ) : (
              <ul className="divide-y">
                {data.results.map((item) => (
                  <li key={item.type + item.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <Link to={item.href} className="font-medium text-primary hover:underline">
                        {item.title}
                      </Link>
                      <p className="mt-1 text-sm text-muted-foreground">{item.subtitle}</p>
                    </div>
                    <Badge tone={item.type === "PROJECT" ? "info" : "neutral"}>{TYPE_NAMES[item.type]}</Badge>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-3 border-t pt-4">
              <Input
                aria-label="Name this search"
                className="max-w-xs"
                value={saveName}
                onChange={(event) => setSaveName(event.target.value)}
                maxLength={100}
                placeholder="Name this search"
              />
              <Button
                variant="secondary"
                disabled={!saveName.trim() || saving}
                onClick={() => void saveCurrentSearch()}
              >
                {saving ? "Saving…" : "Save search"}
              </Button>
              <div className="ml-auto flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Page {data.page}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => setSearchParams(makeParams(data.page - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!data.hasMore}
                  onClick={() => setSearchParams(makeParams(data.page + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {!data && !loading && !error && (
        <p className="text-sm text-muted-foreground">Type at least two letters above, then choose Search.</p>
      )}

      {savedError && <Alert tone="danger">{savedError}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Saved searches</CardTitle>
          <CardDescription>Only you can see these.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {saved.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              None yet. Run a search, then give it a name under the results to keep it.
            </p>
          ) : (
            saved.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    "{item.query}" ·{" "}
                    {item.filters.types.length === 3
                      ? "Everything"
                      : item.filters.types.map((value) => TYPE_NAMES[value]).join(", ")}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => applySaved(item)}>
                    Run
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void renameSaved(item)}>
                    Rename
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void deleteSaved(item)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

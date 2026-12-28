import { useEffect, useState } from "react";
import { browseJobs } from "../services/api";
import type { BackendJob } from "../services/apiTypes";

export interface SearchResultItem {
  id: string;
  title: string;
  category: string;
  skills: string[];
  budget: string;
  href: string;
}

export function useMarketplaceSearch(query: string) {
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await browseJobs({ page: 1, pageSize: 50 });
        if (cancelled) return;
        const matched = res.items.filter((job: BackendJob) => {
          const inTitle = job.title.toLowerCase().includes(trimmed);
          const inDesc = job.description?.toLowerCase().includes(trimmed) ?? false;
          const inCat = job.category?.toLowerCase().includes(trimmed) ?? false;
          const inSkills = (job.requiredSkills ?? []).some((s) =>
            s.toLowerCase().includes(trimmed),
          );
          return inTitle || inDesc || inCat || inSkills;
        });
        const mapped: SearchResultItem[] = matched.slice(0, 8).map((job: BackendJob) => ({
          id: job.id,
          title: job.title,
          category: job.category || "Marketplace",
          skills: job.requiredSkills ?? [],
          budget: `$${job.budget}`,
          href: `/jobs/${job.id}`,
        }));
        setResults(mapped);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Unable to search right now.",
        );
        setResults([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return { results, loading, error };
}

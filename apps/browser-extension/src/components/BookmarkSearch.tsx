import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ExternalLink, Search } from "lucide-react";

import type { ZBookmark } from "@karakeep/shared/types/bookmarks";
import { useDebounce } from "@karakeep/shared-react/hooks/use-debounce";
import {
  getBookmarkDisplayTitle,
  getSourceUrl,
} from "@karakeep/shared/utils/bookmarkUtils";

import Spinner from "../Spinner";
import { useTRPC } from "../utils/trpc";
import { isHttpUrl } from "../utils/url";
import { ErrorCallout } from "./ErrorCallout";
import { Input } from "./ui/input";

const MAX_RESULTS = 8;
const SEARCH_DEBOUNCE_MS = 200;

function getSearchUrl(serverAddress: string, query: string) {
  return `${serverAddress}/dashboard/search?${new URLSearchParams({ q: query })}`;
}

export function BookmarkSearchInput({
  value,
  onChange,
  serverAddress,
}: {
  value: string;
  onChange: (value: string) => void;
  serverAddress: string;
}) {
  return (
    <form
      role="search"
      className="relative mx-2 min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        const query = value.trim();
        if (query) {
          chrome.tabs.create({ url: getSearchUrl(serverAddress, query) });
        }
      }}
    >
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search…"
        aria-label="Search bookmarks"
        className="h-8 pl-8 pr-2"
      />
    </form>
  );
}

function SearchResult({
  bookmark,
  serverAddress,
}: {
  bookmark: ZBookmark;
  serverAddress: string;
}) {
  const previewUrl = `${serverAddress}/dashboard/preview/${bookmark.id}`;
  const sourceUrl = getSourceUrl(bookmark);
  // Notes and uploads have no page to go to, so they open in Karakeep.
  const pageUrl =
    sourceUrl && isHttpUrl(sourceUrl) && URL.canParse(sourceUrl)
      ? sourceUrl
      : null;
  const title = getBookmarkDisplayTitle(bookmark) ?? "Untitled";

  return (
    <li className="flex items-center gap-1 pr-1 hover:bg-accent">
      <a
        href={pageUrl ?? previewUrl}
        target="_blank"
        rel="noreferrer"
        title={title}
        className="flex min-w-0 flex-1 flex-col gap-0.5 px-3 py-2 text-sm"
      >
        <span className="truncate font-medium">{title}</span>
        <span className="truncate text-xs text-muted-foreground">
          {pageUrl ? new URL(pageUrl).hostname : "Saved in Karakeep"}
        </span>
      </a>
      {pageUrl && (
        <a
          href={previewUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${title} in Karakeep`}
          title="Open in Karakeep"
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
        >
          <ExternalLink className="size-3.5" />
        </a>
      )}
    </li>
  );
}

export function BookmarkSearchResults({
  query,
  serverAddress,
}: {
  query: string;
  serverAddress: string;
}) {
  const api = useTRPC();
  const text = useDebounce(query, SEARCH_DEBOUNCE_MS);
  const { data, error } = useQuery(
    api.bookmarks.searchBookmarks.queryOptions(
      { text, limit: MAX_RESULTS },
      { placeholderData: keepPreviousData, retry: 1 },
    ),
  );

  if (error) {
    return <ErrorCallout title="Couldn't search">{error.message}</ErrorCallout>;
  }

  if (!data) {
    return (
      <div className="flex justify-center py-8 text-muted-foreground">
        <Spinner className="size-5" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {data.bookmarks.length > 0 ? (
        <ul
          aria-label="Search results"
          className="divide-y overflow-hidden rounded-lg border bg-card"
        >
          {data.bookmarks.map((bookmark) => (
            <SearchResult
              key={bookmark.id}
              bookmark={bookmark}
              serverAddress={serverAddress}
            />
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No bookmarks found.
        </p>
      )}
      <a
        href={getSearchUrl(serverAddress, query)}
        target="_blank"
        rel="noreferrer"
        className="self-center text-xs text-muted-foreground hover:text-foreground hover:underline"
      >
        See all results in Karakeep
      </a>
    </div>
  );
}

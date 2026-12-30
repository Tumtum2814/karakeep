import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useSet } from "@uidotdev/usehooks";
import { defaultFilter } from "cmdk";
import { Check, Plus } from "lucide-react";

import {
  useAddBookmarkToList,
  useBookmarkLists,
  useCreateBookmarkList,
  useRemoveBookmarkFromList,
} from "@karakeep/shared-react/hooks/lists";
import { MAX_LIST_NAME_LENGTH } from "@karakeep/shared/types/lists";

import { cn } from "../utils/css";
import { useTRPC } from "../utils/trpc";
import { byListPathName, ListPathLabel } from "./BookmarkLists";
import { Button } from "./ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "./ui/command";
import { DynamicPopoverContent } from "./ui/dynamic-popover";
import { Popover, PopoverTrigger } from "./ui/popover";

const CREATE_LIST_VALUE = "create-list";
const DEFAULT_LIST_ICON = "📁";

// Matches on the list's name rather than its id, and keeps the create option
// below the matching lists so that Enter prefers an existing one.
function filterLists(value: string, search: string, keywords?: string[]) {
  return value === CREATE_LIST_VALUE
    ? Number.MIN_VALUE
    : defaultFilter((keywords ?? []).join(" "), search, []);
}

export function ListsSelector({ bookmarkId }: { bookmarkId: string }) {
  const api = useTRPC();
  const currentlyUpdating = useSet<string>();
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState("");

  const { mutate: addToList } = useAddBookmarkToList();
  const {
    mutate: createList,
    isPending: isCreating,
    error: createError,
  } = useCreateBookmarkList({
    onSuccess: (list) => {
      setInput("");
      toggleList(list.id);
    },
  });
  const { mutate: removeFromList } = useRemoveBookmarkFromList();
  const { data: existingLists } = useQuery(
    api.lists.getListsOfBookmark.queryOptions({
      bookmarkId,
    }),
  );

  const { data: allLists } = useBookmarkLists();

  const existingListIds = new Set(existingLists?.lists.map((list) => list.id));

  const selectablePaths = (allLists?.allPaths ?? [])
    .filter((path) => path[path.length - 1].userRole !== "viewer")
    // Smart lists are query-based; bookmarks can't be added by hand.
    .filter((path) => path[path.length - 1].type !== "smart")
    .sort(byListPathName);

  const newListName = input.trim();
  const canCreateList =
    newListName !== "" &&
    !selectablePaths.some(
      (path) =>
        path[path.length - 1].name.toLowerCase() === newListName.toLowerCase(),
    );

  const toggleList = (listId: string) => {
    currentlyUpdating.add(listId);
    if (existingListIds.has(listId)) {
      removeFromList(
        { bookmarkId, listId },
        {
          onSettled: (_resp, _err, req) => currentlyUpdating.delete(req.listId),
        },
      );
    } else {
      addToList(
        { bookmarkId, listId },
        {
          onSettled: (_resp, _err, req) => currentlyUpdating.delete(req.listId),
        },
      );
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          role="combobox"
          aria-expanded={open}
          className="h-11 w-full justify-start gap-2 rounded-none px-3 font-normal text-muted-foreground hover:text-foreground"
        >
          <Plus className="size-4" />
          Add to list
        </Button>
      </PopoverTrigger>
      <DynamicPopoverContent
        align="start"
        collisionPadding={16}
        className="w-[--radix-popover-trigger-width] p-0"
      >
        <Command filter={filterLists}>
          <CommandInput
            value={input}
            onValueChange={setInput}
            maxLength={MAX_LIST_NAME_LENGTH}
            placeholder="Search or create a list…"
          />
          {createError && (
            <p role="alert" className="px-3 pt-2 text-xs text-destructive">
              Couldn&apos;t create list: {createError.message}
            </p>
          )}
          <CommandList>
            <CommandEmpty>Type a name to create a list.</CommandEmpty>
            <CommandGroup>
              {selectablePaths.map((path) => {
                const lastItem = path[path.length - 1];

                return (
                  <CommandItem
                    key={lastItem.id}
                    value={lastItem.id}
                    keywords={[lastItem.name, lastItem.icon]}
                    onSelect={toggleList}
                    disabled={currentlyUpdating.has(lastItem.id)}
                  >
                    <Check
                      className={cn(
                        "mr-2 size-4 shrink-0",
                        existingListIds.has(lastItem.id)
                          ? "opacity-100"
                          : "opacity-0",
                      )}
                    />
                    <ListPathLabel path={path} />
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {canCreateList && (
              <CommandGroup>
                <CommandItem
                  value={CREATE_LIST_VALUE}
                  disabled={isCreating}
                  onSelect={() =>
                    createList({ name: newListName, icon: DEFAULT_LIST_ICON })
                  }
                >
                  <Plus className="mr-2 size-4 shrink-0" />
                  <span className="truncate">
                    Create &quot;{newListName}&quot;
                  </span>
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </DynamicPopoverContent>
    </Popover>
  );
}

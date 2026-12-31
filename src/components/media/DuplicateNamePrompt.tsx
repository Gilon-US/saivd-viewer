"use client";

import {useEffect, useState} from "react";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {duplicateLibraryMessage, sameLibraryFilename, type LibraryName} from "@/lib/library-duplicates";
import {displayFileName, withFileExtension} from "@/lib/display-file-name";
import type {LibraryKind} from "@/lib/library-file";

type DuplicateNamePromptProps = {
  kind: LibraryKind;
  filename: string;
  existing: LibraryName[];
  disabled?: boolean;
  onUseName: (name: string) => void;
  onCancel: () => void;
};

export function DuplicateNamePrompt({
  kind,
  filename,
  existing,
  disabled = false,
  onUseName,
  onCancel,
}: DuplicateNamePromptProps) {
  const [draft, setDraft] = useState(displayFileName(filename));

  useEffect(() => {
    setDraft(displayFileName(filename));
  }, [filename]);

  const trimmed = draft.trim();
  const storedName = withFileExtension(trimmed, filename);
  const taken = !trimmed || sameLibraryFilename(storedName, existing);

  return (
    <Alert variant="destructive">
      <AlertDescription>
        <p>{duplicateLibraryMessage(kind, filename)}</p>
        <label className="mt-3 block text-sm font-medium" htmlFor="library-file-name">
          File name
        </label>
        <Input
          id="library-file-name"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          disabled={disabled}
          className="mt-1 bg-white text-foreground dark:bg-gray-950"
        />
        <div className="mt-3 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={disabled}>
            Cancel
          </Button>
          <Button type="button" onClick={() => onUseName(storedName)} disabled={disabled || taken}>
            Use this name
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

export function fileWithName(file: File, name: string): File {
  return new File([file], name.trim(), {type: file.type, lastModified: file.lastModified});
}

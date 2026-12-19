"use client";

import {useContext, useState} from "react";
import {ProfileContext} from "@/contexts/ProfileContext";
import {isPremiumActive} from "@/lib/plan";
import {useLicenses} from "@/hooks/useLicenses";
import {LicenseDialog} from "@/components/license/LicenseDialog";
import {DropdownMenuItem} from "@/components/ui/dropdown-menu";

export function LicenseButton({kind, workId, title}: {kind: "video" | "image"; workId: string; title: string}) {
  const profileState = useContext(ProfileContext);
  const premium = isPremiumActive(profileState?.profile ?? null);
  const ended = profileState?.profile?.plan === "premium" && !premium;
  const {licenses, reload, licensed} = useLicenses(kind, workId);
  const [open, setOpen] = useState(false);
  if (!premium && !ended && !licensed) return null;
  const reason = premium ? null : "Premium has ended. You can list and revoke licenses, but you cannot create or edit them.";
  return (
    <>
      {licensed ? <DropdownMenuItem disabled>This work is shared by license.</DropdownMenuItem> : null}
      <DropdownMenuItem
        onSelect={(event) => {
          event.preventDefault();
          setOpen(true);
        }}>
        Licenses
      </DropdownMenuItem>
      <LicenseDialog
        open={open}
        title={title}
        kind={kind}
        workId={workId}
        licenses={licenses}
        canEdit={premium}
        reason={reason}
        onClose={() => setOpen(false)}
        onChanged={reload}
      />
    </>
  );
}

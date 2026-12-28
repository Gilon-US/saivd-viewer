"use client";

import {useContext, useState, type ReactNode} from "react";
import {ProfileContext} from "@/contexts/ProfileContext";
import {isPremiumActive} from "@/lib/plan";
import {useLicenses} from "@/hooks/useLicenses";
import {LicenseDialog} from "@/components/license/LicenseDialog";
import {DropdownMenuItem} from "@/components/ui/dropdown-menu";

export function LicenseControls({
  kind,
  workId,
  title,
  children,
}: {
  kind: "video" | "image";
  workId: string;
  title: string;
  children: (licenseItem: ReactNode) => ReactNode;
}) {
  const profileState = useContext(ProfileContext);
  const premium = isPremiumActive(profileState?.profile ?? null);
  const ended = profileState?.profile?.plan === "premium" && !premium;
  const {licenses, reload, licensed} = useLicenses(kind, workId);
  const [open, setOpen] = useState(false);
  if (!premium && !ended && !licensed) return <>{children(null)}</>;
  const reason = premium ? null : "Premium has ended. You can list and revoke licenses, but you cannot create or edit them.";
  return (
    <>
      {children(
        <>
          {licensed ? <DropdownMenuItem disabled>This work is shared by license.</DropdownMenuItem> : null}
          <DropdownMenuItem onSelect={() => setOpen(true)}>Licenses</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => {window.location.href = `${window.location.pathname.startsWith("/artists") ? "/artists" : "/dashboard"}/licenses?${kind === "video" ? "videoId" : "imageId"}=${workId}`;}}>
            License pricing
          </DropdownMenuItem>
        </>,
      )}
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

export function LicenseButton({kind, workId, title}: {kind: "video" | "image"; workId: string; title: string}) {
  return <LicenseControls kind={kind} workId={workId} title={title}>{(item) => item}</LicenseControls>;
}

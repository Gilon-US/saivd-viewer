"use client";

import {useContext, useEffect, useState, type ReactNode} from "react";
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
  const {licenses, reload, licensed} = useLicenses(kind, workId);
  const [open, setOpen] = useState(false);
  const [commerceOn, setCommerceOn] = useState(false);
  useEffect(() => {
    fetch("/api/commerce/status")
      .then((res) => res.json())
      .then((body) => setCommerceOn(Boolean(body?.data?.enabled)))
      .catch(() => setCommerceOn(false));
  }, []);
  return (
    <>
      {children(
        <>
          {licensed ? <DropdownMenuItem disabled>This work is shared by license.</DropdownMenuItem> : null}
          <DropdownMenuItem onSelect={() => setOpen(true)}>Licenses</DropdownMenuItem>
          {premium && commerceOn ? (
            <DropdownMenuItem onSelect={() => {window.location.href = `${window.location.pathname.startsWith("/artists") ? "/artists" : "/dashboard"}/licenses?${kind === "video" ? "videoId" : "imageId"}=${workId}`;}}>
              License pricing
            </DropdownMenuItem>
          ) : null}
        </>,
      )}
      <LicenseDialog
        open={open}
        title={title}
        kind={kind}
        workId={workId}
        licenses={licenses}
        canEdit={true}
        reason={null}
        onClose={() => setOpen(false)}
        onChanged={reload}
      />
    </>
  );
}

export function LicenseButton({kind, workId, title}: {kind: "video" | "image"; workId: string; title: string}) {
  return <LicenseControls kind={kind} workId={workId} title={title}>{(item) => item}</LicenseControls>;
}

"use client";

import {useEffect, useState, type ReactNode} from "react";
import {useLicenses} from "@/hooks/useLicenses";
import {LicenseDialog} from "@/components/license/LicenseDialog";
import {PaidLicenseShareDialog} from "@/components/license/PaidLicenseShareDialog";
import {LicenseAgreementDialog} from "@/components/license/LicenseAgreementDialog";
import {DropdownMenuItem} from "@/components/ui/dropdown-menu";
import {displayFileName} from "@/lib/display-file-name";

type CommerceStatus = {
  enabled: boolean;
  billing: boolean;
  agreementAccepted: boolean;
  bankReady: boolean;
};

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
  const {licenses, reload, licensed} = useLicenses(kind, workId);
  const shownTitle = displayFileName(title) || title;
  const [open, setOpen] = useState(false);
  const [pendingOpen, setPendingOpen] = useState(false);
  const [status, setStatus] = useState<CommerceStatus | null>(null);

  async function loadStatus() {
    try {
      const res = await fetch("/api/commerce/status");
      const body = res && typeof res.json === "function" ? await res.json() : {};
      setStatus({
        enabled: Boolean(body?.data?.enabled),
        billing: Boolean(body?.data?.billing),
        agreementAccepted: Boolean(body?.data?.agreementAccepted),
        bankReady: Boolean(body?.data?.bankReady),
      });
    } catch {
      setStatus({enabled: false, billing: false, agreementAccepted: false, bankReady: false});
    }
  }

  useEffect(() => {
    void loadStatus();
  }, []);
  useEffect(() => {
    if (pendingOpen && status != null) {
      setOpen(true);
      setPendingOpen(false);
    }
  }, [pendingOpen, status]);

  const paying = Boolean(status?.enabled && status?.billing);
  const needsAgreement = paying && !status?.agreementAccepted;

  return (
    <>
      {children(
        <>
          {licensed ? <DropdownMenuItem disabled>This work is shared by license.</DropdownMenuItem> : null}
          <DropdownMenuItem
            onSelect={() => {
              if (status == null) setPendingOpen(true);
              else setOpen(true);
            }}>
            Licenses
          </DropdownMenuItem>
          {paying ? (
            <DropdownMenuItem onSelect={() => {window.location.href = `${window.location.pathname.startsWith("/artists") ? "/artists" : "/dashboard"}/licenses?${kind === "video" ? "videoId" : "imageId"}=${workId}`;}}>
              License pricing
            </DropdownMenuItem>
          ) : null}
        </>,
      )}
      {needsAgreement ? (
        <LicenseAgreementDialog
          open={open}
          onClose={() => setOpen(false)}
          onAccepted={() => {
            setStatus((current) => (current ? {...current, agreementAccepted: true} : current));
          }}
        />
      ) : paying ? (
        <PaidLicenseShareDialog
          open={open}
          title={shownTitle}
          kind={kind}
          workId={workId}
          bankReady={Boolean(status?.bankReady)}
          onBankSaved={() => setStatus((current) => (current ? {...current, bankReady: true} : current))}
          onClose={() => setOpen(false)}
        />
      ) : (
        <LicenseDialog
          open={open}
          title={shownTitle}
          kind={kind}
          workId={workId}
          licenses={licenses}
          canEdit={true}
          reason={null}
          onClose={() => setOpen(false)}
          onChanged={reload}
        />
      )}
    </>
  );
}

export function LicenseButton({kind, workId, title}: {kind: "video" | "image"; workId: string; title: string}) {
  return <LicenseControls kind={kind} workId={workId} title={title}>{(item) => item}</LicenseControls>;
}

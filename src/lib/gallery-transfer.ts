export function galleryTransferSecret(): string {
  return (process.env.GALLERY_TRANSFER_INTERNAL_SECRET || process.env.BILLING_INTERNAL_SECRET || "").trim();
}

export function galleryTransferAuthHeader(): HeadersInit {
  const secret = galleryTransferSecret();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${secret}`,
  };
}

/** Iframe snippet for a paid offer. The buy page itself stays unframed. */
export function offerEmbedSnippet(buyLink: string): string {
  const embedUrl = buyLink.includes("/embed/buy/") ? buyLink : buyLink.replace("/buy/", "/embed/buy/");
  return (
    `<div style="width:100%;max-width:100%;margin:0 auto;">\n` +
    `  <iframe src="${embedUrl}"\n` +
    `          style="width:100%;min-height:520px;border:0;display:block;"\n` +
    `          allow="payment"\n` +
    `          referrerpolicy="strict-origin-when-cross-origin"\n` +
    `          title="SAIVD license"></iframe>\n` +
    `</div>`
  );
}

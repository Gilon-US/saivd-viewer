import Image from "next/image";
import stampAsset from "./saivd-stamp.png";

/**
 * The Saivd stamp: shown wherever something is registered. Large (96px) in the Work page
 * header, 72px and 48px in tighter places. Size is the width of the whole stamp, badge included.
 *
 * The artwork is the approved 96px stamp cropped from Andrew's reference sheet
 * (on white card, so the check badge keeps its deep steel outline). On a deep steel ground that
 * outline reads as a gap in the ring; on white or ice gray it shows as a dark edge. Do not redraw.
 */
export function SaivdStamp({size = 96, className}: {size?: 96 | 72 | 48 | number; className?: string}) {
  return (
    <Image
      src={stampAsset}
      alt="Registered with Saivd"
      width={size}
      height={size}
      className={className}
      style={{width: size, height: size, flexShrink: 0}}
      priority={false}
    />
  );
}

import {cn} from "@/lib/utils";

/**
 * The artist's photo: a plain circle, no colored border. The size is fixed up front so nothing jumps
 * while the picture loads. With no photo it shows the first letter of the name on deep steel.
 */
export function ArtistPhoto({
  name,
  src,
  size = 64,
  className,
}: {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const style = {width: size, height: size};
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        style={style}
        className={cn("shrink-0 rounded-full bg-(--saivd-gray-100) object-cover", className)}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name}
      style={{...style, fontSize: size * 0.42}}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-(--saivd-steel-deep) " +
          "font-(family-name:--saivd-font-heading) font-bold leading-none text-(--saivd-mist-100) select-none",
        className,
      )}
    >
      {initial}
    </span>
  );
}

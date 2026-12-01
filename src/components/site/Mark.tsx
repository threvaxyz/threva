/* THREVA's mark: the owner's dot-grid logo (public/brand/mark.webp, trimmed by referensi/tools/apply-owner-assets.mjs) drawn as
 * a CSS mask, so it takes the surrounding text colour (currentColor) and stays visible on light and dark surfaces alike. */
const MARK_URL = "url(/brand/mark.webp?v=3c9d6f64)";

export function Mark({ size = 24 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: "currentColor",
        WebkitMaskImage: MARK_URL,
        maskImage: MARK_URL,
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
      }}
    />
  );
}

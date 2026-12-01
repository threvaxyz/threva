/* THREVA's mark: two lanes (cyan, violet) side by side under one bar, the comparison in a glyph. Drawn in SVG; replaced by the
 * owner's logo file when it arrives (referensi/tools/apply-owner-assets.mjs). */
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#0d1320" stroke="rgba(255,255,255,0.16)" />
      <rect x="7" y="7" width="18" height="4" rx="2" fill="#eef1f6" />
      <rect x="7.5" y="13" width="7.5" height="12" rx="2.5" fill="#5cc8f0" />
      <rect x="17" y="13" width="7.5" height="12" rx="2.5" fill="#a58cff" />
    </svg>
  );
}

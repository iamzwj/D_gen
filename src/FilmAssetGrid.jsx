// Responsive CSS Grid container (replaces JS absolute-position masonry that
// caused 3-second relayout jank and single-column 290px clipping on laptops).
export default function FilmAssetGrid({ children, className = 'fw-asset-grid' }) {
  return <div className={className}>{children}</div>
}

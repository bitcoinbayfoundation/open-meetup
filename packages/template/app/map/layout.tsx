export default function MapLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Solid backdrop behind the site nav so it's not transparent over the map */}
      <div className="fixed top-0 right-0 left-0 z-40 h-[72px] bg-t-dark" />
      {children}
    </>
  )
}

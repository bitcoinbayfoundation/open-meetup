/** One rendered email in a sandboxed frame, under the file and props it came from. */
export function EmailFrame({
  file,
  props,
  html,
  height,
  title,
}: {
  file: string
  props: string
  html: string
  height: number
  title: string
}) {
  return (
    <div className="flex justify-center px-4 py-8">
      <div className="w-full max-w-[620px]">
        <div className="mb-4 font-mono text-xs text-t-surface/40">
          <span className="text-t-accent">$</span> preview emails/{file}.tsx — {props}
        </div>
        <iframe
          srcDoc={html}
          sandbox=""
          className="w-full border border-t-surface/10"
          style={{ height: `${height}px`, background: 'var(--theme-dark)' }}
          title={title}
        />
      </div>
    </div>
  )
}

import { Card, Empty, IconTile, ACCENT } from '../ui'

export default function Docs() {
  return (
    <div className="max-w-[1100px] mx-auto space-y-5">
      <div><h1 className="text-3xl font-extrabold text-white">Document Assistant</h1><p className="text-white/90 mt-1">Secure document indexing and retrieval are planned for the next implementation phase.</p></div>
      <Card accent={ACCENT.docs} className="p-8">
        <div className="flex items-start gap-4"><IconTile n="doc" color={ACCENT.docs} s={54} /><div>
          <h2 className="text-xl font-bold">Document processing is not enabled in this build</h2>
          <p className="text-sm text-[#5b5680] mt-2 leading-relaxed">The earlier screen used simulated uploads, sample document previews and fixed answers. Those demonstrations have been removed so they are not mistaken for real processing. This release focuses on Gmail intelligence and persistent faculty tasks.</p>
          <ul className="mt-4 text-sm text-[#4d4875] list-disc pl-5 space-y-1"><li>Local file upload with file-type and size validation.</li><li>Secure indexing with access controls.</li><li>Summaries and question answering with page-level source references.</li><li>Local retention, deletion and backup controls.</li></ul>
        </div></div>
        <div className="mt-6"><Empty icon="lock" title="No files have been uploaded or indexed" hint="This screen will become active when the secure document pipeline is implemented." /></div>
      </Card>
    </div>
  )
}

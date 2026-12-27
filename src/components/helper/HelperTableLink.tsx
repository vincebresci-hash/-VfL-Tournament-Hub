export function HelperTableLink({ href = "/helper/tabelle" }: { href?: string }) {
  return (
    <a href={href} className="mb-3 inline-flex w-full items-center gap-3 rounded-xl bg-brand-yellow px-4 py-3.5 text-navy shadow-sm transition-colors hover:bg-[#ffe066] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue sm:max-w-sm" data-helper-table-link="true">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-6 shrink-0">
        <rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 9v11M15 9v11"/>
      </svg>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-5">Turniertabelle</span>
        <span aria-hidden="true" className="block text-xs leading-5 text-navy/75">Punkte · Tore · Qualifikation</span>
      </span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0"><path d="m9 6 6 6-6 6"/></svg>
    </a>
  );
}

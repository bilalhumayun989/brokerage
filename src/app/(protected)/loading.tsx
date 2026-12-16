export default function ProtectedLoading() {
  return (
    <div className="mx-auto w-full max-w-[600px] px-5 pb-28 pt-5 md:pb-10" aria-busy="true">
      <div className="h-8 w-44 animate-pulse rounded-lg bg-black/10" />
      <div className="mt-5 h-32 animate-pulse rounded-[14px] bg-black/5" />
      <div className="mt-4 h-20 animate-pulse rounded-[14px] bg-black/5" />
      <span className="sr-only">Loading page…</span>
    </div>
  );
}

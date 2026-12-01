import Link from "next/link";

export default function NotFound() {
  return (
    <div className="pt-16">
      <h1 className="display text-[clamp(2.5rem,6vw,4rem)] font-extrabold">Trail goes cold here.</h1>
      <p className="mt-3 max-w-[44ch] text-lg text-ink-soft">This job isn&apos;t in your feed. It may have been removed, or the link is wrong.</p>
      <Link href="/" className="btn btn-blaze mt-7">
        Back to feed
      </Link>
    </div>
  );
}

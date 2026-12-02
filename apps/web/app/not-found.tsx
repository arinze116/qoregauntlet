import Link from "next/link";

export default function NotFound() {
  return (
    <section className="shell pt-10 md:pt-16">
      <h1 className="page-title">Record not found</h1>
      <p className="page-intro">This record may be unavailable or the link may be out of date.</p>
      <Link href="/" className="qg-button mt-5">Back to dashboard</Link>
    </section>
  );
}

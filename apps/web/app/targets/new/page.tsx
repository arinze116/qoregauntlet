import { TargetForm } from "@/components/TargetForm";

export const dynamic = "force-dynamic";

export default function NewTarget() {
  return (
    <section className="max-w-[65ch]">
      <header className="border-b-2 border-line-strong pb-10">
        <h1 className="font-display text-[2.9rem] font-medium leading-[1.04] tracking-[-0.015em] text-balance md:text-[4.25rem]">
          Register a target
        </h1>
        <p className="mt-6 text-[1.1875rem] leading-relaxed text-ink-2 text-pretty">
          QoreGauntlet only attacks contracts whose controller has authorised the test. The two reference
          targets are ours, so they are pre-authorised — they are the fastest way to see a full campaign,
          evidence and all.
        </p>
      </header>
      <div className="mt-10">
        <TargetForm />
      </div>
    </section>
  );
}

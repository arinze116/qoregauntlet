import { TargetForm } from "@/components/TargetForm";

export const dynamic = "force-dynamic";

export default function NewTarget() {
  return (
    <section className="prose-col">
      <p className="kicker">Targets — register</p>
      <h1>Register a target</h1>
      <p className="lede">
        QoreGauntlet only attacks contracts whose controller has authorised the test. The two reference
        targets are ours, so they are pre-authorised — they are the fastest way to see a full campaign,
        evidence and all.
      </p>
      <TargetForm />
    </section>
  );
}

import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { disclaimerNotice } from "@/lib/site";

export const metadata: Metadata = {
  title: "Disclaimer & Notice",
  description:
    "F3 Lincoln disclaimer and notice. Participation is at your own risk. Participants must be 18 or older unless accompanied by a father or male legal guardian.",
};

export default function DisclaimerPage() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Disclaimer & Notice"
      intro="Read this notice before posting a beatdown with F3 Lincoln."
    >
      <article className="card-panel p-6 sm:p-8">
        <div className="prose-gloom max-w-3xl text-sm leading-relaxed sm:text-base">
          <p>{disclaimerNotice}</p>
        </div>
      </article>
    </PageShell>
  );
}

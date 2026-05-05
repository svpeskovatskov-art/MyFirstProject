import type { Metadata } from "next";
import { LEGAL_COPY } from "@/lib/legal-copy";

export const metadata: Metadata = {
  title: "Согласие на обработку ПДн"
};

export default function PersonalDataConsentPage() {
  return (
    <main className="page container section">
      <h1>{LEGAL_COPY.consent.title}</h1>
      <p className="warningText">{LEGAL_COPY.statusNote}</p>
      {LEGAL_COPY.consent.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </main>
  );
}

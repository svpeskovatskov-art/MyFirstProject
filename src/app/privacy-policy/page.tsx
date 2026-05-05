import type { Metadata } from "next";
import { LEGAL_COPY } from "@/lib/legal-copy";

export const metadata: Metadata = {
  title: "Политика конфиденциальности"
};

export default function PrivacyPolicyPage() {
  return (
    <main className="page container section">
      <h1>{LEGAL_COPY.privacy.title}</h1>
      <p className="warningText">{LEGAL_COPY.statusNote}</p>
      {LEGAL_COPY.privacy.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </main>
  );
}

export const metadata = {
  title: "Privacy Policy | ZhongLens",
  description:
    "Privacy Policy for the ZhongLens website and browser extension.",
};

const lastUpdated = "December 17, 2026";

const sections = [
  {
    title: "How ZhongLens works",
    body: [
      "This policy covers the ZhongLens extension, website and related services. Starting with version 0.4.0, the extension is free and requires no account. Text recognition and the built-in dictionary run on your device.",
      "When you scan, ZhongLens captures the visible part of the active tab. Shift + hover and Crop Mode select a region from that capture on your device. ZhongLens uses the image to recognize text and display it over the page. It does not upload screenshots, recognized text or dictionary lookups. If you use another dictionary extension, its own policy applies.",
    ],
  },
  {
    title: "Settings and product analytics",
    body: [
      "ZhongLens stores preferences and a randomly generated installation identifier in Chrome storage. Chrome may sync these across devices depending on your browser settings. You can turn off Shift + hover in Settings → Dictionary.",
      "On Firefox, usage statistics are off by default. Sharing requires both Firefox permission and opting in under Settings. Firefox events exclude website addresses and use a local random ID. Turning off sharing deletes that local ID.",
      "We use PostHog to understand which features people use and diagnose scan failures. Events can include the installation identifier, extension context, settings changes, how a scan was triggered, whether it completed, failed or was cancelled, elapsed time, error codes and the number of text blocks found. Shift + hover records scan events without sending pointer positions or typed characters.",
      "On Chrome, events can include the website origin where you use ZhongLens (for example, https://www.youtube.com), including a port if present. The origin excludes the page path, search parameters and fragment. PostHog receives network information such as your IP address when your browser connects.",
    ],
  },
  {
    title: "Earlier versions and subscriptions",
    body: [
      "Older versions offered cloud recognition, which sent captured images to our server for processing in memory. Those images were not intentionally saved. The current extension no longer offers cloud scans or paid plans.",
      "We may still use Supabase for existing account, usage and subscription records and Stripe to manage previous payments and subscriptions.",
    ],
  },
  {
    title: "Website Analytics and Waitlist",
    body: [
      "The ZhongLens website uses Vercel Analytics to measure general website usage and performance.",
      "If you joined the waitlist, your email address is stored so ZhongLens can send updates about product availability and related announcements. Waitlist emails are sent using Resend, and each email may include an unsubscribe link. Waitlist subscription state and unsubscribe tokens are stored so ZhongLens can manage those emails correctly.",
    ],
  },
  {
    title: "Data Sharing and Service Providers",
    body: [
      "ZhongLens shares information only as needed to operate the product and related services. Service providers currently used in the codebase include Supabase for authentication and application data, Stripe for payments and subscription management, Resend for sending emails, Vercel Analytics for website analytics, and PostHog for product analytics.",
      "We may also disclose information if required by law, to enforce our terms, or to protect the security, rights, or integrity of ZhongLens, its users, or others.",
    ],
  },
  {
    title: "Data Retention",
    body: [
      "We retain information for as long as reasonably necessary to operate ZhongLens, measure product usage, manage historical accounts and billing records, provide the waitlist or email features you requested, comply with legal obligations, resolve disputes, and enforce agreements.",
      "Retention periods may vary depending on the type of information and the purpose for which it was collected. When information is no longer reasonably needed, we will seek to delete it or de-identify it where appropriate.",
    ],
  },
  {
    title: "Security",
    body: [
      "We use reasonable administrative, technical, and organizational measures to protect information processed through ZhongLens. However, no method of transmission over the internet or method of electronic storage is completely secure, so we cannot guarantee absolute security.",
    ],
  },
  {
    title: "Your Privacy Rights",
    body: [
      "Depending on where you live, you may have rights to request access to personal information, request correction, request deletion, request a copy of your data, or object to or restrict certain processing. Residents of the EEA, UK, and California may have additional rights under applicable law.",
      "You may also unsubscribe from waitlist or update emails using the unsubscribe link included in those messages. To make a privacy-related request, contact us at the email address below. We may need to verify your identity before completing certain requests.",
    ],
  },
  {
    title: "Children's Privacy",
    body: [
      "ZhongLens is not intended for children under 13, and we do not knowingly collect personal information from children under 13. If you believe that a child has provided personal information through ZhongLens, please contact us so we can review and address the issue.",
    ],
  },
  {
    title: "Changes to This Policy",
    body: [
      "We may update this Privacy Policy from time to time to reflect changes to ZhongLens, legal requirements, or operational practices. If we make material changes, we will update the \"Last updated\" date on this page.",
    ],
  },
  {
    title: "Contact Information",
    body: [
      "If you have questions about this Privacy Policy or want to make a privacy request, contact: dev@zhonglens.dev.",
    ],
  },
];

function PrivacyPage() {
  return (
    <main className="bg-zhonglens-white text-black min-h-screen">
      <div className="mx-auto max-w-4xl px-6 py-16 md:py-24">
        <div className="mb-12 rounded-3xl border border-black/10 bg-white p-8 shadow-lg shadow-black/5 md:p-10">
          <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] opacity-50">
            Privacy Policy
          </p>
          <h1 className="mb-4 text-4xl font-bold tracking-tight md:text-5xl">
            ZhongLens Privacy Policy
          </h1>
          <p className="max-w-2xl text-base leading-7 opacity-70 md:text-lg">
            This page explains what information ZhongLens processes, why it is
            processed, and what choices and rights users have.
          </p>
          <p className="mt-6 text-sm opacity-60">Last updated: {lastUpdated}</p>
        </div>

        <div className="space-y-10">
          {sections.map((section) => (
            <section
              key={section.title}
              className="rounded-3xl border border-black/10 bg-white/70 p-7 md:p-8"
            >
              <h2 className="mb-4 text-2xl font-bold tracking-tight">
                {section.title}
              </h2>
              <div className="space-y-4 text-base leading-7 opacity-80">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>
                    {paragraph.includes("dev@zhonglens.dev") ? (
                      <>
                        {paragraph.split("dev@zhonglens.dev")[0]}
                        <a
                          href="mailto:dev@zhonglens.dev"
                          className="font-medium underline underline-offset-4"
                        >
                          dev@zhonglens.dev
                        </a>
                        {paragraph.split("dev@zhonglens.dev")[1]}
                      </>
                    ) : (
                      paragraph
                    )}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

export default PrivacyPage;

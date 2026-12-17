import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { Field, FieldLabel, FieldDescription } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import {
  analyticsEnabled,
  analyticsPermission,
} from "../../lib/firefoxAnalytics";

export default function FirefoxAnalytics() {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function refresh() {
      const permissions = await browser.permissions.getAll();
      // Older Firefox versions do not support data collection permissions.
      if (!permissions.data_collection) return;
      const { firefoxAnalyticsId } =
        await browser.storage.local.get("firefoxAnalyticsId");
      setEnabled(analyticsEnabled(firefoxAnalyticsId, permissions));
      setReady(true);
    }
    void refresh();
    browser.permissions.onAdded.addListener(refresh);
    browser.permissions.onRemoved.addListener(refresh);
    browser.storage.local.onChanged.addListener(refresh);
    return () => {
      browser.permissions.onAdded.removeListener(refresh);
      browser.permissions.onRemoved.removeListener(refresh);
      browser.storage.local.onChanged.removeListener(refresh);
    };
  }, []);

  async function toggle(checked) {
    setError("");
    try {
      if (!checked) {
        await browser.storage.local.remove("firefoxAnalyticsId");
        return;
      }
      const granted = await browser.permissions.request({
        data_collection: [analyticsPermission],
      });
      if (granted) {
        await browser.storage.local.set({
          firefoxAnalyticsId: crypto.randomUUID(),
        });
      }
    } catch {
      setError(
        "Could not change analytics. Check Firefox’s add-on permissions.",
      );
    }
  }

  if (!ready) return null;
  return (
    <section className="mt-8">
      <Field>
        <div className="flex items-center gap-3">
          <Switch id="analytics" checked={enabled} onCheckedChange={toggle} />
          <FieldLabel htmlFor="analytics">Share usage statistics</FieldLabel>
        </div>
        <FieldDescription>
          Help improve ZhongLens by sending feature usage, scan times and error
          categories to PostHog with a random ID for this installation. No site
          addresses, screenshots or recognized text are sent. Turn this off to
          stop sharing and delete the local ID.
        </FieldDescription>
        {error && <p role="alert">{error}</p>}
      </Field>
    </section>
  );
}

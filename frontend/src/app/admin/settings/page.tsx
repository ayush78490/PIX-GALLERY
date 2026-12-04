import Button from "@/components/Button";
import PageHeader from "@/components/PageHeader";

const toggles = [
  "Require verification for new photographers",
  "Enable Drive webhook monitoring",
  "Client download approvals",
  "Auto watermark previews",
];

export default function AdminSettingsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="System"
        title="System settings"
        description="Configure platform settings, notifications, and integrations."
      />
      <div className="space-y-4">
        {toggles.map((label) => (
          <div
            key={label}
            className="flex items-center justify-between border-t border-ink/15 pt-6 px-6 py-5"
          >
            <span className="text-sm text-ink/75">{label}</span>
            <Button variant="outline" size="sm">
              Toggle
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

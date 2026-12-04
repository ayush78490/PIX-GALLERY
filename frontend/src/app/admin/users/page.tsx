import PageHeader from "@/components/PageHeader";

const users = [
  { name: "Sienna Aris", role: "Photographer", status: "Verified" },
  { name: "Julian East", role: "Photographer", status: "Pending" },
  { name: "Maison Atelier", role: "Organization", status: "Verified" },
  { name: "Lila Vance", role: "Photographer", status: "Review" },
];

export default function AdminUsersPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Roster"
        title="User management"
        description="Review profiles, verification requests, and access roles."
      />
      <div className="space-y-4">
        {users.map((user) => (
          <article
            key={user.name}
            className="border-t border-ink/15 pt-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl">{user.name}</h2>
                <p className="mt-2 text-sm text-ink/75">{user.role}</p>
              </div>
              <span className="text-xs uppercase tracking-widest text-muted">
                {user.status}
              </span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

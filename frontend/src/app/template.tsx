/** Re-mounts on every navigation, giving each page a soft fade-up entrance. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-transition flex flex-1 flex-col">{children}</div>;
}

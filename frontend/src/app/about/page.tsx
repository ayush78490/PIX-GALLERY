import type { Metadata } from "next";
import Link from "next/link";
import EditorialPage from "@/components/EditorialPage";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <EditorialPage
      eyebrow="About PixGallery"
      title={
        <>
          Photography, <span className="serif-italic">thoughtfully</span> curated.
        </>
      }
      intro="PixGallery is a home for photographers who care about how their work is seen — and for the people who hire them."
    >
      <p>
        We built PixGallery around a simple idea: a gallery should feel as considered as the photographs inside it. Photographers
        publish collections straight from Google Drive, deliver them privately to clients, and receive booking requests in one place.
      </p>
      <h2>For clients</h2>
      <p>
        <Link href="/discover">Discover</Link> photographers by discipline, location or style, browse their{" "}
        <Link href="/galleries">collections</Link>, and <Link href="/bookings">request a booking</Link> in a few short steps.
      </p>
      <h2>For photographers</h2>
      <p>
        Connect a Drive folder, choose who can see it, and share a beautiful link. Your profile becomes a portfolio, and enquiries
        arrive as notifications with everything you need to reply. <Link href="/auth/register?role=photographer">Join PixGallery</Link>.
      </p>
      <h2>Editorial showcase</h2>
      <p>
        Alongside our members&apos; work, PixGallery features an editorial showcase of curated collections that illustrate what the
        platform can do.
      </p>
    </EditorialPage>
  );
}

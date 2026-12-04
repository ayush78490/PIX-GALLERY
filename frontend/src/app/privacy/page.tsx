import type { Metadata } from "next";
import EditorialPage from "@/components/EditorialPage";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <EditorialPage
      eyebrow="Privacy"
      title={
        <>
          Your data, <span className="serif-italic">plainly.</span>
        </>
      }
      intro="What PixGallery stores, why, and where."
    >
      <h2>Accounts</h2>
      <p>
        When you register we store your name, email address, role and — if you set one — a hashed password. Signing in with Google
        stores the account link Google provides. Profile details you add (contact information, services, pricing, avatar) are shown
        on your public profile.
      </p>
      <h2>Galleries</h2>
      <p>
        Events and galleries store their title, date, location, visibility and the Google Drive folder and file identifiers needed to
        display photographs. The photographs themselves remain in the photographer&apos;s Google Drive.
      </p>
      <h2>Bookings & notifications</h2>
      <p>
        Booking requests store the photographer, requested date and the details you provide (occasion, location, budget, message and
        contact information). These details are delivered to the photographer as a notification.
      </p>
      <h2>Newsletter</h2>
      <p>If you subscribe, we store your email address and the date you subscribed.</p>
      <h2>On your device</h2>
      <p>
        Your browser stores your sign-in token, recent searches and favourite photographs locally. Clearing your browser data removes
        them.
      </p>
    </EditorialPage>
  );
}

"use client";

import { useEffect, useState } from "react";
import Button from "@/components/Button";
import Container from "@/components/Container";
import Loader from "@/components/Loader";
import InfoCard from "@/components/InfoCard";
import PageHeader from "@/components/PageHeader";
import Section from "@/components/Section";
import { backendUrl, getSession, signOut, type AuthSession } from "@/lib/auth-client";

type ProfileForm = {
  displayName: string;
  contactEmail: string;
  contactPhone: string;
  servicesOffered: string;
  pricingInfo: string;
  website: string;
  address: string;
};

const EMPTY_FORM: ProfileForm = {
  displayName: "",
  contactEmail: "",
  contactPhone: "",
  servicesOffered: "",
  pricingInfo: "",
  website: "",
  address: "",
};

const SERVICE_OPTIONS = ["Portrait", "Wedding", "Event", "Fashion", "Product", "Architecture", "Wildlife", "Travel"];
const PRICING_OPTIONS = ["Budget (Under $200)", "Standard ($200 - $500)", "Premium ($500 - $1000)", "Luxury ($1000+)"];

// Avatars are stored as data URLs and the backend caps them at ~500 KB, so
// shrink to a square JPEG first (a 256px avatar is typically 15-40 KB).
const AVATAR_SIZE = 256;

async function resizeImageToDataUrl(file: File, size: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Unable to read image file."));
      el.src = url;
    });
    // Center-crop to a square, then scale down.
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    const out = Math.min(size, side);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Unable to process image.");
    ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ProfilePage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [emailVerified, setEmailVerified] = useState<boolean>(true);
  const [verificationOtp, setVerificationOtp] = useState("");
  const [sendingVerification, setSendingVerification] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    getSession().then(setSession).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setPreviewImage(session?.user?.image ?? null);
    setSelectedImage(null);
  }, [session]);

  useEffect(() => {
    async function loadProfile(userId: string, fallbackName?: string | null, fallbackEmail?: string | null) {
      setLoadingProfile(true);
      setError(null);
      try {
        const response = await fetch(`${backendUrl}/api/profiles?userId=${encodeURIComponent(userId)}`, {
          cache: "no-store",
          credentials: "include",
        });

        if (!response.ok) {
          setForm({ ...EMPTY_FORM, displayName: fallbackName ?? "", contactEmail: fallbackEmail ?? "" });
          return;
        }

        const payload = (await response.json()) as {
          data?: {
            displayName?: string | null;
            contactEmail?: string | null;
            contactPhone?: string | null;
            servicesOffered?: string | null;
            pricingInfo?: string | null;
            user?: {
              hasPassword?: boolean;
              emailVerified?: string | null;
              organization?: { website?: string | null; address?: string | null } | null;
            } | null;
          };
        };

        const data = payload.data;
        setForm({
          displayName: data?.displayName ?? fallbackName ?? "",
          contactEmail: data?.contactEmail ?? fallbackEmail ?? "",
          contactPhone: data?.contactPhone ?? "",
          servicesOffered: data?.servicesOffered ?? "",
          pricingInfo: data?.pricingInfo ?? "",
          website: data?.user?.organization?.website ?? "",
          address: data?.user?.organization?.address ?? "",
        });
        setHasPassword(Boolean(data?.user?.hasPassword));
        setEmailVerified(Boolean(data?.user?.emailVerified));
      } catch {
        setError("Could not load profile details.");
      } finally {
        setLoadingProfile(false);
      }
    }

    const userId = session?.user?.id;
    if (userId) {
      void loadProfile(userId, session?.user?.name, session?.user?.email);
    }
  }, [session]);

  const user = session?.user;
  const displayName = user?.name ?? "User";
  const email = user?.email ?? "No email available";
  const role = user?.role ?? "normal";
  const isPhotographer = role === "photographer";

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const userId = user?.id;
    if (!userId) {
      setError("You must be signed in to update profile.");
      return;
    }

    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`${backendUrl}/api/profiles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId,
          displayName: form.displayName,
          contactEmail: form.contactEmail,
          contactPhone: form.contactPhone,
          bio: null,
          servicesOffered: form.servicesOffered,
          pricingInfo: form.pricingInfo,
          website: form.website,
          address: form.address,
          ...(selectedImage ? { image: selectedImage } : {}),
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        setError(payload?.message || payload?.details || "Failed to save profile. Please try again.");
        return;
      }

      setMessage(payload?.message || "Profile updated successfully.");
    } catch {
      setError("Failed to save profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function setField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow re-picking the same file
    if (!file) return;

    const userId = user?.id;
    if (!userId) {
      setError("You must be signed in to change your photo.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }

    const previousImage = previewImage;
    setUploadingAvatar(true);
    setError(null);
    setMessage(null);
    try {
      const resized = await resizeImageToDataUrl(file, AVATAR_SIZE);
      setPreviewImage(resized);

      const response = await fetch(`${backendUrl}/api/profiles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ userId, image: resized }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message || "Failed to update photo.");
      }

      setSelectedImage(null);
      setSession((prev) => (prev?.user ? { ...prev, user: { ...prev.user, image: resized } } : prev));
      // SiteHeader listens for this to refresh the avatar in the nav.
      window.dispatchEvent(new Event("pixgallery-auth-changed"));
      setMessage("Profile photo updated.");
    } catch (err) {
      setPreviewImage(previousImage);
      setError(err instanceof Error ? err.message : "Failed to update photo.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handlePasswordSave() {
    setSavingPassword(true);
    setError(null);
    setMessage(null);
    try {
      if (!newPassword) {
        setError("New password is required.");
        return;
      }
      if (newPassword.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }

      const userId = user?.id;
      if (!userId) {
        setError("You must be signed in to change password.");
        return;
      }

      const body: any = { userId, newPassword };
      if (hasPassword) body.currentPassword = currentPassword;

      const res = await fetch(`${backendUrl}/api/auth/set-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload?.message || "Failed to update password.");
        return;
      }

      setMessage(payload?.message || "Password updated.");
      setHasPassword(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setError("Failed to update password. Please try again.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSendVerificationCode() {
    const userId = user?.id;
    if (!userId || !email) {
      setError("You must be signed in to verify your email.");
      return;
    }

    setSendingVerification(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`${backendUrl}/api/auth/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email }),
      });

      const payload = (await response.json()) as { ok: boolean; message: string };
      if (!response.ok || !payload.ok) {
        setError(payload.message || "Failed to send verification code.");
        return;
      }

      setMessage(payload.message || "Verification code sent to your email.");
    } catch {
      setError("Failed to send verification code.");
    } finally {
      setSendingVerification(false);
    }
  }

  async function handleVerifyEmail() {
    const userId = user?.id;
    if (!userId) {
      setError("You must be signed in to verify your email.");
      return;
    }

    if (!verificationOtp) {
      setError("Enter the verification code sent to your email.");
      return;
    }

    setVerifyingEmail(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`${backendUrl}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ userId, otp: verificationOtp }),
      });

      const payload = (await response.json()) as { ok: boolean; message: string };
      if (!response.ok || !payload.ok) {
        setError(payload.message || "Failed to verify email.");
        return;
      }

      setEmailVerified(true);
      setVerificationOtp("");
      setMessage(payload.message || "Email verified successfully.");
    } catch {
      setError("Failed to verify email.");
    } finally {
      setVerifyingEmail(false);
    }
  }

  return (
    <main className="flex-1">
      <Section>
        <Container>
          <PageHeader
            eyebrow="Account"
            title={isPhotographer ? "Photographer Profile" : "User Profile"}
            description={
              isPhotographer
                ? "Manage your photographer identity and business details."
                : "Manage your personal profile information."
            }
          />

          {loading ? (
            <Loader label="Loading profile" />
          ) : user ? (
            <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-6">
                <InfoCard title={isPhotographer ? "Photographer" : "Normal user"} meta={role}>
                  <div className="flex items-center gap-4">
                    {(previewImage || user.image) ? (
                      <img className="h-20 w-20 rounded-full object-cover" referrerPolicy="no-referrer" src={previewImage ?? user.image ?? undefined} alt={displayName} />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-ink font-display text-3xl text-ivory">{displayName.charAt(0).toUpperCase()}</div>
                    )}
                    <div>
                      <p className="font-display text-3xl">{displayName}</p>
                      <p className="mt-1 text-sm text-ink/75">{email}</p>
                      <label
                        className={`mt-3 inline-flex cursor-pointer items-center text-xs font-semibold uppercase tracking-[0.2em] text-ink underline-offset-4 hover:underline focus-within:underline ${uploadingAvatar ? "pointer-events-none opacity-60" : ""}`}
                      >
                        {uploadingAvatar ? "Uploading..." : "Change photo"}
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          disabled={uploadingAvatar}
                          onChange={(e) => void handleImageUpload(e)}
                        />
                      </label>
                    </div>
                  </div>
                </InfoCard>

                <InfoCard title="Update profile details" meta={loadingProfile ? "Loading" : "Editable"}>
                  <form className="grid gap-6" onSubmit={handleSave}>
                    <input className="field" placeholder="Display name" aria-label="Display name" value={form.displayName} onChange={(e) => setField("displayName", e.target.value)} />
                    <input className="field" placeholder="Contact email" aria-label="Contact email" value={form.contactEmail} onChange={(e) => setField("contactEmail", e.target.value)} />
                    <input className="field" placeholder="Contact phone" aria-label="Contact phone" value={form.contactPhone} onChange={(e) => setField("contactPhone", e.target.value)} />

                    {isPhotographer ? (
                      <>
                        <input className="field" placeholder="Website" aria-label="Website" value={form.website} onChange={(e) => setField("website", e.target.value)} />
                        <input className="field" placeholder="Address" aria-label="Address" value={form.address} onChange={(e) => setField("address", e.target.value)} />
                        <select className="field" value={form.servicesOffered} onChange={(e) => setField("servicesOffered", e.target.value)}>
                          <option value="">Select service offered</option>
                          {SERVICE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                        <select className="field" value={form.pricingInfo} onChange={(e) => setField("pricingInfo", e.target.value)}>
                          <option value="">Select pricing tier</option>
                          {PRICING_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </>
                    ) : null}

                    {message ? <p className="text-sm text-[#3f6b4a]">{message}</p> : null}
                    {error ? <p className="text-sm text-[#a1392b]">{error}</p> : null}
                    <button className="inline-flex items-center justify-center h-12 border border-ink px-6 text-xs font-semibold uppercase tracking-[0.2em] text-ink transition-colors duration-500 hover:bg-ink hover:text-ivory disabled:opacity-60" type="submit" disabled={saving || loadingProfile}>
                      {saving ? "Saving..." : "Save profile"}
                    </button>
                  </form>
                </InfoCard>
              </div>

              <aside className="border border-ink/10 bg-stone/60 p-6 md:p-8 lg:sticky lg:top-24 lg:self-start">
                <h2 className="font-display text-3xl">Account</h2>
                <p className="mt-2 text-sm text-ink/75">Sign out when you are finished using this device.</p>
                {!emailVerified ? (
                  <div className="mt-4 border-l-2 border-amber-700 bg-amber-50/70 p-4">
                    <h3 className="text-sm font-semibold text-amber-900">Verify email</h3>
                    <p className="mt-2 text-xs text-amber-900/80">
                      Your email is not verified yet. Send a code to {email} and enter it here.
                    </p>
                    <div className="mt-3 grid gap-2">
                      <button className="inline-flex w-full items-center justify-center h-12 border border-amber-900 px-6 text-xs font-semibold uppercase tracking-widest text-amber-900 transition hover:bg-amber-900 hover:text-white disabled:opacity-60" type="button" onClick={() => void handleSendVerificationCode()} disabled={sendingVerification}>
                        {sendingVerification ? "Sending..." : "Send verification code"}
                      </button>
                      <input className="field" placeholder="Enter verification code" aria-label="Enter verification code" value={verificationOtp} onChange={(e) => setVerificationOtp(e.target.value)} />
                      <button className="inline-flex w-full items-center justify-center h-12 border border-ink px-6 text-xs font-semibold uppercase tracking-[0.2em] text-ink transition-colors duration-500 hover:bg-ink hover:text-ivory disabled:opacity-60" type="button" onClick={() => void handleVerifyEmail()} disabled={verifyingEmail}>
                        {verifyingEmail ? "Verifying..." : "Verify email"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 border-l-2 border-emerald-700 bg-emerald-50/70 p-4">
                    <h3 className="text-sm font-semibold text-emerald-900">Email verified</h3>
                    <p className="mt-2 text-xs text-emerald-900/80">Your email is verified and ready for password login.</p>
                  </div>
                )}
                <div className="mt-4">
                  <h3 className="text-sm font-semibold">Password</h3>
                  <p className="mt-2 text-xs text-ink/75">{hasPassword ? "You have a password set. Change it below." : "You don't have a password set. Set one now to enable email/password login."}</p>
                  <div className="mt-3 grid gap-2">
                    {hasPassword ? (
                      <input type="password" placeholder="Current password" aria-label="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="field" />
                    ) : null}
                    <input type="password" placeholder="New password" aria-label="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="field" />
                    <input type="password" placeholder="Confirm password" aria-label="Confirm password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="field" />
                    {message ? <p className="text-sm text-[#3f6b4a]">{message}</p> : null}
                    {error ? <p className="text-sm text-[#a1392b]">{error}</p> : null}
                    <button className="mt-2 inline-flex w-full items-center justify-center h-12 border border-ink px-6 text-xs font-semibold uppercase tracking-[0.2em] text-ink transition-colors duration-500 hover:bg-ink hover:text-ivory disabled:opacity-60" type="button" onClick={() => void handlePasswordSave()} disabled={savingPassword}>
                      {savingPassword ? "Saving..." : hasPassword ? "Change password" : "Set password"}
                    </button>
                  </div>
                </div>
                <button className="mt-6 inline-flex w-full items-center justify-center h-12 border border-ink px-6 text-xs font-semibold uppercase tracking-[0.2em] text-ink transition-colors duration-500 hover:bg-ink hover:text-ivory" type="button" onClick={() => void signOut()}>
                  Sign out
                </button>
              </aside>
            </section>
          ) : (
            <InfoCard title="Sign in required" meta="Profile">
              <p>Sign in to view your profile page.</p>
              <div className="mt-6">
                <Button href="/auth/login" variant="outline">Go to sign in</Button>
              </div>
            </InfoCard>
          )}
        </Container>
      </Section>
    </main>
  );
}

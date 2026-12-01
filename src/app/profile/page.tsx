import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProfileForm } from "@/components/profile-form";
import { isAiConfigured } from "@/lib/config";
import { getProfile } from "@/lib/repo/profile";

export const metadata: Metadata = { title: "My CV" };

export default function ProfilePage() {
  return (
    <>
      <header className="pt-6 md:pt-10">
        <h1 className="display text-[clamp(2.5rem,6vw,4rem)] font-extrabold">Your CV, once.</h1>
        <p className="mt-3 max-w-[56ch] text-lg text-ink-soft">
          Claude scores every job against this and writes your tailored applications from it. It stays in a database on your
          own machine and is only sent to Claude when you ask for a score or a document.
        </p>
      </header>
      <Suspense fallback={<div className="mt-10 h-96 animate-pulse rounded-2xl bg-paper-sunk" />}>
        <ProfileLoader />
      </Suspense>
    </>
  );
}

async function ProfileLoader() {
  await connection();
  return <ProfileForm profile={getProfile()} aiReady={isAiConfigured()} />;
}

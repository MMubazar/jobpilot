import "server-only";
import { getDb } from "../db";
import type { Profile } from "../types";

interface ProfileRow {
  full_name: string; headline: string; email: string; phone: string; location: string;
  links: string; cv_text: string; keywords: string; updated_at: string | null;
}

export function getProfile(): Profile {
  const r = getDb().prepare(`SELECT * FROM profile WHERE id = 1`).get() as ProfileRow;
  return {
    fullName: r.full_name,
    headline: r.headline,
    email: r.email,
    phone: r.phone,
    location: r.location,
    links: r.links,
    cvText: r.cv_text,
    keywords: JSON.parse(r.keywords) as string[],
    updatedAt: r.updated_at,
  };
}

export function updateProfile(p: Omit<Profile, "updatedAt">): void {
  getDb()
    .prepare(
      `UPDATE profile SET full_name = @fullName, headline = @headline, email = @email, phone = @phone,
         location = @location, links = @links, cv_text = @cvText, keywords = @keywords,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 1`,
    )
    .run({ ...p, keywords: JSON.stringify(p.keywords) });
}

export const hasCv = (p: Profile) => p.cvText.trim().length >= 200;

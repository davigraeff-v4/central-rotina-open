"use client";

import { fetchJson } from "@/lib/google-data";
import useSWR from "swr";

interface CurrentUser { email: string; name: string }

export function useCurrentUser() {
  const { data } = useSWR<CurrentUser>("/api/me", fetchJson, { revalidateOnFocus: false });
  const name = data?.name ?? "";
  return { name, firstName: name.split(/\s+/)[0] ?? "", email: data?.email ?? "" };
}

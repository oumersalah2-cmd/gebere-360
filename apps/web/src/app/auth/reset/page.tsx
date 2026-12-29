'use client';
import { useCopy } from "@/lib/use-copy";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest, clearAuthSession } from '@/lib/api-client';
export default function Reset() {
  const copy = useCopy();
  const router = useRouter();
  const [message, setMessage] = useState('');
  return (
    <main className="mx-auto max-w-md rounded-2xl bg-white p-8 text-emerald-950">
      <h1 className="text-2xl font-bold">{copy("Reset password")}</h1>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!/^#[0-9a-f]{64}$/.test(location.hash)) {
            setMessage("Open the full reset link from your email.");
            return;
          }
          const password = new FormData(event.currentTarget).get('password');
          const result = await apiRequest('/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ token: location.hash.slice(1), password }),
          });
          if (!result.success) {
            setMessage(result.error?.message ?? 'Reset failed.');
            return;
          }
          clearAuthSession();
          router.replace('/auth/login');
        }}
      >
        <label>
          {copy("New password")}
          <input
            className="block w-full border p-3 my-4"
            name="password"
            autoComplete="new-password"
            type="password"
            required
            minLength={8}
            maxLength={128}
          />
        </label>
        <button className="bg-green-900 text-white rounded-lg p-3">
          {copy("Save password")}
        </button>
        <p role="alert">{copy(message)}</p>
      </form>
    </main>
  );
}

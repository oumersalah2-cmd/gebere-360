import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Gebere 360 | KAMA EABC 02 · Example plot',
  description: 'Follow a fictional teff plot in Jimma from a soil test to a cooperative receipt and a harvest comparison. No sign-in required.',
};

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children;
}

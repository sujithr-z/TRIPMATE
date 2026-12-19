'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ItineraryView } from '@/components/ItineraryView';
import { FALLBACK_KERALA_PLANS } from '@/services/fallbackPlans';

export default function ItineraryPage() {
  const router = useRouter();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  return (
    <main className="relative flex h-dvh w-full max-w-[420px] flex-col overflow-hidden bg-[var(--pale)] sm:h-[min(860px,96vh)] sm:rounded-[32px] sm:shadow-2xl">
      <ItineraryView
        title="Kerala (Preview)"
        plans={FALLBACK_KERALA_PLANS}
        selectedIndex={selectedIndex}
        onSelectPlan={setSelectedIndex}
        onBackToPlans={() => setSelectedIndex(null)}
        onStartOver={() => router.push('/planner')}
      />
    </main>
  );
}

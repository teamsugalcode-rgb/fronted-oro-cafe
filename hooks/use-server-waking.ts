'use client';

import { useEffect, useState } from 'react';
import { isServerWaking, subscribeServerWake } from '@/lib/server-wake';

export function useServerWaking() {
  const [waking, setWaking] = useState(isServerWaking);

  useEffect(() => subscribeServerWake(setWaking), []);

  return waking;
}

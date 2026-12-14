import { useEffect, useState } from 'react';

/** 定时刷新当前时刻，让“考试是否已开考”和一天内倒计时随之更新。 */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

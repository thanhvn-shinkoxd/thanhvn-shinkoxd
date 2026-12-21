import { mulberry32 } from './utils.mjs';

/**
 * Deterministic sample GitHub dataset used ONLY when profile/data/github.json
 * has not been fetched yet. Cards using this data display a "Sample data" label.
 */
export function buildSampleData(username = 'thanhvn-shinkoxd') {
  const rng = mulberry32(20261221);
  const totalWeeks = 52;
  const endDate = new Date('2026-12-21T00:00:00Z');
  const startDate = new Date(endDate);
  startDate.setUTCDate(endDate.getUTCDate() - (totalWeeks * 7 - 1));

  // Inject a realistic 19-day longest streak in the second half of the year
  const streakStartDay = 260;
  const streakLen = 19;
  const currentStreakLen = 6;
  const totalDays = totalWeeks * 7;

  const weeks = [];
  let totalContributions = 0;
  let longestStart = null;
  let longestEnd = null;
  let currentStart = null;
  let currentEnd = null;

  for (let w = 0; w < totalWeeks; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const idx = w * 7 + d;
      const cur = new Date(startDate);
      cur.setUTCDate(startDate.getUTCDate() + idx);
      const iso = cur.toISOString().slice(0, 10);

      let count = 0;
      if (idx >= streakStartDay && idx < streakStartDay + streakLen) {
        count = 2 + Math.floor(rng() * 8);
        if (idx === streakStartDay) longestStart = iso;
        if (idx === streakStartDay + streakLen - 1) longestEnd = iso;
      } else if (idx >= totalDays - currentStreakLen) {
        count = 1 + Math.floor(rng() * 6);
        if (idx === totalDays - currentStreakLen) currentStart = iso;
        if (idx === totalDays - 1) currentEnd = iso;
      } else {
        const r = rng();
        if (r > 0.42) {
          count = r > 0.88 ? 7 + Math.floor(rng() * 6) : r > 0.7 ? 3 + Math.floor(rng() * 4) : 1 + Math.floor(rng() * 2);
        }
      }

      totalContributions += count;
      days.push({ date: iso, contributionCount: count, weekday: d });
    }
    weeks.push(days);
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 418,
      pullRequests: 24,
      issues: 19,
      stars: 14,
      repos: 12,
      followers: 18,
    },
    languages: [
      { name: 'Python', size: 42000, color: '#3572A5' },
      { name: 'JavaScript', size: 31000, color: '#F1E05A' },
      { name: 'C++', size: 16000, color: '#F34B7D' },
      { name: 'TypeScript', size: 7000, color: '#3178C6' },
      { name: 'CSS', size: 4000, color: '#563D7C' },
    ],
    contributions: {
      total: totalContributions,
      weeks,
      streaks: {
        current: { count: currentStreakLen, start: currentStart, end: currentEnd },
        longest: { count: streakLen, start: longestStart, end: longestEnd },
      },
    },
  };
}

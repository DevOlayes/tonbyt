import rawAnchors from "./telegram-id-anchors.json";

export type TelegramIdEstimate = {
  status: "estimated";
  source: "telegram_user_id_interpolation";
  estimatedRegistrationDate: string;
  estimatedAgeDays: number;
  estimatedAgeMonths: number;
  eligibleByEstimate: boolean;
  confidence: "low";
  uncertainty: "not_calibrated";
  anchorCount: number;
};

export type TelegramIdEstimateResult =
  | TelegramIdEstimate
  | { status: "unavailable"; reason: "invalid_user_id" | "outside_dataset_range" | "insufficient_dataset" };

type Anchor = readonly [number, string];

const anchorCache = new WeakMap<readonly Anchor[], Array<{ id: number; timestamp: number }>>();
function getMonotonicAnchors(points: readonly Anchor[]): Array<{ id: number; timestamp: number }> {
  const cached = anchorCache.get(points);
  if (cached) return cached;
  const fitted = monotonicAnchors(points);
  anchorCache.set(points, fitted);
  return fitted;
}

function parseDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(value + "T00:00:00.000Z");
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value
    ? timestamp
    : null;
}

/** Isotonic regression removes backwards date jumps in noisy public anchor data. */
function monotonicAnchors(points: readonly Anchor[]): Array<{ id: number; timestamp: number }> {
  const sorted = points
    .map(([id, date]) => ({ id, timestamp: parseDate(date) }))
    .filter((point): point is { id: number; timestamp: number } =>
      Number.isSafeInteger(point.id) && point.id > 0 && point.timestamp !== null
    )
    .sort((a, b) => a.id - b.id);

  const unique = sorted.filter((point, index) => index === 0 || point.id !== sorted[index - 1].id);
  const blocks: Array<{ start: number; end: number; sum: number; count: number }> = [];

  unique.forEach((point, index) => {
    blocks.push({ start: index, end: index, sum: point.timestamp, count: 1 });
    while (blocks.length > 1) {
      const right = blocks[blocks.length - 1];
      const left = blocks[blocks.length - 2];
      if (left.sum / left.count <= right.sum / right.count) break;
      blocks.splice(-2, 2, {
        start: left.start,
        end: right.end,
        sum: left.sum + right.sum,
        count: left.count + right.count,
      });
    }
  });

  const fitted = new Array<number>(unique.length);
  for (const block of blocks) {
    const mean = block.sum / block.count;
    for (let i = block.start; i <= block.end; i++) fitted[i] = mean;
  }
  return unique.map((point, index) => ({ id: point.id, timestamp: fitted[index] }));
}

function subtractCalendarMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const target = new Date(Date.UTC(year, month - months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}

export function estimateTelegramAccountAgeFromId(
  telegramUserId: string | number,
  now: Date = new Date(),
  anchors: readonly Anchor[] = rawAnchors as unknown as Anchor[],
): TelegramIdEstimateResult {
  const id = typeof telegramUserId === "string" ? Number(telegramUserId) : telegramUserId;
  if (!Number.isSafeInteger(id) || id <= 0) return { status: "unavailable", reason: "invalid_user_id" };

  const points = getMonotonicAnchors(anchors);
  if (points.length < 2) return { status: "unavailable", reason: "insufficient_dataset" };
  let estimatedTimestamp: number;
  if (id < points[0].id) {
    const first = points[0], second = points[1];
    const perId = (second.timestamp - first.timestamp) / (second.id - first.id);
    estimatedTimestamp = first.timestamp + (id - first.id) * perId;
  } else if (id > points[points.length - 1].id) {
    const last = points[points.length - 1], previous = points[points.length - 2];
    const perId = (last.timestamp - previous.timestamp) / (last.id - previous.id);
    estimatedTimestamp = last.timestamp + (id - last.id) * perId;
  } else {
    const upperIndex = points.findIndex(point => point.id >= id);
    const upper = points[upperIndex];
    const lower = points[Math.max(0, upperIndex - 1)];
    const ratio = upper.id === lower.id ? 0 : (id - lower.id) / (upper.id - lower.id);
    estimatedTimestamp = lower.timestamp + ratio * (upper.timestamp - lower.timestamp);
  }
  // Telegram launched in August 2013. Clamp edge extrapolations to the valid calendar.
  const launch = Date.parse("2013-08-14T00:00:00.000Z");
  estimatedTimestamp = Math.max(launch, Math.min(now.getTime(), estimatedTimestamp));
  const estimatedDate = new Date(estimatedTimestamp);
  if (!Number.isFinite(estimatedDate.getTime()) || estimatedDate > now) {
    return { status: "unavailable", reason: "outside_dataset_range" };
  }

  const ageDays = Math.max(0, Math.floor((now.getTime() - estimatedDate.getTime()) / 86_400_000));
  let estimatedAgeMonths = Math.max(0, (now.getUTCFullYear() - estimatedDate.getUTCFullYear()) * 12 + now.getUTCMonth() - estimatedDate.getUTCMonth());
  while (estimatedAgeMonths > 0 && estimatedTimestamp > subtractCalendarMonths(now, estimatedAgeMonths).getTime()) estimatedAgeMonths--;
  while (estimatedTimestamp <= subtractCalendarMonths(now, estimatedAgeMonths + 1).getTime()) estimatedAgeMonths++;
  const minimumEligibleDate = subtractCalendarMonths(now, 3);
  return {
    status: "estimated",
    source: "telegram_user_id_interpolation",
    estimatedRegistrationDate: estimatedDate.toISOString(),
    estimatedAgeDays: ageDays,
    estimatedAgeMonths,
    eligibleByEstimate: estimatedDate <= minimumEligibleDate,
    confidence: "low",
    uncertainty: "not_calibrated",
    anchorCount: points.length,
  };
}

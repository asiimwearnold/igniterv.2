import { readJson, updateJson } from "./json-db";
import type { Review, ReviewTargetType } from "./types";

const FILE = "reviews.json";

type ReviewsFile = { reviews: Review[] };
const empty = (): ReviewsFile => ({ reviews: [] });

export type ReviewSummary = { average: number; count: number };

export function summaryKey(targetType: ReviewTargetType, targetId: string) {
  return `${targetType}:${targetId}`;
}

export async function getReviews(filter?: {
  targetType?: ReviewTargetType;
  targetId?: string;
}): Promise<Review[]> {
  const data = await readJson(FILE, empty);
  return [...data.reviews]
    .filter(
      (r) =>
        (!filter?.targetType || r.targetType === filter.targetType) &&
        (!filter?.targetId || r.targetId === filter.targetId),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getReviewSummaries(): Promise<
  Record<string, ReviewSummary>
> {
  const reviews = await getReviews();
  const sums = new Map<string, { total: number; count: number }>();
  for (const review of reviews) {
    const key = summaryKey(review.targetType, review.targetId);
    const current = sums.get(key) ?? { total: 0, count: 0 };
    current.total += review.rating;
    current.count += 1;
    sums.set(key, current);
  }
  const result: Record<string, ReviewSummary> = {};
  for (const [key, value] of sums) {
    result[key] = {
      average: Math.round((value.total / value.count) * 10) / 10,
      count: value.count,
    };
  }
  return result;
}

/** One review per customer per target: re-submitting updates the existing review. */
export async function upsertReview(input: {
  targetType: ReviewTargetType;
  targetId: string;
  customerId: string;
  customerName: string;
  rating: number;
  title?: string;
  body: string;
}): Promise<Review> {
  const now = new Date().toISOString();
  let saved: Review | null = null;
  await updateJson(FILE, empty, (data) => {
    const idx = data.reviews.findIndex(
      (r) =>
        r.customerId === input.customerId &&
        r.targetType === input.targetType &&
        r.targetId === input.targetId,
    );
    if (idx >= 0) {
      saved = {
        ...data.reviews[idx],
        rating: input.rating,
        title: input.title,
        body: input.body,
        customerName: input.customerName,
        updatedAt: now,
      };
      const reviews = [...data.reviews];
      reviews[idx] = saved;
      return { reviews };
    }
    saved = {
      id: crypto.randomUUID(),
      targetType: input.targetType,
      targetId: input.targetId,
      customerId: input.customerId,
      customerName: input.customerName,
      rating: input.rating,
      title: input.title,
      body: input.body,
      createdAt: now,
      updatedAt: now,
    };
    return { reviews: [...data.reviews, saved] };
  });
  return saved as unknown as Review;
}

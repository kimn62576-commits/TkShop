import { prisma } from "./prisma";
import { NEWS_ARTICLES, NewsArticle } from "@/data/newsArticles";

export interface PublicNewsArticle extends NewsArticle {
  id?: string;
  isPublished?: boolean;
  publishedAtIso?: string;
}

function parseDisplayDate(dateStr: string): Date {
  const parts = dateStr.split("/");
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts.map((x) => parseInt(x, 10));
    if (dd && mm && yyyy) {
      return new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
    }
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

function getCategoryColor(category: string): string {
  switch (category) {
    case "CHO NGƯỜI MỚI":
      return "sky";
    case "LẬP TRÌNH LUAU":
      return "emerald";
    case "KIẾN THỨC NỀN TẢNG":
      return "amber";
    case "HƯỚNG DẪN DỊCH VỤ":
      return "rose";
    case "CHANGELOG":
      return "indigo";
    default:
      return "sky";
  }
}

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

let seedPromise: Promise<void> | null = null;

export async function ensureSeedNewsArticles(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const count = await prisma.newsArticle.count();
      if (count > 0) return;

      await prisma.newsArticle.createMany({
        data: NEWS_ARTICLES.map((art) => ({
          slug: art.slug,
          title: art.title,
          summary: art.summary,
          category: art.category,
          readTime: art.readTime,
          authorName: art.author.name,
          authorRole: art.author.role,
          authorAvatar: art.author.avatar,
          imageUrl: art.imageUrl,
          tags: JSON.stringify(art.tags || []),
          contentJson: JSON.stringify(art.content),
          featured: Boolean(art.featured),
          isPublished: true,
          publishedAt: parseDisplayDate(art.publishedAt),
        })),
        skipDuplicates: true,
      });
    } catch (err) {
      console.warn("[NewsService] Seed skipped:", err);
    }
  })();
  try {
    await seedPromise;
  } finally {
    seedPromise = null;
  }
}

function mapDbArticle(row: any): PublicNewsArticle {
  const parsedContent = parseJsonSafe<NewsArticle["content"]>(row.contentJson, {
    intro: row.summary || "",
    sections: [
      {
        heading: "Nội dung chi tiết",
        body: String(row.contentJson || "")
          .split(/\n{2,}/)
          .filter(Boolean),
      },
    ],
    conclusion: "",
  });

  const parsedTags = parseJsonSafe<string[]>(row.tags, []);
  const pubDate = row.publishedAt ? new Date(row.publishedAt) : new Date(row.createdAt);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    category: (row.category || "THÔNG BÁO") as any,
    categoryColor: getCategoryColor(row.category),
    readTime: row.readTime || "3 phút đọc",
    publishedAt: formatDisplayDate(pubDate),
    publishedAtIso: pubDate.toISOString(),
    author: {
      name: row.authorName || "TKSHOP Team",
      role: row.authorRole || "Ban Quản Trị @ TKSHOP.VN",
      avatar:
        row.authorAvatar && !row.authorAvatar.includes("tkshop-logo-animated")
          ? row.authorAvatar
          : "/tkshop-logo.png",
    },
    imageUrl: row.imageUrl || "/news/studio-beginner.jpg",
    tags: Array.isArray(parsedTags) ? parsedTags : [],
    featured: Boolean(row.featured),
    isPublished: Boolean(row.isPublished),
    content: parsedContent,
  };
}

export async function getPublishedNewsArticles(): Promise<PublicNewsArticle[]> {
  try {
    await ensureSeedNewsArticles();
    const rows = await prisma.newsArticle.findMany({
      where: { isPublished: true },
      orderBy: [{ featured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
    });
    if (rows.length > 0) {
      return rows.map(mapDbArticle);
    }
  } catch (err) {
    console.warn("[NewsService] Fallback to static articles:", err);
  }
  return NEWS_ARTICLES;
}

export async function getPublishedNewsArticleBySlug(
  slug: string
): Promise<PublicNewsArticle | null> {
  try {
    await ensureSeedNewsArticles();
    const row = await prisma.newsArticle.findUnique({ where: { slug } });
    if (row && row.isPublished) {
      return mapDbArticle(row);
    }
  } catch {
    // fallback below
  }
  return NEWS_ARTICLES.find((a) => a.slug === slug) || null;
}

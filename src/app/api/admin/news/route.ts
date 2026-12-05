import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminSession } from "@/lib/admin-security";
import { recordAdminLog } from "@/lib/admin-logger";
import { ensureSeedNewsArticles } from "@/lib/news-service";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

function buildContentJsonFromInput(body: any): string {
  if (typeof body?.contentJson === "string" && body.contentJson.trim().startsWith("{")) {
    return body.contentJson;
  }
  const rawBody = String(body?.bodyText || body?.content || "").trim();
  const paragraphs = rawBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return JSON.stringify({
    intro: String(body?.summary || "").trim(),
    sections: [
      {
        heading: String(body?.sectionHeading || "Thông tin chi tiết & Cập nhật").trim(),
        body: paragraphs.length > 0 ? paragraphs : [String(body?.summary || "").trim()],
      },
    ],
    conclusion: String(body?.conclusion || "Cảm ơn bạn đã đồng hành cùng cộng đồng TKSHOP.VN!").trim(),
  });
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  await ensureSeedNewsArticles();
  const articles = await prisma.newsArticle.findMany({
    orderBy: [{ featured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ articles });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const title = String(body?.title || "").trim();
    const summary = String(body?.summary || "").trim();
    if (title.length < 4 || summary.length < 10) {
      return NextResponse.json(
        { error: "Tiêu đề tối thiểu 4 ký tự và tóm tắt tối thiểu 10 ký tự." },
        { status: 400 }
      );
    }

    let slug = slugify(String(body?.slug || title));
    if (!slug) slug = `news-${Date.now()}`;
    const existing = await prisma.newsArticle.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const tagsArray = Array.isArray(body?.tags)
      ? body.tags.map((t: any) => String(t).trim()).filter(Boolean)
      : String(body?.tags || "")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);

    const article = await prisma.newsArticle.create({
      data: {
        slug,
        title,
        summary,
        category: String(body?.category || "THÔNG BÁO").trim().toUpperCase(),
        readTime: String(body?.readTime || "3 phút đọc").trim(),
        authorName: String(body?.authorName || auth.session.displayName || "TKSHOP Team").trim(),
        authorRole: String(body?.authorRole || "Ban Quản Trị @ TKSHOP.VN").trim(),
        imageUrl: String(body?.imageUrl || "/news/studio-beginner.jpg").trim(),
        tags: JSON.stringify(tagsArray),
        contentJson: buildContentJsonFromInput(body),
        featured: Boolean(body?.featured),
        isPublished: body?.isPublished !== undefined ? Boolean(body.isPublished) : true,
      },
    });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "CREATE_NEWS",
      targetType: "SETTING",
      targetId: article.id,
      details: { slug: article.slug, title: article.title },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    revalidatePath("/news");
    return NextResponse.json({ success: true, article });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi tạo bài viết" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID bài viết" }, { status: 400 });
    }

    const tagsArray = Array.isArray(body?.tags)
      ? body.tags.map((t: any) => String(t).trim()).filter(Boolean)
      : typeof body?.tags === "string"
        ? body.tags.split(",").map((t: string) => t.trim()).filter(Boolean)
        : undefined;

    const article = await prisma.newsArticle.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: String(body.title).trim() }),
        ...(body.summary !== undefined && { summary: String(body.summary).trim() }),
        ...(body.category !== undefined && {
          category: String(body.category).trim().toUpperCase(),
        }),
        ...(body.readTime !== undefined && { readTime: String(body.readTime).trim() }),
        ...(body.imageUrl !== undefined && { imageUrl: String(body.imageUrl).trim() }),
        ...(tagsArray !== undefined && { tags: JSON.stringify(tagsArray) }),
        ...((body.bodyText !== undefined || body.content !== undefined || body.contentJson !== undefined) && {
          contentJson: buildContentJsonFromInput(body),
        }),
        ...(body.featured !== undefined && { featured: Boolean(body.featured) }),
        ...(body.isPublished !== undefined && { isPublished: Boolean(body.isPublished) }),
      },
    });

    await recordAdminLog({
      adminId: auth.session.id,
      action: "UPDATE_NEWS",
      targetType: "SETTING",
      targetId: article.id,
      details: { slug: article.slug, isPublished: article.isPublished },
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    revalidatePath("/news");
    revalidatePath(`/news/${article.slug}`);
    return NextResponse.json({ success: true, article });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi cập nhật bài viết" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID bài viết" }, { status: 400 });
    }

    await prisma.newsArticle.delete({ where: { id } });
    await recordAdminLog({
      adminId: auth.session.id,
      action: "DELETE_NEWS",
      targetType: "SETTING",
      targetId: id,
      details: {},
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    revalidatePath("/");
    revalidatePath("/news");
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Lỗi xóa bài viết" }, { status: 500 });
  }
}

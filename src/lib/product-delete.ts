import { revalidatePath } from "next/cache";
import { prisma } from "./prisma";
import { makeInstallVideoKey } from "./install-video-service";

export interface DeletedProductSummary {
  id: string;
  title: string;
  slug: string;
  sellerId: string | null;
}

/**
 * Xóa vĩnh viễn sản phẩm và toàn bộ dữ liệu liên kết (kể cả OrderItem / ProductLicense)
 * thay vì chỉ chuyển trạng thái sang ARCHIVED.
 */
export async function deleteProductPermanently(
  productId: string
): Promise<DeletedProductSummary | null> {
  const existing = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, title: true, slug: true, sellerId: true },
  });

  if (!existing) {
    return null;
  }

  await prisma.$transaction(async (tx) => {
    await tx.productLicense.deleteMany({ where: { productId } });
    await tx.orderItem.deleteMany({ where: { productId } });
    await tx.productBundleItem.deleteMany({ where: { productId } });
    await tx.review.deleteMany({ where: { productId } });
    await tx.wishlist.deleteMany({ where: { productId } });
    await tx.productQuestion.deleteMany({ where: { productId } });
    await tx.downloadLog.deleteMany({ where: { productId } });
    await tx.productImage.deleteMany({ where: { productId } });
    await tx.productFile.deleteMany({ where: { productId } });
    await tx.productVersion.deleteMany({ where: { productId } });
    await tx.productTag.deleteMany({ where: { productId } });
    await tx.websiteSetting.deleteMany({
      where: { key: makeInstallVideoKey(productId) },
    });
    await tx.product.delete({ where: { id: productId } });
  });

  try {
    revalidatePath("/");
    revalidatePath("/marketplace");
  } catch {
    // ignore revalidation errors in non-request contexts
  }

  return existing;
}

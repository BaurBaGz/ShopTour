import { pageMeta } from "@/lib/seo";
import { StorePromotions } from "@/components/promotions/promotion-list";
import { getStorePromotions } from "@/lib/data/promotions";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordRecent } from "@/components/account/record-recent";
import { TrackView } from "@/components/analytics/track-view";
import { BackLink } from "@/components/ui/back-link";
import { DistanceFromMe } from "@/components/catalog/distance-from-me";
import { ProductCard } from "@/components/catalog/product-card";
import { ProductPurchase } from "@/components/catalog/product-purchase";
import { ProductReviews } from "@/components/reviews/product-reviews";
import { RatingBadge } from "@/components/reviews/stars";
import { StoreTrustLine } from "@/components/reviews/store-trust";
import { getMyReview, getProductPopularity, getProductReviews, getReviewStats, getStoreReviews, getStoreTrust } from "@/lib/data/reviews";
import { ShowOnMapLink } from "@/components/store/show-on-map-link";
import { StoreAvatar } from "@/components/store/store-avatar";
import { AUDIENCE_COLOR, AUDIENCE_SECTION } from "@/lib/audience";
import { getT } from "@/lib/i18n/server";
import { isForRent, isForSale, rentPrice } from "@/lib/rental";
import { getSessionUser } from "@/lib/auth/session";
import { getProductById, getProducts, getSimilarProducts } from "@/lib/data/catalog";
import { formatPrice } from "@/lib/utils/format";
import { buildInstagramUrl } from "@/lib/utils/instagram";
import { formatDiscountDeadline, getAvailableSizes, getDiscountPercent } from "@/lib/utils/product";

type ProductPageProps = {
  params: Promise<{ id: string }>;
  /** reserve — вернулись после входа: сразу открыть бронь (значение — размер или «1») */
  searchParams: Promise<{ reserve?: string; fit?: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const product = await getProductById(id);

  const t = await getT();
  if (!product) {
    return { title: t.productPage.metaNotFound };
  }

  const where = product.stores ? t.productPage.metaWhere(product.stores.name, product.stores.city) : "";
  return pageMeta({
    title: `${product.name} — ShopTour`,
    // Цена и магазин — первым делом: это видно в карточке ссылки
    description: `${formatPrice(product.price)}${where}. ${product.description?.slice(0, 160) ?? t.productPage.metaDefault}`,
    path: `/products/${product.id}`,
    image: `/og/product/${product.id}`,
  });
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  const store = product.stores;
  const [mainImage, ...extraImages] = product.images ?? [];

  const moreFromStore = store
    ? (await getProducts({ storeId: store.id, limit: 5 }))
        .filter((p) => p.id !== product.id)
        .slice(0, 4)
    : [];

  const contactPhone = store?.whatsapp ?? store?.phone ?? null;

  // Бронь — только для вошедших; имя и телефон подставляем из аккаунта
  const user = await getSessionUser();
  const meta = user?.user_metadata ?? {};
  const viewer = user
    ? {
        name: [meta.name, meta.full_name].find((v): v is string => typeof v === "string" && v.trim() !== "") ?? "",
        phone: typeof meta.contact_phone === "string" ? meta.contact_phone : "",
      }
    : null;
  const query = await searchParams;
  const reserveOnOpen = query.reserve?.slice(0, 20) ?? null;
  const discount = getDiscountPercent(product);
  const t = await getT();
  const soldOut = !product.in_stock || (product.sizes.length > 0 && getAvailableSizes(product).length === 0);
  const [promotions, stats, productReviews, storeReviews, trust, popularity, mine, similar] = await Promise.all([
    store ? getStorePromotions(store.id) : [],
    store ? getReviewStats(store.id, product.id) : null,
    getProductReviews(product.id, 100),
    store ? getStoreReviews(store.id, 100) : [],
    store ? getStoreTrust(store.id) : null,
    getProductPopularity(product.id),
    user ? getMyReview(user.id, product.id) : null,
    getSimilarProducts(product),
  ]);
  // Интерес к вещи — только когда цифры заметные, иначе «1 раз» скорее отпугивает
  const popular = [
    popularity.reservations >= 2 ? t.reviews.reservedWeek(popularity.reservations) : null,
    popularity.viewers >= 10 ? t.reviews.viewedWeek(popularity.viewers) : null,
  ].filter((line): line is string => line !== null);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <TrackView type="product_view" productId={product.id} />
      <RecordRecent productId={product.id} />
      <BackLink fallbackHref="/catalog" />

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="flex flex-col gap-4">
          <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-stone-100">
            {mainImage ? (
              <Image
                src={mainImage}
                alt={product.name}
                fill
                priority
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-stone-500">
                {t.product.noPhoto}
              </div>
            )}
          </div>

          {extraImages.length > 0 && (
            <div className="grid grid-cols-3 gap-4">
              {extraImages.map((src, index) => (
                <div
                  key={src}
                  className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-stone-100"
                >
                  <Image
                    src={src}
                    alt={t.productPage.photoAlt(product.name, index + 2)}
                    fill
                    className="object-cover"
                    sizes="(max-width: 1024px) 33vw, 16vw"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {product.categories && (
                <Link
                  href={`/catalog?category=${product.categories.id}`}
                  className="inline-block rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-200"
                >
                  {product.categories.name}
                </Link>
              )}
              {/* Для кого: унисекс поясняем, чтобы женская модель на фото не сбивала мужчин */}
              <Link
                href={`/catalog?for=${AUDIENCE_SECTION[product.audience] ?? "all"}`}
                className={`inline-block rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold transition hover:bg-stone-200 ${AUDIENCE_COLOR[product.audience]}`}
              >
                {t.audience[product.audience].label}
              </Link>
              <span className="text-xs text-stone-500">{t.audience[product.audience].hint}</span>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              {product.name}
            </h1>
            {stats && stats.productAvg !== null && (
              <a href="#reviews" className="mt-2 inline-block hover:opacity-80">
                <RatingBadge
                  avg={stats.productAvg}
                  countLabel={t.reviews.count(stats.productCount)}
                  starsLabel={t.reviews.stars(Math.round(stats.productAvg))}
                  note={stats.productOnlyExamples ? t.example.ratings : null}
                />
              </a>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p
                className={
                  discount
                    ? "text-2xl font-bold text-rose-600"
                    : "text-2xl font-bold text-stone-900"
                }
              >
                {isForSale(product) ? formatPrice(product.price) : t.rent.perDay(formatPrice(rentPrice(product)))}
              </p>
              {isForRent(product) && (
                <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">{t.rent.badge}</span>
              )}
              {discount && product.old_price && (
                <>
                  <p className="text-lg text-stone-500 line-through">
                    {formatPrice(product.old_price)}
                  </p>
                  <span className="rounded-full bg-rose-600 px-2.5 py-1 text-xs font-bold text-white">
                    −{discount}%
                  </span>
                </>
              )}
              <span
                className={
                  product.in_stock
                    ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
                    : "rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-500"
                }
              >
                {product.in_stock ? t.purchase.inStock : t.product.outOfStock}
              </span>
            </div>
            {discount && product.old_price && (
              <p className="mt-1 text-sm text-rose-700">
                {t.productPage.saving(formatPrice(product.old_price - product.price))}
                {formatDiscountDeadline(product, t) ? ` · ${formatDiscountDeadline(product, t)}` : ""}
              </p>
            )}
          </div>

          {product.is_example && (
            <p className="-mt-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
              <span className="mr-2 rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold">{t.example.badge}</span>
              {t.example.notice}
            </p>
          )}

          {popular.length > 0 && (
            <p className="-mt-2 text-sm font-medium text-orange-700">🔥 {popular.join(" · ")}</p>
          )}

          <StorePromotions promotions={promotions} />

          {/* Прокат: цена за сутки, условия, залог; при «и то, и другое» — пояснение про продажу новой вещи */}
          {isForRent(product) && (
            <section className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4 text-sm">
              <p className="font-semibold text-stone-900">{t.rent.section}</p>
              <dl className="mt-2 grid gap-1.5 text-stone-700">
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-stone-500">{t.rent.priceDay}:</dt>
                  <dd className="font-semibold text-stone-900">{t.rent.perDay(formatPrice(rentPrice(product)))}</dd>
                </div>
                {product.rent_terms && (
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-stone-500">{t.rent.terms}:</dt>
                    <dd>{product.rent_terms}</dd>
                  </div>
                )}
                <div className="flex flex-wrap gap-x-2">
                  <dt className="text-stone-500">{t.rent.deposit}:</dt>
                  <dd>{product.rent_deposit || t.rent.noDeposit}</dd>
                </div>
              </dl>
              {isForSale(product) && <p className="mt-2 text-xs text-stone-500">{t.rent.buyNote}</p>}
              <p className="mt-2 text-xs text-stone-500">{t.rent.fittingNote}</p>
            </section>
          )}

          <ProductPurchase
            product={product}
            contactPhone={contactPhone}
            shareText={t.productPage.shareText(
              product.name,
              isForSale(product) ? formatPrice(product.price) : t.rent.perDay(formatPrice(rentPrice(product))),
              store?.name ?? "ShopTour",
            )}
            viewer={viewer}
            reserveOnOpen={reserveOnOpen}
            fitOnOpen={query.fit === "1"}
          />

          {product.description && (
            <div>
              <h2 className="mb-2 text-sm font-medium text-stone-500">{t.productPage.description}</h2>
              <p className="whitespace-pre-line leading-relaxed text-stone-700">
                {product.description}
              </p>
            </div>
          )}

          {store && (
            <section className="rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6">
              <div className="flex items-center gap-4">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-stone-100">
                  <StoreAvatar store={store} sizes="56px" textClassName="text-2xl" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-stone-500">{t.productPage.soldBy}</p>
                  <Link
                    href={`/stores/${store.id}`}
                    className="font-semibold text-stone-900 transition hover:text-rose-600"
                  >
                    {store.name}
                  </Link>
                  <ShowOnMapLink
                    storeId={store.id}
                    productId={product.id}
                    className="text-sm text-stone-500 hover:text-rose-600"
                  >
                    {store.city}, {store.address}
                  </ShowOnMapLink>
                  <DistanceFromMe store={store} className="mt-0.5" />
                </div>
              </div>

              {stats && <StoreTrustLine stats={stats} trust={trust} t={t} reviewsHref="#reviews" className="mt-4" />}

              <div className="mt-5 flex flex-wrap gap-3 text-sm">
                {store.phone && (
                  <a
                    href={`tel:${store.phone.replace(/\s/g, "")}`}
                    className="inline-flex min-h-11 items-center rounded-full px-4 py-2.5 font-medium text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50"
                  >
                    {store.phone}
                  </a>
                )}
                {store.instagram && (
                  <a
                    href={buildInstagramUrl(store.instagram)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-full px-4 py-2.5 font-medium text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50"
                  >
                    Instagram
                  </a>
                )}
              </div>

              <Link
                href={`/stores/${store.id}`}
                className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-rose-600 hover:text-rose-700"
              >
                {t.productPage.allStoreProducts}
              </Link>
            </section>
          )}
        </div>
      </div>

      {/* Вещи нет — сразу предлагаем похожие, чтобы покупатель не ушёл ни с чем */}
      {soldOut && similar.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight text-stone-900">{t.productPage.similarSoldOut}</h2>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {similar.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {store && stats && (
        <ProductReviews
          productId={product.id}
          storeId={store.id}
          stats={stats}
          productReviews={productReviews}
          storeReviews={storeReviews}
          viewer={viewer ? { name: viewer.name, mine } : null}
        />
      )}

      {store && moreFromStore.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight text-stone-900">
            {t.productPage.otherProducts(store.name)}
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {moreFromStore.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {!soldOut && similar.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight text-stone-900">{t.productPage.similarTitle}</h2>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {similar.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

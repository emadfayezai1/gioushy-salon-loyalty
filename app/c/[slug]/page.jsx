import ShopView from "./shop-view";

export default async function ShopPage({ params }) {
  const resolved = await params;
  const slug = String((resolved && resolved.slug) || "");
  return <ShopView slug={slug} />;
}

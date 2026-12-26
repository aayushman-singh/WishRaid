import { giftName } from "./public/products.js";
import { check, preview, productKey } from "./preview.js";
import { requestConfirmation } from "./gifting.js";
import { indiaDate } from "./public/dates.js";
import { canVisit } from "./calendar.js";

export function prices(db, calendar, people) {
  const get = db.prepare("SELECT id,body FROM events WHERE id=?");
  function active(e, g) {
    return e.date >= indiaDate() && !g.archived && !g.purchased && !g.upi;
  }
  async function refresh(row, e, g, fetchProduct = preview) {
    check(active(e, g), "This gift is closed for price changes.");
    let product;
    try {
      product = await fetchProduct(g.link);
      check(
        productKey(product.link) === productKey(g.link),
        "The shop changed the product link.",
      );
    } catch (error) {
      console.error(
        "Shop check failed",
        { event: e.id, gift: g.id, site: new URL(g.link).hostname },
        error.stack,
      );
      if (get.get(e.id).body === row.body) {
        if (!g.shopError) e.shopRevision = (e.shopRevision ?? 0) + 1;
        g.shopError = true;
        row.body = calendar.write(e);
      }
      throw Object.assign(
        Error(
          "The shop check failed. Check the price again before you commit.",
        ),
        { status: 400, refresh: true },
      );
    }
    check(
      get.get(e.id).body === row.body,
      "This list changed during the price check. Refresh and try again.",
    );
    check(active(e, g), "This event ended during the price check.");
    const changed = product.price !== g.price;
    const stockChanged = !!product.outOfStock !== !!g.outOfStock;
    const oldPrice = g.price;
    if (changed || stockChanged || g.shopError)
      e.shopRevision = (e.shopRevision ?? 0) + 1;
    if (changed) g.wasPrice = oldPrice;
    if ((changed || (stockChanged && product.outOfStock)) && g.team.length)
      requestConfirmation(g);
    Object.assign(g, product, { checkedAt: Date.now() });
    delete g.shopError;
    calendar.atomic(() => {
      row.body = calendar.write(e);
      if (!changed && !stockChanged) return;
      const message =
        (changed
          ? "Price changed from ₹" + oldPrice + " to ₹" + g.price + ". "
          : "") +
        (g.outOfStock
          ? "The shop reports no stock."
          : stockChanged
            ? "The shop has stock again."
            : "");
      const recipients = new Set([
        e.owner,
        g.solo,
        ...g.team.map((p) => p.name),
        ...(g.renewals ?? []).map((p) => p.name),
      ]);
      for (const name of recipients) {
        if (!name || !canVisit(e, name)) continue;
        const renew = g.renewals?.some((p) => p.name === name);
        people.notify(name, {
          event: e.id,
          title: e.title,
          gift: g.id,
          text:
            giftName(g.title) +
            " · " +
            message +
            (renew ? " Confirm your pledge again before it counts." : ""),
        });
      }
    });
    return changed;
  }

  async function checkDue() {
    const products = new Map();
    function offer(link) {
      if (!products.has(link)) products.set(link, preview(link));
      return products.get(link);
    }
    for (const { id } of db.prepare("SELECT id FROM events").all()) {
      const row = get.get(id);
      const e = calendar.read(row);
      for (const g of e.gifts) {
        if (
          !active(e, g) ||
          (g.checkedAt && Date.now() - g.checkedAt < 86400000)
        )
          continue;
        try {
          await refresh(row, e, g, offer);
        } catch (error) {
          console.error(
            "Scheduled price check failed",
            { event: e.id, gift: g.id },
            error.stack,
          );
          if (get.get(e.id).body !== row.body) break;
        }
      }
    }
  }
  return { refresh, checkDue };
}

import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const ready = extract(({ document }) => {
  const forms = document.querySelectorAll("main [data-op=add]");
  if (document.querySelector("main .tabs")) {
    return (
      forms.length === 0 &&
      !!document.querySelector(".eventlink") &&
      !!document.querySelector(".camp .next")
    );
  }
  return (
    !document.querySelector("main .eventtitle") ||
    (forms.length === 1 &&
      !!forms[0].querySelector("textarea[name=link]") &&
      !!forms[0].querySelector("button"))
  );
});
export const eventNavigation = always(() => ready.current);

const links = extract(({ document }) =>
  Array.from(
    document.querySelectorAll(
      'main .eventlink, main .camp a.next, nav a[href="/"]',
    ),
  ).map((el) => {
    const rect = el.getBoundingClientRect();
    return {
      Click: {
        fingerprint: getFingerprint(el),
        point: {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        },
      },
    };
  }),
);
export const switchList = actions(() =>
  links.current.length ? links.current : ["Wait"],
);

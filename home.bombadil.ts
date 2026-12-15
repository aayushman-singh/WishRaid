import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const ready = extract(({ document }) => {
  const forms = document.querySelectorAll("main [data-op=add]");
  return (
    !document.querySelector("main .tabs, main .eventtitle") ||
    (forms.length === 1 &&
      !!forms[0].querySelector("textarea[name=link]") &&
      !!forms[0].querySelector("button"))
  );
});
export const canAdd = always(() => ready.current);

const links = extract(({ document }) =>
  Array.from(document.querySelectorAll('main .addwish a, nav a[href="/"]')).map(
    (el) => {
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
    },
  ),
);
export const switchList = actions(() =>
  links.current.length ? links.current : ["Wait"],
);

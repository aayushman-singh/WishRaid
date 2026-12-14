import { always } from "@antithesishq/bombadil";
import { extract } from "@antithesishq/bombadil/browser";
export {
  clicks,
  waitOnce,
} from "@antithesishq/bombadil/browser/defaults/actions";
const dialogCount = extract(
  (s) => s.document.querySelectorAll("dialog[open]").length,
);
export const oneDialog = always(() => dialogCount.current <= 1);

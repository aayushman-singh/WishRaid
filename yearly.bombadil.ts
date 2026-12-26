import { always } from "@antithesishq/bombadil";
import {
  actions,
  extract,
  getFingerprint,
} from "@antithesishq/bombadil/browser";

const valid = extract(({ document }) => {
  const form = document.querySelector(".create");
  if (!form) return true;
  const repeat = form.querySelector<HTMLSelectElement>("[name=repeat]");
  const preset = form.querySelector(".preset-summary:not([hidden]) strong");
  return (
    !!repeat &&
    !Array.from(document.querySelectorAll(".past .eventlink")).some((el) =>
      el.textContent.includes(" · Yearly · "),
    ) &&
    (!preset ||
      repeat.value ===
        (["My birthday", "Anniversary"].includes(preset.textContent)
          ? "yearly"
          : "once"))
  );
});
export const correctRepeat = always(() => valid.current);

const links = extract(({ document }) =>
  document.querySelector("main[aria-busy]")
    ? []
    : Array.from(
        document.querySelectorAll(
          ".presets:not([hidden]) button, .preset-summary:not([hidden]) button",
        ),
      )
        .filter(
          (el) =>
            el.getBoundingClientRect().top >= 0 &&
            el.getBoundingClientRect().left >= 0 &&
            el.getBoundingClientRect().height > 0 &&
            el.getBoundingClientRect().bottom < 920,
        )
        .map((el) => {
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
export const selectPreset = actions(() =>
  links.current.length ? links.current : ["Wait"],
);

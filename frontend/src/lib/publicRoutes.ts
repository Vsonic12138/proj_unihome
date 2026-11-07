// Temporarily hidden entry points. Keep CMS records so they can be restored.
const hiddenPaths = new Set([
  "/developers",
  "/case-studies",
  "/case-studies/co-research",
]);

export function isHiddenPublicRoute(href: string): boolean {
  let pathname = href.split(/[?#]/, 1)[0];
  if (/^https?:\/\//i.test(href)) {
    let url: URL;
    try {
      url = new URL(href);
    } catch {
      return false;
    }
    if (!["unitc.cn", "www.unitc.cn"].includes(url.hostname)) return false;
    pathname = url.pathname;
  }
  pathname = `/${pathname.replace(/^\/+/, "")}`;
  pathname = pathname.replace(/^\/(zh|en|ja)(?=\/|$)/, "");
  return hiddenPaths.has(pathname.replace(/\/+$/, ""));
}

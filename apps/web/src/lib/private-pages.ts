const pages = ["dashboard", "farms", "profile", "finance", "expenses", "planning", "admin/diagnosis-reviews"];

export function privatePage(path: string) {
  return pages.some(page => path === "/" + page || path.startsWith("/" + page + "/"));
}

export function afterLogin(next: string | null) {
  return next && (pages.includes(next) || next === "marketplace" || next === "crop-protection") ? "/" + next : "/farms";
}

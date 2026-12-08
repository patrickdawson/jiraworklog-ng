import type { NavigateFunction } from "react-router";

/**
 * Goes to an in-app route through a real link click, so page guards (unsaved
 * settings) can intercept it in the capture phase. If none does, pushes the
 * route here. A guard that lets the user leave navigates to the link's hash
 * itself, so anything the target needs must be in the path or query.
 */
export function guardedNavigate(navigate: NavigateFunction, path: string): void {
  const link = document.createElement("a");
  link.href = `#${path}`;
  link.hidden = true;
  link.addEventListener("click", (e) => {
    e.preventDefault();
    void navigate(path);
  });
  document.body.appendChild(link);
  link.click();
  link.remove();
}

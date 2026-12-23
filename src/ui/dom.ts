/** index.html にある要素を取得する。 */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`#${id} がありません`)
  return element as T
}

/** Nome e ano da edição, sem repetir o ano quando o nome já termina com ele. */
export function editionTitle(name: string, year: number): string {
  return name.trim().endsWith(String(year)) ? name : `${name} ${year}`;
}

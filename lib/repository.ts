/** Only return slugs safe to put verbatim in shell commands, YAML and Markdown. */
export function repositorySlug(input: string): string {
  const value = input.trim();
  const url = /^https:\/\/github\.com\//i;
  const slug = url.test(value)
    ? value
        .replace(url, "")
        .replace(/\/$/, "")
        .replace(/\.git$/i, "")
    : value;
  // Mirror the scanner's character set, excluding option-like owners and dot paths.
  if (!/^[a-z0-9_.][a-z0-9_.-]*\/[a-z0-9_.-]+$/i.test(slug)) return "";
  return slug.split("/").some((part) => part === "." || part === "..")
    ? ""
    : slug;
}

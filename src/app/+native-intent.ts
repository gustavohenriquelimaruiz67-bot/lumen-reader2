// Files opened with / shared to the app arrive as content:// or file:// URLs.
// They are not routes: open the home screen and let <IncomingFiles/> import them.
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (/^(content|file):/i.test(path)) return '/';
  return path;
}

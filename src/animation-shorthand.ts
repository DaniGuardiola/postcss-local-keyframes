export function parseAnimationName(statement: string): string | undefined {
  let remainder = statement;

  for (const time of statement.match(/[0-9.]+m?s/g) ?? []) {
    remainder = remainder.replace(time, "");
  }

  const others = [
    /(linear(\s|$)|ease(\s|$)|ease-in(\s|$)|ease-out(\s|$)|ease-in-out|cubic-bezier\(.*?\))/,
    /(infinite|\s[0-9]+(\s|$))/,
    /(normal|alternate|alternate-reverse|reverse)\s*/,
    /(running|paused)\s*/,
    /(none|forwards|backwards|both)\s*/,
  ];
  for (const pattern of others) {
    const match = statement.match(pattern);
    if (match) remainder = remainder.replace(match[0], "");
  }

  return remainder.split(" ").find((part) => part.trim());
}

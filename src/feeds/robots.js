// Reads and applies robots.txt (RFC 9309).

export function parseRobots(text) {
  const groups = [];
  let readingAgents = false;
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([\w-]+)\s*:\s*([^#]*)/.exec(line);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (key === 'user-agent') {
      if (!readingAgents) groups.push({ agents: [], rules: [] });
      groups.at(-1)?.agents.push(value.toLowerCase());
      readingAgents = true;
    } else if (key === 'allow' || key === 'disallow') {
      if (value) groups.at(-1)?.rules.push({ allow: key === 'allow', path: value });
      readingAgents = false;
    }
  }
  return groups;
}

// The longest matching rule wins, and "allow" wins a tie.
export function isAllowed(groups, agent, path) {
  const own = groups.filter((group) => group.agents.includes(agent));
  let used = own;
  if (used.length === 0) used = groups.filter((group) => group.agents.includes('*'));
  const matches = used
    .flatMap((group) => group.rules)
    .filter((rule) => {
      const pattern = rule.path
        .replace(/[.+?^{}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/\$(?!$)/g, '\\$');
      return new RegExp(`^${pattern}`).test(path);
    });
  matches.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return matches[0]?.allow ?? true;
}

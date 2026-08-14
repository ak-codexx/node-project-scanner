export function parseVersion(input) {
  const match = String(input).trim().match(/^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/);
  if (!match) return null;
  return {
    major: Number(match[1] || 0),
    minor: Number(match[2] || 0),
    patch: Number(match[3] || 0),
    prerelease: match[4] || '',
  };
}

export function compareVersions(a, b) {
  const av = parseVersion(a);
  const bv = parseVersion(b);
  if (!av || !bv) return String(a).localeCompare(String(b));
  if (av.major !== bv.major) return av.major - bv.major;
  if (av.minor !== bv.minor) return av.minor - bv.minor;
  if (av.patch !== bv.patch) return av.patch - bv.patch;
  if (av.prerelease && !bv.prerelease) return -1;
  if (!av.prerelease && bv.prerelease) return 1;
  return av.prerelease.localeCompare(bv.prerelease);
}

function isX(token) {
  return token == null || token === '*' || token === 'x' || token === 'X' || token === '';
}

function parseRange(range) {
  const raw = String(range).trim();
  const ors = raw.split('||').map((s) => s.trim()).filter(Boolean);
  return ors.map((or) => {
    const parts = or.split(/\s+/).filter(Boolean);
    const conds = [];
    for (const part of parts) {
      const m = part.match(/^(>=|<=|>|<|=|~|\^)?(v?)(\d+|x|X|\*)(?:\.(\d+|x|X|\*))?(?:\.(\d+|x|X|\*))?(.*)$/);
      if (!m) {
        conds.push({ op: '=', raw: part, always: false, never: true });
        continue;
      }
      let op = m[1] || '=';
      const major = m[3];
      const minor = m[4];
      const patch = m[5];
      const tail = m[6] || '';

      if (op === '~' && isX(minor)) op = '^';
      if (op === '^' && isX(minor)) op = '>=';
      if (op === '^' && isX(patch)) op = '~';

      if (isX(major)) {
        conds.push({ op: 'always', raw: part, always: true });
        continue;
      }

      conds.push({
        op,
        raw: part,
        major: Number(major),
        minor: isX(minor) ? null : Number(minor),
        patch: isX(patch) ? null : Number(patch),
        tail: tail.startsWith('-') ? tail : '',
        always: false,
      });
    }
    return conds;
  });
}

function satisfiesOr(version, or) {
  for (const cond of or) {
    if (cond.always) continue;
    if (cond.never) return false;
    const v = parseVersion(version);
    if (!v) return false;
    if (cond.tail && !version.includes(cond.tail)) return false;

    const maj = cond.major;
    const min = cond.minor;
    const pat = cond.patch;

    if (cond.op === '=') {
      if (v.major !== maj) return false;
      if (min == null) {
        // bare major or major.minor are x-ranges: 18 -> 18.x, 4.2 -> 4.2.x
      } else if (v.minor !== min) return false;
      else if (pat != null && v.patch !== pat) return false;
    } else if (cond.op === '>') {
      if (v.major < maj) return false;
      if (min != null && v.major === maj && v.minor <= min) return false;
      if (pat != null && v.major === maj && v.minor === min && v.patch <= pat) return false;
    } else if (cond.op === '>=') {
      if (v.major < maj) return false;
      if (min != null && v.major === maj && v.minor < min) return false;
      if (pat != null && v.major === maj && v.minor === min && v.patch < pat) return false;
    } else if (cond.op === '<') {
      if (v.major > maj) return false;
      if (min != null && v.major === maj && v.minor >= min) return false;
      if (pat != null && v.major === maj && v.minor === min && v.patch >= pat) return false;
    } else if (cond.op === '<=') {
      if (v.major > maj) return false;
      if (min != null && v.major === maj && v.minor > min) return false;
      if (pat != null && v.major === maj && v.minor === min && v.patch > pat) return false;
    } else if (cond.op === '^') {
      if (v.major < maj) return false;
      if (min != null && v.major === maj && v.minor < min) return false;
      if (pat != null && v.major === maj && v.minor === min && v.patch < pat) return false;
      if (min == null) {
        if (v.major !== maj) return false;
      } else if (v.major === maj) {
        // any >= (min,pat) within same major
      } else if (maj > 0) {
        return false;
      }
      // major 0 handling: caret ^0.2.3 allows 0.x within minor
      if (maj === 0 && min != null && v.major === 0 && v.minor !== min) return false;
    } else if (cond.op === '~') {
      if (v.major !== maj) return false;
      if (min != null && v.minor !== min) return false;
    }
  }
  return true;
}

export function satisfies(version, range) {
  if (range == null) return false;
  const raw = String(range).trim();
  if (raw === '' || raw === '*' || raw === 'latest' || /^[a-z]+[+:.]/.test(raw)) return true;
  const ors = parseRange(raw);
  return ors.some((or) => satisfiesOr(version, or));
}

export function isRegistryRange(range) {
  const raw = String(range).trim();
  if (raw === 'latest') return true;
  if (/^(file:|link:|workspace:|git\+|github:|npm:|http|https:|\.\/|\.\.\/)/.test(raw)) return false;
  if (raw.startsWith('/')) return false;
  return /^(v?\d|[*~^xX<>=])/.test(raw);
}

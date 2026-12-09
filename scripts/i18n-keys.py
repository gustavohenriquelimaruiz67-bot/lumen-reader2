#!/usr/bin/env python3
"""List i18n keys referenced in src/ and check them against the dictionaries.

Usage: python3 scripts/i18n-keys.py [--missing] [--unused]
A key reference is any string literal that looks like `area.name[.sub]`
for a known area; template-literal keys are expanded from the table below.
"""
import re, sys, pathlib, json

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'src'
AREAS = ['common','nav','home','library','bible','reader','personal','media','meetings','search','settings','misc','catalog','color','unit']
LIT = re.compile(r"""['"`]((?:%s)\.[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)['"`]""" % '|'.join(AREAS))
# storage keys that merely look like i18n keys
IGNORE = {'catalog.cache.v1', 'settings.v1'}
# keys built from template literals: `media.repeat.${x}` etc.
DYNAMIC = {
    'media.repeat.': ['off', 'all', 'one'],
    'library.source.': ['bundled', 'imported', 'remote'],
    'color.': ['yellow', 'green', 'blue', 'pink', 'orange', 'purple'],
}

def used_keys():
    keys = {}
    for p in ROOT.rglob('*.ts*'):
        if 'i18n/areas' in str(p):
            continue
        text = p.read_text(encoding='utf-8')
        for m in LIT.finditer(text):
            if m.group(1) in IGNORE:
                continue
            keys.setdefault(m.group(1), set()).add(str(p.relative_to(ROOT)))
        for prefix, subs in DYNAMIC.items():
            if '`' + prefix + '${' in text:
                for s in subs:
                    keys.setdefault(prefix + s, set()).add(str(p.relative_to(ROOT)))
    return keys

def dict_keys(lang):
    out = {}
    for p in (ROOT / 'i18n' / 'areas').glob('*.ts'):
        text = p.read_text(encoding='utf-8')
        m = re.search(r'export const %s\b[^=]*=\s*\{(.*?)\n\}\s*(?:as const)?;?' % lang, text, re.S)
        if not m:
            continue
        for k in re.finditer(r"^\s*'([^']+)'\s*:", m.group(1), re.M):
            out[k.group(1)] = p.name
    return out

if __name__ == '__main__':
    used = used_keys()
    pt, en = dict_keys('pt'), dict_keys('en')
    missing_pt = sorted(k for k in used if k not in pt)
    missing_en = sorted(k for k in used if k not in en)
    unused = sorted(k for k in pt if k not in used and not (k.endswith('.one') and k[:-4] in used))
    only_pt = sorted(k for k in pt if k not in en)
    only_en = sorted(k for k in en if k not in pt)
    if '--list' in sys.argv:
        print(json.dumps({k: sorted(v) for k, v in used.items()}, indent=1))
    print(f'used={len(used)} pt={len(pt)} en={len(en)}')
    print('missing pt:', len(missing_pt)); print('missing en:', len(missing_en))
    print('in pt not en:', only_pt); print('in en not pt:', only_en)
    if '--missing' in sys.argv:
        for k in missing_pt: print('  MISSING', k, sorted(used[k])[:2])
    if '--unused' in sys.argv:
        for k in unused: print('  UNUSED', k)
    sys.exit(1 if (missing_pt or missing_en or only_pt or only_en) else 0)

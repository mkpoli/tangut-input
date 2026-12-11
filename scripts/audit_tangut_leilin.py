# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Reproducible audit of the pinned 類林 CSV and LCDTT Jacques texts for character mismatches.

Checks three failure modes across the pinned Leilin CSV (tinbreaker/tangut-text), Unicode
TangutSources.txt (18.0.0), the Tangut rhyme dictionaries (LFW 1997 and LFW 2008), the shipped
CCAMC meanings, and the two Lausanne corpus files derived from Guillaume Jacques's editions
(`data/lcdtt/類林.txt` and `data/lcdtt/慈孝傳.txt`):

1. LFW 1997 vs LFW 2008 / Unicode TangutSources.txt conversion mismatches (e.g. L4456/4457,
   L1913/1914, L5995, L5996).
2. Rhyme + gloss and multi-rhyme numbering typos inside the Leilin table (e.g. L0021 for L0020,
   L0289 for L0298 on 03.17A.3, L2012 for L2016 on 03.29A.6).
3. Character-count parity between `data/lcdtt/類林.txt` and the pinned Leilin CSV, plus counts
   of affected characters in `data/lcdtt/慈孝傳.txt`.

    uv run scripts/audit_tangut_leilin.py
"""
import collections
import csv
import gzip
import hashlib
import io
import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEXTS = [{
    'name': 'Leilin table',
    'url': 'https://raw.githubusercontent.com/tinbreaker/tangut-text/820fe592c8c0b1512867c70e5c84395a042667f3/%E7%B1%BB%E6%9E%97_l%C3%A8i%20l%C3%ADn.csv',
    'sha256': '9e8b000467b62913809d23d6dd1bf321602897682f4844a4aef8eddd09880ed9',
}, {
    'name': 'rhyme dictionaries',
    'url': 'https://raw.githubusercontent.com/nkay0/Tangut-rhyme-dictionaries-data/6ce66747f760160d8b8ee1c23356573788b4c5a5/tangut%20rhyme%20dictionaries%20data.csv',
    'sha256': '84787642cc34ac347dd1a361584a5239bc63e1f4f32077f2d45809f70feeea7b',
}, {
    'name': 'Unicode TangutSources.txt',
    'url': 'https://www.unicode.org/Public/18.0.0/ucd/TangutSources.txt',
    'sha256': 'ae440bd9bba89b2610cfe6b498ac462d2763dd32bfead8ac30d32988b5b67a27',
}]
CJK = re.compile(r'[\u3400-\u9fff\uf900-\ufaff]')
TANGUT = re.compile(r'[\U00017000-\U00018AFF\U00018D00-\U00018DFF]')
MIN_USES = 5


def fetch_raw(table):
    raw = urllib.request.urlopen(table['url'], timeout=60).read()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != table['sha256']:
        raise SystemExit(f'{table["name"]}: expected {table["sha256"]}, got {digest}')
    return raw


def parse_rhyme(value):
    """The table writes tone and rhyme as a decimal, so a one-digit rhyme is the ten it lost."""
    if '.' not in value:
        return None
    tone, placed = value.split('.', 1)
    try:
        number = int(placed)
        return (int(tone), number if len(placed) == 2 else number * 10)
    except ValueError:
        return None


def named(gloss):
    """A gloss that names something, not a grammatical label or a Latin-script tag."""
    return bool(CJK.search(gloss)) and not re.search(r'[₁₂₃]', gloss) \
        and not re.fullmatch(r'[A-Za-zꜰ-ꜿᴀ-ᴥ\s:./]+', gloss)


def main():
    leilin_rows = list(csv.DictReader(io.StringIO(fetch_raw(TEXTS[0]).decode('utf-8-sig'))))
    rhyme_rows = list(csv.DictReader(io.StringIO(fetch_raw(TEXTS[1]).decode('utf-8-sig'))))
    sources_lines = fetch_raw(TEXTS[2]).decode('utf-8').splitlines()

    # Unicode TangutSources.txt kTGT_MergedSrc
    cp_src = {}
    for line in sources_lines:
        parts = line.split('\t')
        if len(parts) >= 3 and parts[1] == 'kTGT_MergedSrc':
            cp_src[chr(int(parts[0][2:], 16))] = parts[2].strip()

    # Rhyme dictionaries: LFW 1997, LFW 2008, and tone/rhyme
    book = collections.defaultdict(set)
    char_lfw97 = collections.defaultdict(set)
    char_lfw08 = collections.defaultdict(set)
    lfw97_chars = collections.defaultdict(set)
    lfw08_chars = collections.defaultdict(set)
    for row in rhyme_rows:
        char = row['文字'].strip()
        if len(char) != 1:
            continue
        tone, placed = row['声調'].strip(), row['声調韻'].strip()
        if tone.isdigit() and placed.isdigit():
            book[char].add((int(tone), int(placed)))
        for part in row['李範文 1997'].strip().replace(' ', '').split(','):
            if part.startswith('L'):
                char_lfw97[char].add(part[1:])
                lfw97_chars[part[1:]].add(char)
        for part in row['李範文 2008'].strip().replace(' ', '').split(','):
            if part.startswith('L'):
                char_lfw08[char].add(part[1:])
                lfw08_chars[part[1:]].add(char)

    ccamc = json.loads(gzip.decompress((ROOT / 'app/data/tangut-ccamc-index.json.gz').read_bytes()))
    meanings = ccamc['meanings']['zh']
    shipped = json.loads((ROOT / 'app/data/tangut-leilin.json').read_text(encoding='utf-8'))
    correction_keys = {
        (c['from'], c['key']['lfw'], c['key']['rhyme']): c
        for c in shipped.get('corrections', [])
    }

    # 1. LFW 1997 vs LFW 2008 / TangutSources.txt check across all (LFW, char) pairs
    lfw_pairs = collections.Counter(
        (r['LFW'].strip(), r['character'].strip()) for r in leilin_rows if r['character'].strip()
    )
    print('=== 1. LFW 1997 vs LFW 2008 / TangutSources.txt anomalies in Leilin CSV ===')
    for (lfw, char), count in lfw_pairs.most_common():
        norm = lfw.zfill(4) if lfw.isdigit() else lfw
        in_97 = norm in char_lfw97.get(char, set())
        in_08 = norm in char_lfw08.get(char, set())
        if not (in_97 and in_08):
            c97 = sorted(lfw97_chars.get(norm, set()))
            c08 = sorted(lfw08_chars.get(norm, set()))
            glosses = collections.Counter(
                r['meaning'].strip() for r in leilin_rows
                if r['LFW'].strip() == lfw and r['character'].strip() == char and r['meaning'].strip()
            ).most_common(3)
            fixed = any(k[0] == char and k[1] == lfw for k in correction_keys)
            status = 'FIXED' if fixed else 'NOTE '
            print(
                f'  [{status}] cnt={count:3d} LFW={lfw:6s} {char} U+{ord(char):04X} '
                f'ucd={cp_src.get(char, "?")} 97={c97} 08={c08} gloss={glosses}'
            )

    # 2. Rhyme + gloss disagreement (including multi-rhyme outliers)
    print('\n=== 2. Rhyme & gloss mismatches in Leilin CSV (raw, before corrections) ===')
    groups = collections.defaultdict(list)
    for row in leilin_rows:
        char = row['character'].strip()
        if char:
            groups[(row['LFW'].strip(), char, row['rhyme'].strip())].append(row)

    # Also build (meaning, parsed_rhyme) -> chars index to flag single/few-row typos
    mr_index = collections.defaultdict(collections.Counter)
    for row in leilin_rows:
        char, gloss = row['character'].strip(), row['meaning'].strip()
        rh = parse_rhyme(row['rhyme'].strip())
        if char and gloss and rh:
            mr_index[(gloss, rh)][(row['LFW'].strip(), char)] += 1

    flagged = []
    for (lfw, char, rh_raw), rs in groups.items():
        rh = parse_rhyme(rh_raw)
        if not rh or char not in book or rh in book[char]:
            continue
        meaning = ' '.join(meanings.get(char, []))
        if not meaning or '譯音' in meaning:
            continue
        glosses = collections.Counter(r['meaning'].strip() for r in rs if r['meaning'].strip())
        unlisted = sorted(((g, n) for g, n in glosses.items() if named(g) and g not in meaning), key=lambda x: -x[1])
        if not unlisted:
            continue
        total = sum(n for _, n in unlisted)
        # Flag if >= MIN_USES OR if a smaller group matches another character by (gloss, rhyme)
        alt = []
        for g, _ in unlisted:
            alt.extend((k, v) for k, v in mr_index[(g, rh)].most_common() if k[1] != char)
        if total >= MIN_USES or alt or (char, lfw, rh_raw) in correction_keys:
            flagged.append((total, lfw, char, rh_raw, rh, unlisted[:3], sorted(book[char]), meaning[:42], alt[:2]))
    flagged.sort(reverse=True)
    for total, lfw, char, rh_raw, rh, unlisted, own, meaning, alt in flagged:
        status = 'FIXED' if (char, lfw, rh_raw) in correction_keys else 'CHECK'
        extra = f' alt={alt}' if alt else ''
        print(
            f'  [{status}] {char} U+{ord(char):04X} LFW={lfw:4s} {total:3d} {unlisted} '
            f'tbl={rh} own={own} {meaning}{extra}'
        )

    # 3. LCDTT parity and Jacques 2007 (慈孝傳.txt) counts
    print('\n=== 3. LCDTT 類林.txt parity & 慈孝傳.txt counts ===')
    lcdtt_leilin = collections.Counter(TANGUT.findall((ROOT / 'data/lcdtt/類林.txt').read_text(encoding='utf-8')))
    csv_counts = collections.Counter(
        r['character'].strip() for r in leilin_rows
        if r['character'].strip() and TANGUT.fullmatch(r['character'].strip())
    )
    diffs = [ch for ch in set(lcdtt_leilin) | set(csv_counts) if lcdtt_leilin[ch] != csv_counts[ch]]
    print(f'  類林.txt: {sum(lcdtt_leilin.values())} Tangut chars, CSV: {sum(csv_counts.values())}, diffs: {len(diffs)}')
    filial = collections.Counter(TANGUT.findall((ROOT / 'data/lcdtt/慈孝傳.txt').read_text(encoding='utf-8')))
    for ch, label in [
        ('\U00017D5A', '𗵚 L0021->𗵘'),
        ('\U00018D08', '𘴈 L4456->𘜶'),
        ('\U000171A4', '𗆤 L1913->𗅘'),
        ('\U0001710C', '𗄌 L5995->𘚞'),
        ('\U00017118', '𗄘 L5996->𗡲'),
        ('\U00018622', '𘘢 L0490/L0987 variant (unverified in print)'),
    ]:
        print(f'  {label:44s}  類林.txt={lcdtt_leilin[ch]:3d}  慈孝傳.txt={filial[ch]:3d}')

    print(f'\nShipped tangut-leilin.json corrections: {len(shipped.get("corrections", []))}')


if __name__ == '__main__':
    main()

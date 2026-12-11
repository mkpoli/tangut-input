# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Build the Chinese glosses of the Tangut 類林, character by character.

Guillaume Jacques's Leilin database gives the Chinese word for each character position in the text.
tinbreaker/tangut-text publishes it as a table. Each character keeps every gloss it has there, as
written, the commonest first, with how often. That includes the grammatical labels such as ɴᴇɢ.

    uv run scripts/build_tangut_leilin.py
"""
import collections
import csv
import hashlib
import io
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COMMIT = '820fe592c8c0b1512867c70e5c84395a042667f3'
SHA256 = '9e8b000467b62913809d23d6dd1bf321602897682f4844a4aef8eddd09880ed9'
URL = 'https://raw.githubusercontent.com/tinbreaker/tangut-text/820fe592c8c0b1512867c70e5c84395a042667f3/%E7%B1%BB%E6%9E%97_l%C3%A8i%20l%C3%ADn.csv'
OUT = ROOT / 'app/data/tangut-leilin.json'

# Confirmed character mismatches in the pinned table, audited against Unicode TangutSources.txt,
# Li Fanwen 1997/2008 indexes, the rhyme dictionaries, and the text's own rhymes and Chinese glosses.
# See data/lcdtt/README.md and scripts/audit_tangut_leilin.py.
CORRECTIONS = [
    {
        'from': '\U00017D5A',  # 𗵚 L0021 elephant
        'to': '\U00017D58',    # 𗵘 L0020 road
        'lfw': '0021',
        'rhyme': '1.19',
        'expected': 33,
        'basis': 'The source numbers the road word 0021 (the elephant) with the road rhyme 1.19 and the '
                 'gloss 路 or 道; Han Xiaomang 2021 vol. 5 enters 《類林》16A3 借道 under 0020.',
    },
    {
        'from': '\U00018D08',  # 𘴈 L2008-4456 wild goose
        'to': '\U00018736',    # 𘜶 L2008-4457 big
        'lfw': '4456',
        'rhyme': '2.54',
        'expected': 86,
        'basis': 'The source numbers 大/太 4456 (Li Fanwen 1997 swapped the readings of 4456 and 4457); '
                 'conversion via L2008-4456 maps it to 𘴈 (wild goose) instead of 𘜶 (L2008-4457, big).',
    },
    {
        'from': '\U000171A4',  # 𗆤 L2008-1913 / L1997-1914 true
        'to': '\U00017158',    # 𗅘 L2008-1914 / L1997-1913 khã 1.24
        'lfw': '1913',
        'rhyme': '1.24',
        'expected': 7,
        'basis': 'Li Fanwen 1997 and 2008 swap 1913 and 1914. The rows carry rhyme 1.24 and gloss 堪/侃 '
                 '(張堪, 殷仲堪, 陶侃), which is L1997-1913 = L2008-1914 𗅘 (khã 1.24), not L2008-1913 𗆤 (2.60).',
    },
    {
        'from': '\U00017341',  # 𗍁 L0289 city (2.07)
        'to': '\U0001851C',    # 𘔜 L0298 Chen (1.16)
        'lfw': '0289',
        'rhyme': '1.16',
        'expected': 2,
        'basis': 'Digit transposition on 03.17A.3 (pos 3, 8): numbered 0289 (𗍁 城, 2.07) with rhyme 1.16 '
                 'and gloss 陳, which is 0298 𘔜 (1.16, used 20 other times in the table for 陳).',
    },
    {
        'from': '\U00017303',  # 𗌃 L2012 winter (1.96)
        'to': '\U00018280',    # 𘊀 L2016 jealous (1.69)
        'lfw': '2012',
        'rhyme': '1.69',
        'expected': 1,
        'basis': 'Single-digit typo on 03.29A.6 (pos 2): numbered 2012 (𗌃 冬, 1.96) with rhyme 1.69 and '
                 'gloss 妒, which is 2016 𘊀 (嫉妒, 1.69).',
    },
    {
        'from': '\U0001710C',  # 𗄌 L2008-5995 珠
        'to': '\U0001869E',    # 𘚞 L1997-5995 正
        'lfw': '5995',
        'rhyme': '?',
        'expected': 1,
        'basis': 'L1997-5995 is 𘚞 (正音) whereas L2008-5995 is 𗄌 (珠譯音). On 06.29A.2 (pos 6, 宗正卿) '
                 'the gloss is 正, so LFW 5995 is L1997-5995 𘚞.',
    },
    {
        'from': '\U00017118',  # 𗄘 L2008-5996 征
        'to': '\U00017872',    # 𗡲 L1997-5996 諧
        'lfw': '5996',
        'rhyme': '1.41',
        'expected': 1,
        'basis': 'L1997-5996 is 𗡲 (諧音) whereas L2008-5996 is 𗄘 (征譯音). On 03.22B.7 (pos 13, 續齊諧志) '
                 'the gloss is 谐, so LFW 5996 is L1997-5996 𗡲.',
    },
]
CORRECTION_MAP = {(c['from'], c['lfw'], c['rhyme']): i for i, c in enumerate(CORRECTIONS)}


def main():
    """Read the pinned table and write one line of glosses per character."""
    raw = urllib.request.urlopen(URL, timeout=60).read()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != SHA256:
        raise SystemExit(f'{URL}: expected {SHA256}, got {digest}')
    counts = collections.defaultdict(collections.Counter)
    applied = [0] * len(CORRECTIONS)
    for row in csv.DictReader(io.StringIO(raw.decode('utf-8'))):
        gloss = row['meaning'].strip()
        char = row['character']
        if not char or not gloss:
            continue
        idx = CORRECTION_MAP.get((char, row['LFW'].strip(), row['rhyme'].strip()))
        if idx is not None:
            char = CORRECTIONS[idx]['to']
            applied[idx] += 1
        counts[char][gloss] += 1
    for idx, spec in enumerate(CORRECTIONS):
        if applied[idx] != spec['expected']:
            raise SystemExit(
                f"correction {spec['from']}->{spec['to']} (LFW {spec['lfw']}): "
                f"applied {applied[idx]} rows, expected {spec['expected']}"
            )
    record = {
        'format': 'tangut-input/leilin',
        'source': 'Guillaume Jacques, Leilin database, https://www.academia.edu/25078937/Leilin_database',
        'via': f'https://github.com/tinbreaker/tangut-text/tree/{COMMIT}',
        'note': 'No licence is stated. A gloss is the word used at a place in this one text, so a character '
                'the text does not use has none, and a word can be a grammatical label.',
        'corrections': [{
            'from': spec['from'],
            'to': spec['to'],
            'rows': applied[idx],
            'key': {'lfw': spec['lfw'], 'rhyme': spec['rhyme']},
            'basis': spec['basis'],
        } for idx, spec in enumerate(CORRECTIONS)],
        'glosses': {char: found.most_common() for char, found in sorted(counts.items())},
    }
    OUT.write_text(json.dumps(record, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{len(counts)} characters -> {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)')


if __name__ == '__main__':
    main()

"""Read-only provider audit; writes evidence only under this output directory."""
import concurrent.futures, collections, datetime, gzip, json, pathlib, re, time, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
RAW = ROOT / 'raw'
RAW.mkdir(parents=True, exist_ok=True)
def get(url, key):
    dest = RAW / (str(key) + '.json.gz')
    if dest.exists():
        return json.loads(gzip.decompress(dest.read_bytes()))['payload']
    html = urllib.request.urlopen(url, timeout=35).read().decode()
    match = re.search(r'<script\b[^>]*id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    if not match:
        raise ValueError('Missing public page data')
    payload = json.loads(match[1])['props']['pageProps']
    raw = {'url': url, 'retrievedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'payload': payload}
    dest.write_bytes(gzip.compress(json.dumps(raw).encode()))
    return payload

league = get('https://www.fotmob.com/leagues/55/fixtures/serie-a', 'league-55')
assert league['details']['selectedSeason'] == '2026/2027'
fixtures = league['fixtures']['allMatches']
finished = [m for m in fixtures if m['status'].get('finished')]
print('FIXTURES', len(fixtures), 'FINISHED', len(finished), flush=True)

def audit(m):
    mid = str(m['id'])
    try:
        p = get('https://www.fotmob.com/match/' + mid, mid)
        g = p['general']
        assert str(g['matchId']) == mid and g['leagueId'] == 55 and g['finished']
        c = p['content']; ps = c.get('playerStats') or {}; rows = []; absent = []
        expected = {}
        for side in ['homeTeam', 'awayTeam']:
            team = (c.get('lineup') or {}).get(side) or {}
            for player in team.get('starters', []):
                expected[str(player['id'])] = 'starter'
            for player in team.get('subs', []):
                if any(e.get('type') == 'subIn' for e in player.get('performance', {}).get('substitutionEvents', [])):
                    expected[str(player['id'])] = 'substitute'
        for pid, player in ps.items():
            stats = {v.get('key'): v.get('stat', {}).get('value') for section in player.get('stats', []) for v in section.get('stats', {}).values()}
            if pid not in expected and not isinstance(stats.get('minutes_played'), (float, int)):
                continue
            if pid not in expected and stats['minutes_played'] <= 0:
                continue
            row = {'matchId': mid, 'playerId': str(pid), 'name': player['name'], 'teamId': player.get('teamId'), 'role': expected.get(str(pid), 'participant'), 'minutes': stats.get('minutes_played'), 'assists': stats.get('assists'), 'xa': stats.get('expected_assists'), 'chancesCreated': stats.get('chances_created'), 'goalkeeper': player.get('isGoalkeeper', False)}
            rows.append(row)
        seen = {r['playerId'] for r in rows}
        absent = [{'playerId': pid, 'role': role} for pid, role in expected.items() if pid not in seen]
        return {'matchId': mid, 'round': m.get('round'), 'date': m['status']['utcTime'], 'home': m['home']['name'], 'away': m['away']['name'], 'url': 'https://www.fotmob.com/match/' + mid, 'expectedParticipants': len(expected), 'missingParticipants': absent, 'rows': rows}
    except Exception as e:
        return {'matchId': mid, 'error': type(e).__name__ + ': ' + str(e)}

results = []
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    for r in pool.map(audit, finished):
        results.append(r)
        if len(results) % 20 == 0:
            print('AUDITED', len(results), flush=True)
rows = [r for m in results for r in m.get('rows', [])]
missing = [r for r in rows if any(r[k] is None for k in ['minutes', 'assists', 'xa'])]
summary = {'season': league['details']['selectedSeason'], 'fixtures': len(fixtures), 'finished': len(finished), 'audited': len(results), 'errors': [m for m in results if 'error' in m], 'rounds': dict(collections.Counter(m.get('round') for m in results)), 'participants': len(rows), 'uniquePlayers': len({r['playerId'] for r in rows}), 'starters': sum(r['role'] == 'starter' for r in rows), 'substitutes': sum(r['role'] == 'substitute' for r in rows), 'missingParticipants': [dict(matchId=m['matchId'], **p) for m in results for p in m.get('missingParticipants', [])], 'missingFields': {k: sum(r[k] is None for r in rows) for k in ['minutes', 'assists', 'xa']}, 'zeroXa': sum(r['xa'] == 0 for r in rows), 'positiveXa': sum(isinstance(r['xa'], (int, float)) and r['xa'] > 0 for r in rows), 'missingRows': missing}
(ROOT / 'matches.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
(ROOT / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({k:v for k,v in summary.items() if k != 'missingRows'}, ensure_ascii=False), flush=True)

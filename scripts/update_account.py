"""Generate a public-only, dependency-free SVG account record."""
import json, urllib.request
from datetime import datetime, timezone
from pathlib import Path
from html import escape

USER = 'Knownassa'
OUT = Path(__file__).resolve().parents[1] / 'assets' / 'account.svg'
FIGURES = OUT.with_name('figures.json')

def api(path):
    request = urllib.request.Request('https://api.github.com' + path, headers={
        'Accept': 'application/vnd.github+json', 'User-Agent': 'Knownassa-public-profile',
        'X-GitHub-Api-Version': '2022-11-28',
    })
    # No authentication: only information available to the public is fetched.
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)

def figure(text, x, y, size):
    """Draw text with the site's lettering, stored as outlines in figures.json."""
    shapes, scale, parts = json.loads(FIGURES.read_text(encoding='utf-8')), size / 1000, []
    for char in str(text):
        width, outline = shapes[char]
        if outline: parts.append(f'<path transform="translate({x:.1f} {y}) scale({scale})" d="{outline}"/>')
        x += width * scale
    return ''.join(parts)

def render(values):
    items = [('Account age',values[0]),('Public repositories',values[1]),('Followers',values[2]),('Stars received',values[3])]
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 190" role="img" aria-label="Public account metrics">']
    for i,(label,val) in enumerate(items):
        x=i*303
        fill,soft=('#3041ff','#e6e9ff') if i in (0,3) else ('#121217','#b4b7cc')
        parts.append(f'<rect x="{x}" width="291" height="190" rx="24" fill="{fill}"/><g fill="#fff">{figure(val,x+26,100,58)}</g><text x="{x+28}" y="152" fill="{soft}" font-family="-apple-system,Segoe UI,Helvetica,Arial,sans-serif" font-weight="600" font-size="23">{escape(label)}</text>')
    parts.append('</svg>')
    OUT.write_text(''.join(parts)+'\n', encoding='utf-8')

def main():
    profile=api(f'/users/{USER}')
    created=datetime.fromisoformat(profile['created_at'].replace('Z','+00:00'))
    now=datetime.now(timezone.utc)
    years=now.year-created.year-((now.month,now.day)<(created.month,created.day))
    stars=0
    page=1
    while True:
        repos=api(f'/users/{USER}/repos?type=owner&per_page=100&page={page}')
        stars+=sum(r['stargazers_count'] for r in repos if not r['private'])
        if len(repos)<100: break
        page+=1
    render([f'{years} years',profile['public_repos'],profile['followers'],stars])

if __name__=='__main__': main()

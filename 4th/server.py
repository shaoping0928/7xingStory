import http.server
import json
import re
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / 'src'

def parse_md(filepath):
    text = Path(filepath).read_text(encoding='utf-8')
    lines = text.split('\n')
    
    meta = {'title': '', 'epigraph': ''}
    sections = []
    current_section = None
    i = 0
    
    while i < len(lines):
        line = lines[i]
        stripped = line.rstrip()
        i += 1
        
        if stripped.startswith('## '):
            if current_section: sections.append(current_section)
            header = stripped[3:]
            parts = [p.strip() for p in header.split('·')]
            title = parts[0] if parts else ''
            time = ' · '.join(parts[1:]) if len(parts) > 1 else ''
            current_section = {'title': title, 'time': time, 'clues': [], 'blocks': []}
            continue
        
        if not current_section:
            if stripped.startswith('# '): meta['title'] = stripped[2:]
            elif stripped.startswith('> '): meta['epigraph'] = stripped[2:]
            continue
        
        # Collect [d:...]...[/d] multi-line blocks into one line
        if stripped.startswith('[d:') and '[/d]' not in stripped:
            buf = [stripped]
            while i < len(lines):
                li = lines[i].rstrip(); i += 1
                buf.append(li)
                if '[/d]' in li: break
            stripped = '\n'.join(buf)
        
        if not stripped: continue
        
        # Collect clue IDs from this line
        for m in re.finditer(r'\{c:([^}]+)\}', stripped):
            cid = m.group(1).strip()
            if cid not in current_section['clues']:
                current_section['clues'].append(cid)
        
        if stripped == '---':
            current_section['blocks'].append({'type': 'hr', 'html': '<hr>'})
            continue
        if stripped.startswith('> '):
            html = '<blockquote>' + format_inline(stripped[2:], current_section) + '</blockquote>'
            current_section['blocks'].append({'type': 'blockquote', 'html': html})
            continue
        
        html = format_inline(stripped, current_section)
        current_section['blocks'].append({'type': 'p', 'html': '<p>' + html + '</p>'})
    
    if current_section: sections.append(current_section)
    return {'meta': meta, 'sections': sections}


def format_inline(text, section):
    # [d:ids]...[/d]
    def rc(m):
        ids = ','.join(x.strip() for x in m.group(1).split(','))
        inner = m.group(2).strip().replace('\n', '<br>')
        inner = replace_clues(inner)
        inner = replace_bold(inner)
        reqs = [x.strip() for x in m.group(1).split(',')]
        rh = '<div class="cond-req-bar">需要：' + ' · '.join(
            '<a class="clue-jump" data-target="' + r + '" onclick="event.preventDefault();var el=document.querySelector(\'.clue[data-cid=&quot;'+r+'&quot;]\');if(el){el.scrollIntoView({behavior:\'smooth\',block:\'center\'});el.style.boxShadow=\'0 0 12px rgba(201,168,76,0.6)\';setTimeout(function(){el.style.boxShadow=\'\'},2000)}" href="#">' + r + '</a>'
            for r in reqs) + '</div>'
        return '<div class="cond" data-req="' + ids + '">' + rh + inner + '</div>'
    text = re.sub(r'\[d:([^\]]+)\](.*?)\[/d\]', rc, text, flags=re.DOTALL)
    text = replace_clues(text)
    text = replace_bold(text)
    return text


def replace_clues(text):
    # {c:TEXT}display{/c} → span
    result = []
    i = 0
    while i < len(text):
        cstart = text.find('{c:', i)
        if cstart == -1: result.append(text[i:]); break
        result.append(text[i:cstart])
        tag_end = text.find('}', cstart + 3)
        if tag_end == -1: result.append(text[cstart:]); break
        cid = text[cstart+3:tag_end].strip()
        close = text.find('{/c}', tag_end + 1)
        if close != -1:
            result.append('<span class="clue" data-cid="' + cid + '">' + text[tag_end+1:close] + '</span>')
            i = close + 4
        else:
            i = tag_end + 1
    return ''.join(result)


def replace_bold(text):
    parts = text.split('**')
    r = []
    for idx, p in enumerate(parts):
        if idx % 2 == 0: r.append(p)
        else: r.append('<strong>' + p + '</strong>')
    return ''.join(r)


def parse_content(vol_id):
    md_path = SRC / f'{vol_id}.mdx'
    return parse_md(md_path) if md_path.exists() else None


class Server(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / 'public'), **kwargs)
    
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()
    
    def do_OPTIONS(self):
        self.send_response(200); self.end_headers()
    
    def do_GET(self):
        if self.path.startswith('/api/content/'):
            vid = self.path.split('/')[-1]
            r = parse_content(vid)
            self.send_json(200, r) if r else self.send_json(404, {'error': 'Not found'})
        elif self.path.startswith('/api/manifest'):
            self.send_json(200, json.loads((ROOT / 'public' / '_shared' / 'manifest.json').read_text('utf-8')))
        else:
            super().do_GET()
    
    def do_POST(self):
        cl = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(cl) if cl else b''
        try: data = json.loads(body) if body else {}
        except: self.send_json(400, {'error': 'Invalid JSON'}); return
        
        if self.path == '/api/mark-clue':
            vid, txt = data.get('vol'), data.get('text')
            if not vid or not txt: self.send_json(400, {'error':'Missing fields'}); return
            p = SRC / f'{vid}.mdx'
            if not p.exists(): self.send_json(404, {}); return
            md = p.read_text('utf-8')
            if txt not in md: self.send_json(400, {'error':'Text not found'}); return
            md = md.replace(txt, '{c:' + txt + '}' + txt + '{/c}', 1)
            p.write_text(md, 'utf-8')
            self.send_json(200, {'ok': True})
        
        elif self.path == '/api/unmark-clue':
            vid, txt = data.get('vol'), data.get('text')
            if not vid or not txt: self.send_json(400, {'error':'Missing fields'}); return
            p = SRC / f'{vid}.mdx'
            md = p.read_text('utf-8')
            pat = r'\{c:' + re.escape(txt) + r'\}' + re.escape(txt) + r'\{/c\}'
            if re.search(pat, md):
                md = re.sub(pat, txt, md)
                p.write_text(md, 'utf-8')
                self.send_json(200, {'ok': True})
            else:
                self.send_json(400, {'error':'Clue not found'})
        
        elif self.path == '/api/wrap-d':
            vid, cids, txt = data.get('vol'), data.get('clueIds',''), data.get('text','')
            if not vid or not txt: self.send_json(400, {'error':'Missing fields'}); return
            p = SRC / f'{vid}.mdx'
            md = p.read_text('utf-8')
            marker = '[d:' + cids + ']' + txt + '[/d]'
            md = md.replace(txt, marker, 1)
            p.write_text(md, 'utf-8')
            self.send_json(200, {'ok': True})
        
        if self.path == '/api/edit-cond':
            vid, old_req, new_req = data.get('vol'), data.get('oldReq',''), data.get('newReq','')
            if not vid: self.send_json(400, {}); return
            p = SRC / f'{vid}.mdx'
            md = p.read_text('utf-8')
            pat = r'\[d:' + re.escape(old_req) + r'\]'
            md = re.sub(pat, '[d:' + new_req + ']', md)
            p.write_text(md, 'utf-8')
            self.send_json(200, {'ok': True})
        
        if self.path == '/api/remove-cond':
            vid, req = data.get('vol'), data.get('req','')
            if not vid: self.send_json(400, {}); return
            p = SRC / f'{vid}.mdx'
            md = p.read_text('utf-8')
            pat = r'\[d:' + re.escape(req) + r'\].*?\[/d\]\n?'
            md = re.sub(pat, '', md, flags=re.DOTALL)
            p.write_text(md, 'utf-8')
            self.send_json(200, {'ok': True})
        
        if self.path == '/api/save-md':
            vid, content = data.get('vol'), data.get('content')
            if not vid or not content: self.send_json(400, {'error':'Missing fields'}); return
            (SRC / f'{vid}.mdx').write_text(content, 'utf-8')
            self.send_json(200, {'ok': True})
        
        else:
            self.send_json(404, {'error':'Unknown'})
    
    def send_json(self, code, data):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode('utf-8'))


if __name__ == '__main__':
    import sys
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    print(f'\n  4th server :{port}\n')
    http.server.HTTPServer(('0.0.0.0', port), Server).serve_forever()

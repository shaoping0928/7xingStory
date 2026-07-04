#!/usr/bin/env python3
"""青龙屿 · 本地编辑服务器"""
import http.server
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).parent
CONTENT_DIR = ROOT / 'content'
SHARED_DIR = ROOT / '_shared'

def save_content(vol_id, html):
    """写入 content.html 并重生 content-data.js"""
    p = CONTENT_DIR / vol_id / 'content.html'
    p.write_text(html, encoding='utf-8')
    regenerate_data(vol_id)
    return True

def regenerate_data(vol_id):
    """从 content.html 重生 content-data.js"""
    html_path = CONTENT_DIR / vol_id / 'content.html'
    js_path = CONTENT_DIR / vol_id / 'content-data.js'
    if not html_path.exists():
        return False
    html = html_path.read_text(encoding='utf-8')
    escaped = html.replace('\\', '\\\\').replace('`', '\\x60').replace('${', '$\\x7b')
    js = f"window.GUIXU_DATA=window.GUIXU_DATA||{{}};window.GUIXU_DATA['{vol_id}']=`{escaped}`;"
    js_path.write_text(js, encoding='utf-8')
    return True

def regenerate_manifest_data():
    """从 manifest.json 重生 manifest-data.js"""
    m_path = SHARED_DIR / 'manifest.json'
    d_path = SHARED_DIR / 'manifest-data.js'
    if not m_path.exists():
        return False
    manifest = m_path.read_text(encoding='utf-8').strip()
    d_path.write_text(f"window.GUIXU_MANIFEST={manifest};", encoding='utf-8')
    return True

def regenerate_all_data():
    """重生所有 content-data.js"""
    results = {}
    for d in sorted(CONTENT_DIR.iterdir()):
        if d.is_dir() and d.name.startswith('vol-'):
            results[d.name] = regenerate_data(d.name)
    regenerate_manifest_data()
    return results

def update_manifest_sections(vol_id, sections):
    """更新 manifest.json 中某卷的 sections 数据"""
    m_path = SHARED_DIR / 'manifest.json'
    if not m_path.exists():
        return False
    manifest = json.loads(m_path.read_text(encoding='utf-8'))
    for v in manifest.get('volumes', []):
        if v['id'] == vol_id:
            v['sections'] = sections
            break
    m_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    regenerate_manifest_data()
    return True

def update_manifest_field(vol_id, field, value):
    """更新 manifest.json 中某卷的某个字段"""
    m_path = SHARED_DIR / 'manifest.json'
    if not m_path.exists():
        return False
    manifest = json.loads(m_path.read_text(encoding='utf-8'))
    for v in manifest.get('volumes', []):
        if v['id'] == vol_id:
            v[field] = value
            break
    m_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    regenerate_manifest_data()
    return True

def parse_clue_notes(html):
    """解析 HTML 中的线索映射"""
    result = {}
    sections = re.findall(r'<section[^>]*data-section-id="([^"]*)"[^>]*>', html)
    for sid in sections:
        sec_start = html.find(f'data-section-id="{sid}"')
        sec_end_match = re.search(r'</section>', html[sec_start:])
        sec_end = sec_start + sec_end_match.end() if sec_end_match else len(html)
        sec_html = html[sec_start:sec_end]
        
        clues = []
        for m in re.finditer(r'<span[^>]*class="[^"]*clue[^"]*"[^>]*>(.*?)</span>', sec_html):
            clue_text = re.sub(r'<[^>]+>', '', m.group(1)).strip()
            clue_id_match = re.search(r'data-clue-id="([^"]*)"', m.group(0))
            clues.append({'text': clue_text[:50], 'id': clue_id_match.group(1) if clue_id_match else ''})
        
        notes = []
        for m in re.finditer(r'<div[^>]*class="[^"]*perspective-note[^"]*"[^>]*data-pov="([^"]*)"[^>]*>', sec_html):
            pov = m.group(1)
            note_start = m.start()
            note_balance = 1
            pos = note_start + len(m.group(0))
            while note_balance > 0:
                d = sec_html.find('<div', pos)
                dc = sec_html.find('</div>', pos)
                if d != -1 and d < dc:
                    note_balance += 1
                    pos = d + 4
                else:
                    note_balance -= 1
                    pos = dc + 6
            note_html = sec_html[m.start():pos]
            label_match = re.search(r'<span class="note-label">(.*?)</span>', note_html)
            label = label_match.group(1).strip() if label_match else ''
            deep = 'data-layer="deep"' in m.group(0)
            notes.append({'pov': pov, 'label': label, 'deep': deep})
        
        result[sid] = {'clues': clues, 'notes': notes}
    return result

class EditorHandler(http.server.SimpleHTTPRequestHandler):
    """支持内容编辑的 HTTP 处理器"""
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()
    
    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()
    
    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length) if content_length else b''
        
        try:
            data = json.loads(body) if body else {}
        except json.JSONDecodeError:
            self.send_json(400, {'error': 'Invalid JSON'})
            return
        
        try:
            result = self.handle_api(self.path, data)
            if result is not None:
                self.send_json(200, result)
            else:
                self.send_json(404, {'error': 'Unknown endpoint'})
        except Exception as e:
            self.send_json(500, {'error': str(e)})
    
    def handle_api(self, path, data):
        action = data.get('action', '')
        
        if path == '/api/save-content':
            vol_id = data.get('vol')
            html = data.get('html')
            if not vol_id or not html:
                return {'error': 'Missing vol or html'}
            save_content(vol_id, html)
            return {'ok': True, 'vol': vol_id}
        
        if path == '/api/get-content':
            vol_id = data.get('vol')
            if not vol_id:
                return {'error': 'Missing vol'}
            p = CONTENT_DIR / vol_id / 'content.html'
            if not p.exists():
                return {'error': 'File not found'}
            html = p.read_text(encoding='utf-8')
            mapping = parse_clue_notes(html)
            return {'html': html, 'mapping': mapping}
        
        if path == '/api/save-clue':
            vol_id = data.get('vol')
            sid = data.get('sectionId')
            old_text = data.get('oldText')
            new_text = data.get('newText')
            if not all([vol_id, sid, old_text, new_text]):
                return {'error': 'Missing fields'}
            p = CONTENT_DIR / vol_id / 'content.html'
            html = p.read_text(encoding='utf-8')
            # Find the section and replace clue text
            sec_start = html.find(f'data-section-id="{sid}"')
            if sec_start == -1:
                return {'error': 'Section not found'}
            new_html = html.replace(old_text, new_text, 1)
            if new_html == html:
                return {'error': 'Text not found in section'}
            p.write_text(new_html, encoding='utf-8')
            regenerate_data(vol_id)
            return {'ok': True}
        
        if path == '/api/add-clue':
            vol_id = data.get('vol')
            sid = data.get('sectionId')
            paragraph_html = data.get('paragraphHtml')
            search_text = data.get('searchText', '')
            clue_id = data.get('clueId', '')
            if not all([vol_id, sid, paragraph_html]):
                return {'error': 'Missing fields'}
            p = CONTENT_DIR / vol_id / 'content.html'
            html = p.read_text(encoding='utf-8')
            sec_start = html.find(f'data-section-id="{sid}"')
            if sec_start == -1:
                return {'error': 'Section not found'}
            sec_end_match = re.search(r'</section>', html[sec_start:])
            sec_end = sec_start + sec_end_match.end() if sec_end_match else len(html)
            sec_html = html[sec_start:sec_end]
            
            # Find the paragraph that contains the search text
            para_start = -1
            for m in re.finditer(r'<p[^>]*>(.*?)</p>', sec_html, re.DOTALL):
                if search_text in m.group(0):
                    para_start = sec_start + m.start()
                    para_end = sec_start + m.end()
                    # Validate that the new HTML is a properly wrapped paragraph
                    new_para = paragraph_html.strip()
                    if not new_para.startswith('<p'):
                        new_para = '<p>' + new_para + '</p>'
                    new_html = html[:para_start] + new_para + html[para_end:]
                    p.write_text(new_html, encoding='utf-8')
                    regenerate_data(vol_id)
                    return {'ok': True, 'paragraphReplaced': True}
            
            # If no specific paragraph found by search text, allow replacing any matching paragraph HTML
            if not search_text:
                for m in re.finditer(r'<p[^>]*>(.*?)</p>', sec_html, re.DOTALL):
                    # Find paragraph with most similar text
                    pass
                return {'error': '无法定位目标段落，请在编辑器中明确包裹 <span class="clue">文本</span>'}
            
            return {'error': '在章节中未找到匹配文本，请重新选择'}
        
        if path == '/api/save-paragraph':
            vol_id = data.get('vol')
            sid = data.get('sectionId')
            search_text = data.get('searchText', '')
            paragraph_html = data.get('paragraphHtml')
            if not all([vol_id, sid, paragraph_html]):
                return {'error': 'Missing fields'}
            p = CONTENT_DIR / vol_id / 'content.html'
            html = p.read_text(encoding='utf-8')
            sec_start = html.find(f'data-section-id="{sid}"')
            if sec_start == -1:
                return {'error': 'Section not found'}
            sec_end_match = re.search(r'</section>', html[sec_start:])
            sec_end = sec_start + sec_end_match.end() if sec_end_match else len(html)
            sec_html = html[sec_start:sec_end]
            
            # Find paragraph containing search text (strip tags for matching)
            def strip_tags(s):
                return re.sub(r'<[^>]+>', '', s)
            
            for m in re.finditer(r'<p[^>]*>(.*?)</p>', sec_html, re.DOTALL):
                para_inner = m.group(1)
                stripped = strip_tags(para_inner)
                if search_text and search_text in stripped:
                    para_start = sec_start + m.start()
                    para_end = sec_start + m.end()
                    new_html = html[:para_start] + paragraph_html + html[para_end:]
                    p.write_text(new_html, encoding='utf-8')
                    regenerate_data(vol_id)
                    return {'ok': True}
            
            # Fallback: search in the raw HTML
            for m in re.finditer(r'<p[^>]*>(.*?)</p>', sec_html, re.DOTALL):
                if search_text and search_text in m.group(0):
                    para_start = sec_start + m.start()
                    para_end = sec_start + m.end()
                    new_html = html[:para_start] + paragraph_html + html[para_end:]
                    p.write_text(new_html, encoding='utf-8')
                    regenerate_data(vol_id)
                    return {'ok': True}
            
            return {'error': '无法定位段落'}
        
        if path == '/api/wrap-and-link':
            vol_id = data.get('vol')
            sid = data.get('sectionId')
            wrap_text = data.get('wrapText')
            target_sid = data.get('targetSectionId')
            target_idx = data.get('targetNoteIndex', 0)
            if not all([vol_id, sid, wrap_text]):
                return {'error': 'Missing fields'}
            p = CONTENT_DIR / vol_id / 'content.html'
            html = p.read_text(encoding='utf-8')
            
            # Step 1: wrap the text as a clue in its section
            sec_start = html.find(f'data-section-id="{sid}"')
            if sec_start == -1:
                return {'error': 'Source section not found'}
            text_pos = html.find(wrap_text, sec_start)
            if text_pos == -1:
                return {'error': 'Text not found in section'}
            clue_id = f'{vol_id}-c-link-{int(text_pos)}'
            replacement = f'<span class="clue" data-clue-id="{clue_id}">{wrap_text}</span>'
            html = html[:text_pos] + replacement + html[text_pos + len(wrap_text):]
            
            p.write_text(html, encoding='utf-8')
            regenerate_data(vol_id)
            return {'ok': True, 'clueId': clue_id, 'note': f'线索 {clue_id} 已创建。请在目标标注的 data-requires 中引用此线索ID。'}
        
        if path == '/api/save-note':
            vol_id = data.get('vol')
            sid = data.get('sectionId')
            pov = data.get('pov')
            label = data.get('label')
            content = data.get('content')
            note_index = data.get('noteIndex', -1)
            deep = data.get('deep', False)
            if not all([vol_id, sid, pov, label, content]):
                return {'error': 'Missing fields'}
            p = CONTENT_DIR / vol_id / 'content.html'
            html = p.read_text(encoding='utf-8')
            sec_start = html.find(f'data-section-id="{sid}"')
            if sec_start == -1:
                return {'error': 'Section not found'}
            sec_end_match = re.search(r'</section>', html[sec_start:])
            sec_html = html[sec_start:sec_start + sec_end_match.end()] if sec_end_match else ''
            
            deep_attr = ' data-layer="deep"' if deep else ''
            note_html = f'''<div class="perspective-note locked" data-pov="{pov}" data-section-id="{sid}"{deep_attr}>
      <span class="note-label">{label}</span>
      {content}
    </div>'''
            
            if note_index >= 0:
                # Replace existing note at index
                notes = list(re.finditer(r'<div[^>]*class="[^"]*perspective-note[^"]*"[^>]*>', sec_html))
                if note_index < len(notes):
                    note_start = sec_start + notes[note_index].start()
                    note_balance = 1
                    pos = sec_start + notes[note_index].start() + len(notes[note_index].group(0))
                    while note_balance > 0:
                        d = html.find('<div', pos)
                        dc = html.find('</div>', pos)
                        if d != -1 and d < dc:
                            note_balance += 1
                            pos = d + 4
                        else:
                            note_balance -= 1
                            pos = dc + 6
                    new_html = html[:note_start] + note_html + html[pos:]
                    p.write_text(new_html, encoding='utf-8')
            else:
                # Add new note before section closing tag
                sec_end = sec_start + sec_end_match.end() - len('</section>')
                new_html = html[:sec_end] + note_html + '\n' + html[sec_end:]
                p.write_text(new_html, encoding='utf-8')
            
            regenerate_data(vol_id)
            return {'ok': True}
        
        if path == '/api/remove-clue':
            vol_id = data.get('vol')
            sid = data.get('sectionId')
            clue_id = data.get('clueId')
            inner_text = data.get('innerText', '')
            if not all([vol_id, sid, clue_id]):
                return {'error': 'Missing fields'}
            p = CONTENT_DIR / vol_id / 'content.html'
            html = p.read_text(encoding='utf-8')
            # Find the clue span by data-clue-id and unwrap it
            pattern = re.compile(
                r'<span[^>]*class="[^"]*clue[^"]*"[^>]*data-clue-id="' + re.escape(clue_id) + r'"[^>]*>(.*?)</span>',
                re.DOTALL
            )
            m = pattern.search(html)
            if not m:
                # Try without data-clue-id
                pattern2 = re.compile(
                    r'<span[^>]*class="[^"]*clue[^"]*"[^>]*>' + re.escape(inner_text) + r'</span>'
                )
                m = pattern2.search(html)
            if m:
                new_html = html[:m.start()] + (inner_text or m.group(1)) + html[m.end():]
                p.write_text(new_html, encoding='utf-8')
                regenerate_data(vol_id)
                return {'ok': True, 'removed': True}
            return {'error': 'Clue span not found'}
        
        if path == '/api/regenerate-all':
            results = regenerate_all_data()
            return {'ok': True, 'results': results}
        
        if path == '/api/update-manifest-sections':
            vol_id = data.get('vol')
            sections = data.get('sections')
            if not vol_id or not sections:
                return {'error': 'Missing fields'}
            update_manifest_sections(vol_id, sections)
            return {'ok': True}
        
        if path == '/api/update-manifest-field':
            vol_id = data.get('vol')
            field = data.get('field')
            value = data.get('value')
            if not all([vol_id, field]):
                return {'error': 'Missing fields'}
            update_manifest_field(vol_id, field, value)
            return {'ok': True}
        
        return None
    
    def send_json(self, code, data):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode('utf-8'))


if __name__ == '__main__':
    import sys
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    print(f'\n  青龙屿编辑服务器已启动')
    print(f'  http://localhost:{port}/?debug\n')
    print(f'  API: POST /api/save-content, /api/save-clue, /api/save-note 等')
    print(f'  按 Ctrl+C 停止\n')
    
    server = http.server.HTTPServer(('0.0.0.0', port), EditorHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\n  服务器已停止')
        server.server_close()

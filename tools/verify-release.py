#!/usr/bin/env python3
"""Read back final release files and check their contents against local source.

This verifies archive integrity and native file structure, not device execution.
"""
from pathlib import Path
import base64
import hashlib
import io
import json
import re
import sys
import struct
import wave
import zipfile
import pe_icon

ROOT = Path(__file__).resolve().parents[1]
RELEASES = ROOT / 'dist/releases'
PREFIX = 'councils-2.0.0'
# 对照 selectist377/councils-deepseek 的 67484d2470d51821dd99eccf419c74aed70ba400 中的 characters 目录。
ORIGINAL_IMAGES = {
    'deepseek': 'a3193ad85f44030cf2b740235cbb8b758398c51995c05b7fe00bfe384e0d3777',
    'chatgpt': 'b33809f41f099673c6a30b92d43a76e6bdf6c60ac96288c6a1b01d796b758a0d',
    'claude': '98b46ab8ea07a2ce665f3995a30df84a86905f3befbae2ac52e235b4daa6d2aa',
    'gemini': 'e2731e71dad69f43d01cf3d9d9e26225b188fc5384e030a565a740d6c5f4cee6',
    'qianwen': '7e7c797b719662e7cfce233f02ce333b70f4453d9b68f7e9cddad12152344976',
    'zhipu': 'f6e95b9efcb6d49b2eb1a8b411f88d68a654a272e5ab6700b25f094049b7d163',
    'grok': 'c5fdb28a8ddb17617955bfc30e88c9fabc65c5a987d1494ee04bb432179b5272',
    'kimi': 'ed97077eded865de78445552387fc77d1fb59a414540f051ac54887b757502ef',
    'minimax': '69379ff0313bb390fdb89c6cc52597c5469d767f70cedfae371ecdb566fb231e',
    'whale-logo': '41726d1e72175f5a1a187d6c5e099122f1747d102dd5512d2c898b0f85e3d39c',
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    with path.open('rb') as stream:
        hasher = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1048576), b''):
            hasher.update(chunk)
        return hasher.hexdigest()


def require(value, message):
    if not value:
        raise RuntimeError(message)


def asar_files(data):
    size_pickle, header_size, payload_size, json_size = struct.unpack_from('<IIII', data)
    require(size_pickle == 4 and header_size == payload_size + 4, 'Invalid ASAR pickle')
    tree = json.loads(data[16:16+json_size])['files']
    return {name: data[8+header_size+int(node['offset']):
                       8+header_size+int(node['offset'])+node['size']]
            for name, node in tree.items()}


def verify():
    report = json.loads((RELEASES/'native-build-report.json').read_text())
    require(report['version'] == '2.0.0' and not report['development_stub'], 'Not a final build')
    result = {'title': '对议牌', 'version': '2.0.0', 'artifacts': {}, 'checks': []}
    for target, item in report['artifacts'].items():
        path = ROOT/item['path']
        require(path.name.startswith(PREFIX), 'Unexpected release name')
        require(path.stat().st_size == item['size'] and file_digest(path) == item['sha256'],
                target+' artifact checksum mismatch')
        result['artifacts'][target] = {'file': path.name, 'bytes': item['size'], 'sha256': item['sha256']}
    html = (ROOT/'dist/game.html').read_bytes()
    require(digest(html) == report['html']['sha256'], 'HTML report mismatch')
    require(b'<title>'+'对议牌'.encode()+b'</title>' in html, 'HTML title mismatch')
    require('<h1 data-en="Councils|">对议<span>牌</span></h1>'.encode() in html, 'Landing title mismatch')
    favicon = re.search(rb'<link rel="icon" type="image/png" href="data:image/png;base64,([^"]+)">', html)
    require(favicon is not None and base64.b64decode(favicon[1], validate=True) ==
            (ROOT/'native/icons/councils.png').read_bytes(), 'Embedded favicon mismatch')
    for term in ['群声酒馆', '鲸落三夜', '三夜航程']:
        require(term.encode() not in html, 'Obsolete visible branding: '+term)
    for name, expected in ORIGINAL_IMAGES.items():
        original = (ROOT/('characters/'+name+'.png')).read_bytes()
        require(digest(original) == expected, 'Original PNG changed: '+name)
        pattern = rb'<script type="application/octet-stream" id="art-'+name.encode()+rb'">([^<]+)</script>'
        matches = re.findall(pattern, html)
        require(len(matches) == 1 and base64.b64decode(matches[0], validate=True) == original,
                'Embedded original PNG mismatch: '+name)
    result['checks'].append('Eight original PNGs byte-identical and embedded once')
    android = report['artifacts']['android']
    require(android['html_sha256'] == digest(html), 'Android HTML report mismatch')
    require("application-label:'对议牌'" in android['badging'], 'APK application name mismatch')
    for version in (2,3):
        require(f'Verified using v{version} scheme (APK Signature Scheme v{version}): true' in android['verification'],
                'APK signature verification missing')
    require(not android['internet_permission'], 'APK unexpectedly needs Internet')
    with zipfile.ZipFile(ROOT/android['path']) as apk:
        require(apk.testzip() is None, 'APK CRC failure')
        require(apk.read('assets/game.html') == html, 'APK HTML bytes mismatch')
        require(apk.read('classes.dex').startswith(b'dex\n'), 'APK lacks real DEX')
        require('res/drawable/icon.xml' in apk.namelist(), 'APK launcher icon missing')
    result['checks'].append('APK CRC, DEX, application identity, v2/v3 signing and exact HTML')
    windows = report['artifacts']['windows']
    staged = ROOT/windows['staged_executable']
    with zipfile.ZipFile(ROOT/windows['path']) as archive:
        require(archive.testzip() is None, 'Windows ZIP CRC failure')
        exe_name = windows['executable_in_zip']
        with archive.open(exe_name) as stream:
            require(hashlib.file_digest(stream,'sha256').hexdigest() == file_digest(staged), 'Packaged EXE differs')
        folder = str(Path(exe_name).parent).replace('\\','/')
        for license_name in ['LICENSE','LICENSES.chromium.html']:
            require(folder+'/'+license_name in archive.namelist(), 'Runtime license missing')
        contents = asar_files(archive.read(folder+'/resources/app.asar'))
        require(contents['game.html'] == html, 'Windows HTML bytes mismatch')
        for name in ['main.cjs','package.json']:
            require(contents[name] == (ROOT/'native/windows'/name).read_bytes(), 'ASAR source mismatch')
        require(contents['councils.ico'] == (ROOT/'native/icons/councils.ico').read_bytes(), 'Window icon mismatch')
    result['windows_icon'] = pe_icon.verify_icon(staged, ROOT/'native/icons/councils.ico')
    require(windows.get('icon_patch'), 'EXE icon patch provenance missing')
    result['checks'].append('Windows ZIP CRC, actual PE icon resources, ASAR, licenses and exact HTML')
    source = report['artifacts']['source']
    with zipfile.ZipFile(ROOT/source['path']) as archive:
        require(archive.testzip() is None, 'Source ZIP CRC failure')
        rows = archive.read('whale-night/SHA256SUMS.txt').decode().splitlines()
        require(len(rows) == source['source_file_count'], 'Source file count mismatch')
        for row in rows:
            expected, name = row.split('  ',1)
            require(not any(p in name.split('/') for p in ['.cache','node_modules','__pycache__']), 'Cache in source')
            require(not name.endswith(('.p12','.jks','.keystore')), 'Private signing key in source')
            content = archive.read('whale-night/'+name)
            require(digest(content) == expected, 'Source manifest mismatch: '+name)
            require(content == (ROOT/name).read_bytes(), 'Stale archived source: '+name)
        for name in ['tools/draw-icon.py','tools/pe_icon.py','tools/verify-release.py',
                     'native/icons/councils.svg','native/icons/councils.png','native/icons/councils.ico',
                     'native/android/res/drawable/icon.xml','RULES-MAP.md']:
            require('whale-night/'+name in archive.namelist(), 'Required source missing: '+name)
    result['checks'].append(f"Source ZIP CRC and {source['source_file_count']} per-file hashes/readbacks; no build cache/private key")
    music = RELEASES/'Councils-v2-Music.zip'
    with zipfile.ZipFile(music) as archive:
        require(archive.testzip() is None, 'Music ZIP CRC failure')
        tracks = [name for name in archive.namelist() if name.endswith('.wav')]
        require(len(tracks) == 6, 'Expected six music tracks')
        for name in tracks:
            with wave.open(io.BytesIO(archive.read(name)),'rb') as track:
                require((track.getnchannels(),track.getsampwidth(),track.getframerate()) == (2,2,44100),
                        'Unexpected WAV format')
                require(track.getnframes() > 44100, 'Truncated music track')
    result['artifacts']['music'] = {'file': music.name, 'bytes': music.stat().st_size,'sha256':file_digest(music)}
    with zipfile.ZipFile(RELEASES/'Councils-v2-Offline.zip') as archive:
        require(archive.testzip() is None and archive.read('对议牌.html') == html, 'Offline ZIP mismatch')
    result['checks'].append('Eight stereo 22050Hz/16bit WAVs and standalone offline HTML ZIP')
    result['html_sha256'] = digest(html)
    result['untested'] = ['Final APK installation and gameplay','Windows program launch',
                          'GPU rendering and layout','Real touch input','Speaker/audio listening','Device frame rate']
    return result


def verify_offline():
    """检查 B2 的单文件、源码清单和离线压缩包，无需安装原生开发环境。"""
    html = (ROOT / 'dist/game.html').read_bytes()
    require(html == (ROOT / '对议牌.html').read_bytes(), '游戏文件不一致')
    assets = {}
    for item in re.finditer(
        rb'<script type="(?:audio/ogg|audio/mp4|image/webp|image/avif)" '
        rb'id="((?:shot|music|art|cast|react|comic)-[^"]+)">([^<]+)</script>', html
    ):
        key = item[1].decode()
        require(key not in assets, '重复资源 ' + key)
        assets[key] = digest(base64.b64decode(item[2], validate=True))
    expected = {}
    for name, checksum in ORIGINAL_IMAGES.items():
        original = ROOT / 'characters' / (name + '.png')
        require(file_digest(original) == checksum, '原图校验失败 ' + name)
        # 原画完整保留。游戏内单独编码同尺寸的透明 AVIF，鲸灯图标保留 WebP。
        logo = name == 'whale-logo'
        slim = ROOT / 'characters/art' / (name + ('.webp' if logo else '.avif'))
        require(slim.read_bytes()[8:12] == (b'WEBP' if logo else b'avif'), '压缩原画格式错误 ' + name)
        expected['art-' + name] = file_digest(slim)
    for directory, pattern, prefix, count in (
        ('src/plates', '*.avif', 'shot-', 147),
        ('src/audio', '*.ogg', 'music-', 6),
        ('src/audio', '*.m4a', 'music-', 6),
        ('characters/comics', '*.avif', 'comic-', 65)
    ):
        files = list((ROOT / directory).glob(pattern))
        require(len(files) == count, '资源数量不符合 B2 版本 ' + directory)
        for path in files:
            expected[prefix + path.stem] = file_digest(path)
    # 网页按需加载两档清晰度，离线包仅嵌入静态图和轻量档。
    page = (ROOT / 'index.html').read_text(encoding='utf-8')
    motions = {}
    for actor in ORIGINAL_IMAGES.keys() - {'whale-logo'}:
        extras = ('apple', 'stamp-guess', 'stamp-smile', 'stamp-tea') if actor in {'kimi', 'minimax'} else ()
        if extras:
            extras += ('ace-night', 'ace-moon') if actor == 'kimi' else ('ace-red', 'ace-light')
        for pose in ('thumb', 'poster', 'stand', 'table', 'guess-still', 'smile-still',
                     'idle-lite', 'guess-lite', 'smile-lite',
                     'idle-wide', 'guess-wide', 'smile-wide', *extras):
            avif = pose == 'stand' or pose.endswith(('-lite', '-wide', '-still'))
            path = f'characters/motion/{actor}/{pose}.' + ('avif' if avif else 'webp')
            checksum = file_digest(ROOT / path)
            motions['whale-night/' + path] = checksum
            require(path + '?v=' + checksum[:10] in page, '网页未引用当前立绘 ' + path)
            if not pose.endswith('-wide'):
                expected[f'cast-{actor}-{pose}'] = checksum
    require(not re.search(r'type="image/\w+" id="(?:cast|react|art|shot)-', page), '网页不应内嵌立绘和截图')
    medallion = ROOT / 'src/compass.webp'
    require('src/compass.webp?v=' + file_digest(medallion)[:10] in page, '网页未引用罗盘徽章')
    require(b'data:image/webp;base64,' + base64.b64encode(medallion.read_bytes()) in html, '离线罗盘图像损坏')
    # 英文词典。网页按需下载，离线包内嵌同一份。
    pack = (ROOT / 'lang/en.js').read_bytes()
    words = {zh: en for group in json.loads((ROOT / 'lang/en.json').read_text(encoding='utf-8')).values()
             for zh, en in group.items() if en is not None}
    require(json.loads(pack.decode().removeprefix('window.DEEPSEA_EN=').rstrip().rstrip(';')) == words, '英文词典未更新')
    require('lang/en.js?v=' + digest(pack)[:10] in page, '网页未引用当前英文词典')
    require('id="lang-en"' not in page, '网页不应内嵌英文词典')
    inner = re.findall(rb'<script type="application/json" id="lang-en">([^<]+)</script>', html)
    require(len(inner) == 1 and json.loads(inner[0]) == words, '离线包的英文词典不一致')
    # 表情的底图。特效由 src/moods.js 现画。
    for actor in ORIGINAL_IMAGES.keys() - {'whale-logo'}:
        for pose in ('idle', 'guess', 'smile'):
            path = f'characters/reactions/{actor}/{pose}.avif'
            data = (ROOT / path).read_bytes()
            require(data[4:12] == b'ftypavif', '表情底图格式错误 ' + path)
            checksum = digest(data)
            motions['whale-night/' + path] = checksum
            expected[f'react-{actor}-{pose}'] = checksum
            require(path + '?v=' + checksum[:10] in page, '网页未引用当前表情 ' + path)
    require(assets == expected, '内嵌资源与源文件不一致')
    with zipfile.ZipFile(RELEASES / 'Councils-v2-Offline.zip') as archive:
        require(archive.testzip() is None, '离线 ZIP 损坏')
        require(digest(archive.read('media/shengdan.mp4')) == file_digest(ROOT/'media/shengdan.mp4'), '离线包宣传片不一致')
        require(digest(archive.read('media/cover.jpg')) == file_digest(ROOT/'media/cover.jpg'), '离线包封面不一致')
        require(archive.read('对议牌.html') == html, '离线包内的游戏未更新')
        tabletop = (ROOT / 'docs/Tabletop-Rules.pdf').read_bytes()
        require(tabletop.startswith(b'%PDF-') and archive.read('对议牌-双模式规则.pdf') == tabletop,
                '两套桌面试玩规则与离线包不一致')
        for title, stem in (('风华合韵', 'Fenghua-Heyun'), ('永恒追讨', 'Yongheng-Zhuitao')):
            manual = (ROOT / 'docs' / (stem + '.pdf')).read_bytes()
            require(manual.startswith(b'%PDF-') and archive.read(title + '-图文手册.pdf') == manual,
                    title + '离线手册不一致')
    source = ROOT / '对议牌-源码.zip'
    with zipfile.ZipFile(source) as archive:
        require(archive.testzip() is None, '源码 ZIP 损坏')
        label = 'whale-night/SHA256SUMS.txt'
        rows = archive.read(label).decode().splitlines()
        names = {label}
        for row in rows:
            checksum, name = row.split('  ', 1)
            entry = 'whale-night/' + name
            parts = Path(name).parts
            require(not Path(name).is_absolute() and '..' not in parts, '路径越界')
            require(not set(parts) & {'.cache', 'node_modules', '__pycache__', '.git'},
                    '源码包含构建缓存')
            require(Path(name).suffix.lower() not in {'.p12', '.jks', '.pem', '.key'},
                    '源码夹带无关文件')
            names.add(entry)
            require(digest(archive.read(entry)) == checksum == file_digest(ROOT / name),
                    '打包文件未更新 ' + name)
        require(set(motions) <= names, '源码包缺少立绘')
        require('whale-night/src/saloon.css' in names, '源码包缺少酒馆样式 saloon.css')
        require('whale-night/lang/en.json' in names, '源码包缺少英文词典')
        require('whale-night/docs/Tabletop-Rules.docx' in names, '源码包缺少桌面规则可编辑稿')
        for stem in ('Fenghua-Heyun', 'Yongheng-Zhuitao', 'Tabletop-Rules'):
            require('whale-night/docs/' + stem + '.pdf' in names, '源码包缺少图文手册 ' + stem)
        require(len(names) == len(archive.namelist()) == len(rows) + 1 and
                names == set(archive.namelist()), '清单条目不匹配')
    # 离线包、单文件游戏、网页版的游戏素材都要控制在 50 MB 以内。宣传片和 PDF 手册点开才下载，单独列出。
    paths = set(re.findall(r'"((?:characters|src|lang)/[\w./-]+\.\w+)(?:\?v=\w+)?"', page))
    paths |= {'index.html', 'vendor/three.min.js', 'media/cover.jpg'}
    extra = sum((ROOT / name).stat().st_size for name in ('media/shengdan.mp4', 'docs/Fenghua-Heyun.pdf', 'docs/Yongheng-Zhuitao.pdf', 'docs/Tabletop-Rules.pdf'))
    web = sum((ROOT / name).stat().st_size for name in paths)
    sizes = {'offline_zip': (RELEASES / 'Councils-v2-Offline.zip').stat().st_size, 'offline_html': len(html), 'web_game': web}
    for name, size in sizes.items():
        require(size < 50_000_000, f'体积超过 50 MB：{name} {size:,}')
    return {'version': 'B2', 'bytes': {**sizes, 'web_on_demand': extra}, 'embedded': len(expected), 'sources': len(rows),
            'html_sha256': digest(html), 'source_sha256': file_digest(source)}


if __name__ == '__main__':
    result = verify() if '--native' in sys.argv else verify_offline()
    text = json.dumps(result,ensure_ascii=False,indent=2)+'\n'
    (RELEASES/'release-verification.json').write_text(text,encoding='utf-8')
    print(text)

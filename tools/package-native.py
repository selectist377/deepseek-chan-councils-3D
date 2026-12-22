#!/usr/bin/env python3
"""Build signed offline Android APK and self-contained Windows Electron ZIP.

Examples:
  python tools/package-native.py --target all --html dist/game.html
  python tools/package-native.py --target android --development-stub
  python tools/package-native.py --target source
All downloaded tools and intermediate files stay in native/.cache.
"""
from __future__ import annotations
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import runpy
import shutil
import struct
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / 'native'
CACHE = NATIVE / '.cache'
RELEASES = ROOT / 'dist/releases'
VERSION = '2.0.0'
PACKAGE = 'org.councils.deepsea'
DISPLAY_NAME = '对议牌'
PREFIX = f'councils-{VERSION}'

spec = importlib.util.spec_from_file_location('native_bootstrap', NATIVE / 'bootstrap.py')
bootstrap = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bootstrap)


def sha256(path: Path) -> str:
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def run(command: list, *, env=None) -> str:
    command = [str(argument) for argument in command]
    print('Run:', ' '.join(command), flush=True)
    result = subprocess.run(command, env=env, cwd=ROOT, text=True,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if result.stdout:
        print(result.stdout, end='' if result.stdout.endswith('\n') else '\n', flush=True)
    if result.returncode:
        raise RuntimeError(f'Command failed ({result.returncode}): {command[0]}')
    return result.stdout


def fresh_directory(path: Path) -> None:
    """Delete only a resolved path under this project's private native cache."""
    resolved = path.resolve()
    if not resolved.is_relative_to(CACHE.resolve()) or resolved == CACHE.resolve():
        raise RuntimeError(f'Refusing to remove a non-cache build directory: {resolved}')
    if resolved.exists():
        print('Reset verified build directory:', resolved, flush=True)
        shutil.rmtree(resolved)
    resolved.mkdir(parents=True)


def select_html(args) -> Path:
    if args.development_stub:
        path = CACHE / 'development-stub.html'
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text('''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>对议牌 · Native development probe</title>
<body style="background:#071525;color:#f1dfaf;font:24px system-ui;padding:32px">
<h1>对议牌：原生构建开发探针</h1><p>此开发探针不是最终游戏。</p>
<canvas id="gpu" width="320" height="160"></canvas><pre id="status"></pre>
<button id="touch">触摸 / 音频测试</button><script>
const gpu=document.querySelector('#gpu').getContext('webgl2')||document.querySelector('#gpu').getContext('webgl');
if(gpu){gpu.clearColor(.05,.4,.5,1);gpu.clear(gpu.COLOR_BUFFER_BIT)}
localStorage.setItem('native-probe','ok');
document.querySelector('#status').textContent=JSON.stringify({webgl:!!gpu,storage:localStorage.getItem('native-probe'),origin:location.origin});
document.querySelector('#touch').onclick=()=>{const a=new AudioContext(),o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);g.gain.value=.1;o.start();o.stop(a.currentTime+.15)};
</script></body></html>''', encoding='utf-8')
        return path
    path = Path(args.html).resolve() if args.html else ROOT / 'dist/game.html'
    if not path.is_file():
        raise RuntimeError(f'Final HTML is missing: {path}; use --development-stub only for tooling checks')
    data = path.read_bytes()
    if len(data) < 1024 * 1024 or b'<html' not in data[:10000].lower():
        raise RuntimeError('Final HTML must be the completed, embedded game (>1 MB)')
    return path


def java_command(tools: dict, *arguments) -> list:
    return bootstrap.native_command(tools['java_home'] / 'bin/java') + [str(x) for x in arguments]


def find_jar(prefix: Path, fragment: str) -> Path:
    matches = [path for path in prefix.rglob('*.jar') if fragment in path.name.lower()]
    if not matches:
        raise RuntimeError(f'Cannot locate {fragment} jar in isolated tools')
    return sorted(matches, key=lambda path: (len(path.parts), len(path.name)))[0]


def align_zip(source: Path, target: Path, dex: Path) -> None:
    # Align uncompressed entries to 4 bytes before v2/v3 signing. There are no
    # native ELF libraries, so APKs need no 16 KB native library alignment.
    with zipfile.ZipFile(source) as incoming, zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED,
                                                           compresslevel=9) as outgoing:
        entries = [(entry, incoming.read(entry)) for entry in incoming.infolist()
                   if not entry.is_dir() and entry.filename != 'classes.dex']
        entry = zipfile.ZipInfo('classes.dex')
        entry.compress_type = zipfile.ZIP_DEFLATED
        entries.append((entry, dex.read_bytes()))
        for entry, data in entries:
            clean = zipfile.ZipInfo(entry.filename, (2026, 1, 1, 0, 0, 0))
            clean.compress_type = entry.compress_type
            clean.external_attr = 0o100644 << 16
            if clean.compress_type == zipfile.ZIP_STORED:
                start = outgoing.fp.tell() + 30 + len(clean.filename.encode('utf-8'))
                padding = (-start - 4) % 4
                clean.extra = struct.pack('<HH', 0xD935, padding) + b'\0' * padding
            outgoing.writestr(clean, data)


def build_android(html: Path, *, development: bool) -> dict:
    tools = bootstrap.bootstrap('android')
    env = tools['env']
    work = CACHE / ('android-development' if development else 'android-release')
    fresh_directory(work)
    classes = work / 'classes'
    dex_dir = work / 'dex'
    assets = work / 'assets'
    for directory in (classes, dex_dir, assets):
        directory.mkdir()
    shutil.copyfile(html, assets / 'game.html')
    java_sources = sorted((NATIVE / 'android/src').rglob('*.java'))
    run(java_command(tools, '-Djava.io.tmpdir=' + str(CACHE / 'tmp'),
                     '-cp', tools['java_home'] / 'lib/modules', 'com.sun.tools.javac.Main',
                     '-encoding', 'UTF-8', '-source', '8', '-target', '8',
                     '-classpath', tools['android_jar'], '-d', classes, *java_sources), env=env)
    d8_jar = find_jar(tools['prefix'], 'd8')
    run(java_command(tools, '-cp', d8_jar, 'com.android.tools.r8.D8', '--release',
                     '--min-api', '26', '--lib', tools['android_jar'], '--output', dex_dir,
                     *sorted(classes.rglob('*.class'))), env=env)
    unsigned = work / 'resources.apk'
    aapt = bootstrap.native_command(tools['prefix'] / 'bin/aapt')
    run(aapt + ['package', '-f', '-M', NATIVE / 'android/AndroidManifest.xml',
                '-S', NATIVE / 'android/res', '-A', assets, '-I', tools['android_jar'],
                '-F', unsigned, '--min-sdk-version', '26', '--target-sdk-version', '35'], env=env)
    aligned = work / 'aligned.apk'
    align_zip(unsigned, aligned, dex_dir / 'classes.dex')
    keystore = Path(os.environ.get('DEEPSEA_KEYSTORE', str(CACHE / 'deepsea-development.p12'))).resolve()
    password = os.environ.get('DEEPSEA_KEYSTORE_PASSWORD', 'deepsea-local-build')
    alias = os.environ.get('DEEPSEA_KEY_ALIAS', 'deepsea')
    signing_env = env.copy()
    signing_env['DEEPSEA_SIGN_PASSWORD'] = password
    if not keystore.is_file():
        if 'DEEPSEA_KEYSTORE' in os.environ:
            raise RuntimeError('DEEPSEA_KEYSTORE points to a missing file')
        run(java_command(tools, 'sun.security.tools.keytool.Main', '-genkeypair',
                         '-keystore', keystore, '-storetype', 'PKCS12', '-storepass:env', 'DEEPSEA_SIGN_PASSWORD',
                         '-alias', alias, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
                         '-dname', 'CN=Deepsea Tavern local build, O=Whale Night, C=CN'), env=signing_env)
    output_directory = work if development else RELEASES
    output_directory.mkdir(parents=True, exist_ok=True)
    output = output_directory / (PREFIX + ('-DEVELOPMENT' if development else '') + '-android.apk')
    signer = find_jar(tools['prefix'], 'apksigner')
    run(java_command(tools, '-jar', signer, 'sign', '--ks', keystore, '--ks-key-alias', alias,
                     '--ks-pass', 'env:DEEPSEA_SIGN_PASSWORD', '--key-pass', 'env:DEEPSEA_SIGN_PASSWORD',
                     '--v1-signing-enabled', 'true', '--v2-signing-enabled', 'true',
                     '--v3-signing-enabled', 'true', '--out', output, aligned), env=signing_env)
    verification = run(java_command(tools, '-jar', signer, 'verify', '--verbose', '--print-certs', output), env=env)
    badging = run(aapt + ['dump', 'badging', output], env=env)
    required_badging = [f"package: name='{PACKAGE}'", "versionName='2.0.0'", "versionCode='20000'",
                        "application-label:'对议牌'", "sdkVersion:'26'", "targetSdkVersion:'35'",
                        f"launchable-activity: name='{PACKAGE}.MainActivity'"]
    if any(value not in badging for value in required_badging) or 'android.permission.INTERNET' in badging:
        raise RuntimeError('Built Android package has unexpected identity, SDK or network permission')
    with zipfile.ZipFile(output) as apk:
        if not apk.read('classes.dex').startswith(b'dex\n'):
            raise RuntimeError('APK has no genuine Dalvik bytecode')
        embedded_hash = hashlib.sha256(apk.read('assets/game.html')).hexdigest()
        if embedded_hash != sha256(html):
            raise RuntimeError('APK HTML differs from the supplied completed game')
        if apk.testzip() is not None:
            raise RuntimeError('Android APK ZIP CRC validation failed')
        if apk.getinfo('resources.arsc').compress_type != zipfile.ZIP_STORED:
            raise RuntimeError('Android resources.arsc must be stored uncompressed')
        with output.open('rb') as raw_apk:
            for entry in apk.infolist():
                if entry.compress_type != zipfile.ZIP_STORED:
                    continue
                raw_apk.seek(entry.header_offset + 26)
                name_length, extra_length = struct.unpack('<HH', raw_apk.read(4))
                offset = entry.header_offset + 30 + name_length + extra_length
                if offset % 4:
                    raise RuntimeError(f'Unaligned Android resource: {entry.filename}')
    return {'path': str(output.relative_to(ROOT)), 'size': output.stat().st_size,
            'sha256': sha256(output), 'html_sha256': embedded_hash,
            'application_id': PACKAGE, 'version': VERSION, 'min_android_api': 26,
            'target_android_api': 35, 'verification': verification, 'badging': badging,
            'uncompressed_resources_4_byte_aligned': True, 'internet_permission': False,
            'device_install_test': 'not performed by packaging script'}


def write_asar(path: Path, files: dict[str, bytes]) -> None:
    # ASAR is two Chromium Pickles followed by contiguous file content.
    tree = {'files': {}}
    offset = 0
    for name, content in files.items():
        node = tree
        parts = name.split('/')
        for parent in parts[:-1]:
            node = node['files'].setdefault(parent, {'files': {}})
        node['files'][parts[-1]] = {'size': len(content), 'offset': str(offset),
            'integrity': {'algorithm': 'SHA256', 'hash': hashlib.sha256(content).hexdigest(),
                          'blockSize': 4 * 1024 * 1024,
                          'blocks': [hashlib.sha256(content[start:start + 4 * 1024 * 1024]).hexdigest()
                                     for start in range(0, len(content), 4 * 1024 * 1024)]}}
        offset += len(content)
    header_json = json.dumps(tree, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    payload = struct.pack('<I', len(header_json)) + header_json
    payload += b'\0' * ((-len(payload)) % 4)
    header_pickle = struct.pack('<I', len(payload)) + payload
    with path.open('wb') as target:
        target.write(struct.pack('<II', 4, len(header_pickle)))
        target.write(header_pickle)
        for content in files.values():
            target.write(content)
    with path.open('rb') as source:
        size_pickle, header_size, payload_size, json_size = struct.unpack('<IIII', source.read(16))
        if size_pickle != 4 or header_size != payload_size + 4:
            raise RuntimeError('ASAR Pickle header validation failed')
        parsed = json.loads(source.read(json_size))
        for name, expected in files.items():
            node = parsed
            for part in name.split('/'):
                node = node['files'][part]
            source.seek(8 + header_size + int(node['offset']))
            if source.read(node['size']) != expected:
                raise RuntimeError(f'ASAR round trip failed for {name}')


def inspect_pe(path: Path) -> dict:
    with path.open('rb') as source:
        if source.read(2) != b'MZ':
            raise RuntimeError('Windows executable is not an MZ image')
        source.seek(0x3c)
        pe_offset, = struct.unpack('<I', source.read(4))
        source.seek(pe_offset)
        if source.read(4) != b'PE\0\0':
            raise RuntimeError('Windows executable lacks a PE signature')
        machine, sections = struct.unpack('<HH', source.read(4))
        if machine != 0x8664:
            raise RuntimeError('Expected a real AMD64 Windows PE executable')
    return {'format': 'PE/COFF', 'machine': 'AMD64', 'machine_hex': hex(machine), 'sections': sections,
            'size': path.stat().st_size, 'sha256': sha256(path)}


def build_windows(html: Path, *, development: bool) -> dict:
    import pe_icon
    tools = bootstrap.bootstrap('windows')
    work = CACHE / ('windows-development' if development else 'windows-release')
    fresh_directory(work)
    portable_name = PREFIX + ('-DEVELOPMENT' if development else '') + '-windows-x64'
    portable = work / portable_name
    portable.mkdir()
    with zipfile.ZipFile(tools['electron_zip']) as runtime:
        official_exe_sha256 = hashlib.sha256(runtime.read('electron.exe')).hexdigest()
        for entry in runtime.infolist():
            if Path(entry.filename).is_absolute() or '..' in Path(entry.filename).parts:
                raise RuntimeError('Unsafe Electron runtime path')
            runtime.extract(entry, portable)
    # Verify the official runtime before applying the game's own icon resources.
    original_exe = (portable / 'electron.exe').resolve()
    destination_exe = (portable / (DISPLAY_NAME + '.exe')).resolve()
    if original_exe.parent != portable.resolve() or destination_exe.parent != portable.resolve():
        raise RuntimeError('Unexpected executable rename target')
    original_exe.rename(destination_exe)
    if sha256(destination_exe) != official_exe_sha256:
        raise RuntimeError('Unmodified Windows PE differs from the official Electron runtime')
    icon = NATIVE / 'icons/councils.ico'
    icon_patch = pe_icon.embed_icon(destination_exe, icon)
    icon_verification = pe_icon.verify_icon(destination_exe, icon)
    resources = portable / 'resources'
    resources.mkdir(exist_ok=True)
    default_app = resources / 'default_app.asar'
    if default_app.exists():
        if default_app.resolve().parent != resources.resolve():
            raise RuntimeError('Unexpected default app path')
        default_app.unlink()
    files = {'package.json': (NATIVE / 'windows/package.json').read_bytes(),
             'main.cjs': (NATIVE / 'windows/main.cjs').read_bytes(), 'game.html': html.read_bytes(),
             'councils.ico': icon.read_bytes()}
    write_asar(resources / 'app.asar', files)
    (portable / '使用说明.txt').write_text(
        '对议牌 2.0.0 · Windows x64 离线便携版\n\n'
        '请先完整解压此文件夹，然后双击“对议牌.exe”。\n'
        '运行需要 Windows 10/11 x64；无需安装 Node.js/npm，无需联网。\n'
        '请保留 exe 旁边的 resources、locales 和 DLL 文件。\n'
        'F11：切换全屏；Esc：离开全屏；Alt+F4：退出。\n'
        '支持鼠标与 Windows 触摸屏。音效由游戏内开关控制。\n'
        '存档位于当前 Windows 用户的应用数据目录。\n'
        '启动器使用官方 Electron 运行时；LICENSE 和 LICENSES.chromium.html 随包提供。\n', encoding='utf-8-sig')
    pe = inspect_pe(destination_exe)
    archive_directory = work if development else RELEASES
    archive_directory.mkdir(parents=True, exist_ok=True)
    archive = archive_directory / (portable_name + '-portable.zip')
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as output:
        for path in sorted(portable.rglob('*')):
            if path.is_file():
                output.write(path, portable_name + '/' + path.relative_to(portable).as_posix())
    with zipfile.ZipFile(archive) as check:
        if check.testzip() is not None:
            raise RuntimeError('Windows portable ZIP CRC validation failed')
        if hashlib.sha256(check.read(portable_name + '/resources/app.asar')).hexdigest() != sha256(resources / 'app.asar'):
            raise RuntimeError('Windows ASAR archive copy validation failed')
    return {'path': str(archive.relative_to(ROOT)), 'size': archive.stat().st_size,
            'sha256': sha256(archive), 'html_sha256': sha256(html),
            'runtime': 'Electron ' + tools['electron_version'], 'platform': 'Windows 10/11 x64',
            'executable_in_zip': portable_name + '/' + DISPLAY_NAME + '.exe',
            'staged_executable': str(destination_exe.relative_to(ROOT)), 'pe': pe,
            'asar_sha256': sha256(resources / 'app.asar'),
            'official_electron_exe_sha256': official_exe_sha256,
            'icon_patch': icon_patch, 'icon_verification': icon_verification,
            'runtime_archive_sha256': sha256(tools['electron_zip']),
            'windows_launch_test': 'not performed by packaging script'}


def build_source() -> dict:
    # Reuse the main builder's maintained allowlist and deterministic ZIP writer.
    # run_path does not invoke its guarded __main__ or regenerate the final HTML.
    builder = runpy.run_path(str(ROOT / 'build.py'))
    files = []
    for name in builder['source_files']():
        path = (ROOT / name).resolve()
        if Path(name).is_absolute() or not path.is_relative_to(ROOT):
            raise RuntimeError(f'Source allowlist escaped the project: {name}')
        files.append((name, path.read_bytes()))
    checksums = ''.join(hashlib.sha256(data).hexdigest() + '  ' + name + '\n'
                        for name, data in files).encode('utf-8')
    RELEASES.mkdir(parents=True, exist_ok=True)
    output = RELEASES / (PREFIX + '-source.zip')
    with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name, data in files:
            builder['add_file'](archive, 'whale-night/' + name, data)
        builder['add_file'](archive, 'whale-night/SHA256SUMS.txt', checksums)
    with zipfile.ZipFile(output) as archive:
        if archive.testzip() is not None:
            raise RuntimeError('Source ZIP CRC validation failed')
        for name, data in files:
            if archive.read('whale-night/' + name) != data:
                raise RuntimeError(f'Source ZIP read-back failed: {name}')
    return {'path': str(output.relative_to(ROOT)), 'size': output.stat().st_size,
            'sha256': sha256(output), 'source_file_count': len(files),
            'manifest_sha256': hashlib.sha256(checksums).hexdigest(),
            'zip_timestamp': list(builder['STAMP'])}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--target', choices=['all', 'android', 'windows', 'source'], default='all')
    parser.add_argument('--html', help='Final fully embedded HTML (default: dist/game.html)')
    parser.add_argument('--development-stub', action='store_true', help='Toolchain check only; writes no final APK/ZIP')
    args = parser.parse_args()
    report = {'version': VERSION, 'development_stub': args.development_stub, 'artifacts': {}}
    if args.target != 'source':
        source_html = select_html(args)
        # Freeze one input so both platforms always embed exactly the same bytes.
        content = source_html.read_bytes()
        digest = hashlib.sha256(content).hexdigest()
        html = CACHE / 'inputs' / digest / 'game.html'
        html.parent.mkdir(parents=True, exist_ok=True)
        html.write_bytes(content)
        report['html'] = {'path': str(source_html), 'size': len(content), 'sha256': digest}
        if args.target in ('all', 'android'):
            report['artifacts']['android'] = build_android(html, development=args.development_stub)
        if args.target in ('all', 'windows'):
            report['artifacts']['windows'] = build_windows(html, development=args.development_stub)
    if args.target == 'source' or args.target == 'all' and not args.development_stub:
        report['artifacts']['source'] = build_source()
    directory = CACHE if args.development_stub else RELEASES
    directory.mkdir(parents=True, exist_ok=True)
    report_path = directory / ('native-development-report.json' if args.development_stub else 'native-build-report.json')
    # Merge independent target builds for the same HTML into one final manifest.
    if report_path.is_file():
        previous = json.loads(report_path.read_text(encoding='utf-8'))
        if args.target == 'source':
            # Updating only the source archive must retain the binary provenance.
            if 'html' in previous:
                report['html'] = previous['html']
            report['artifacts'] = {**previous.get('artifacts', {}), **report['artifacts']}
        elif previous.get('html', {}).get('sha256') == report.get('html', {}).get('sha256'):
            report['artifacts'] = {**previous.get('artifacts', {}), **report['artifacts']}
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if not args.development_stub:
        checksums = ''.join(f"{value['sha256']}  {Path(value['path']).name}\n" for value in report['artifacts'].values())
        (RELEASES / 'SHA256SUMS.txt').write_text(checksums, encoding='utf-8')
    print('Build report:', report_path, flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print('Native package build failed:', error, file=sys.stderr, flush=True)
        raise SystemExit(1)

#!/usr/bin/env python3
"""Download/extract pinned build tools into .cache; never installs host packages."""
from __future__ import annotations
import argparse
import concurrent.futures
import hashlib
import io
import json
import os
from pathlib import Path
import platform
import subprocess
import tarfile
import urllib.request

NATIVE = Path(__file__).resolve().parent
CACHE = NATIVE / '.cache'
LOCK = NATIVE / 'toolchain-lock.json'


def sha256(path: Path) -> str:
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def download(item: dict) -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / item['file']
    for attempt in range(4):
        size = path.stat().st_size if path.exists() else 0
        if size == item['size'] and sha256(path) == item['sha256']:
            print('Verified:', path.name, flush=True)
            return path
        if size >= item['size']:
            size = 0
        request = urllib.request.Request(item['url'], headers={
            'User-Agent': 'DeepseaTavern-native-build/2.0.0',
            'Range': f'bytes={size}-',
        })
        try:
            with urllib.request.urlopen(request, timeout=45) as response:
                append = response.status == 206 and size > 0
                if append and not response.headers.get('Content-Range', '').startswith(f'bytes {size}-'):
                    raise RuntimeError('Server returned an unexpected download range')
                print('Downloading:', path.name, 'resume byte', size if append else 0, flush=True)
                with path.open('ab' if append else 'wb') as target:
                    while chunk := response.read(1024 * 1024):
                        target.write(chunk)
        except (OSError, TimeoutError) as error:
            print(f'Download attempt {attempt + 1}: {error}', flush=True)
    if path.exists() and path.stat().st_size == item['size'] and sha256(path) == item['sha256']:
        return path
    raise RuntimeError(f'Download did not pass pinned size/SHA-256: {path.name}')


def unpack_deb(path: Path, target: Path) -> None:
    """Read ar + data.tar directly so dpkg is not a host requirement."""
    with path.open('rb') as source:
        if source.read(8) != b'!<arch>\n':
            raise RuntimeError(f'Not a Debian archive: {path.name}')
        while header := source.read(60):
            name = header[:16].decode().strip().rstrip('/')
            size = int(header[48:58].decode().strip())
            data = source.read(size)
            if size & 1:
                source.read(1)
            if name.startswith('data.tar'):
                with tarfile.open(fileobj=io.BytesIO(data), mode='r:*') as archive:
                    for member in archive.getmembers():
                        member_path = Path(member.name)
                        if member_path.is_absolute() or '..' in member_path.parts:
                            raise RuntimeError('Unsafe path in pinned tool archive')
                    for member in archive.getmembers():
                        # Absolute compatibility links into com.termux are not
                        # needed for direct, relocated tool invocations.
                        if member.issym() and Path(member.linkname).is_absolute():
                            continue
                        archive.extract(member, target, filter='data')
                return
    raise RuntimeError(f'Missing data.tar in {path.name}')


def tool_environment(prefix: Path, java_home: Path) -> dict:
    env = os.environ.copy()
    # OpenJDK must see its selected VM directory first or it re-executes
    # /proc/self/exe (Android's linker), losing the Java executable argument.
    libraries = [java_home / 'lib/server', java_home / 'lib', prefix / 'lib', java_home / 'lib/jli']
    if env.get('LD_LIBRARY_PATH'):
        libraries.append(Path(env['LD_LIBRARY_PATH']))
    env['LD_LIBRARY_PATH'] = ':'.join(str(path) for path in libraries)
    env['JAVA_HOME'] = str(java_home)
    # Some Termux OpenJDK builds use this writable private scratch directory.
    env['TMPDIR'] = str(CACHE / 'tmp')
    (CACHE / 'tmp').mkdir(exist_ok=True)
    return env


def native_command(executable: Path) -> list[str]:
    # Android app-private executables need the platform linker launcher.
    if platform.system() == 'Linux' and 'android' in platform.platform().lower() or hasattr(__import__('sys'), 'getandroidapilevel'):
        return ['/system/bin/linker64', str(executable)]
    return [str(executable)]


def bootstrap(target: str = 'all') -> dict:
    lock = json.loads(LOCK.read_text())
    if target in ('android', 'all') and platform.machine().lower() not in ('aarch64', 'arm64'):
        raise RuntimeError('Pinned Android bootstrap targets Android/Termux ARM64. See native/README.md for host requirements.')
    items = []
    for item in lock['downloads']:
        android = item['file'].endswith('.deb') or item['file'] == 'android-35.jar'
        windows = item['file'].startswith('electron-')
        if target == 'all' or target == 'android' and android or target == 'windows' and windows:
            items.append(item)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        paths = list(executor.map(download, items))
    prefix = CACHE / 'termux/data/data/com.termux/files/usr'
    java_home = prefix / 'lib/jvm/java-21-openjdk'
    if target in ('android', 'all'):
        stamp = CACHE / 'termux-extracted.json'
        debs = {path.name: sha256(path) for path in paths if path.suffix == '.deb'}
        if not stamp.exists() or json.loads(stamp.read_text()) != debs:
            extraction = CACHE / 'termux'
            extraction.mkdir(exist_ok=True)
            for path in paths:
                if path.suffix == '.deb':
                    print('Extracting:', path.name, flush=True)
                    unpack_deb(path, extraction)
            stamp.write_text(json.dumps(debs, indent=2))
        if not (java_home / 'bin/java').exists():
            matches = list((prefix / 'lib/jvm').glob('*/bin/java'))
            if not matches:
                raise RuntimeError('Extracted JDK has no java executable')
            java_home = matches[0].parent.parent
    return {'prefix': prefix, 'java_home': java_home, 'android_jar': CACHE / 'android-35.jar',
            'electron_zip': CACHE / f"electron-{lock['electron']}-win32-x64.zip",
            'electron_version': lock['electron'], 'env': tool_environment(prefix, java_home)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--target', choices=['all', 'android', 'windows'], default='all')
    args = parser.parse_args()
    result = bootstrap(args.target)
    print(json.dumps({key: str(value) for key, value in result.items() if key != 'env'}, indent=2))
    if args.target in ('all', 'android'):
        subprocess.run(native_command(result['java_home'] / 'bin/java') + ['-version'], env=result['env'], check=True)
        subprocess.run(native_command(result['prefix'] / 'bin/aapt') + ['version'], env=result['env'], check=True)
